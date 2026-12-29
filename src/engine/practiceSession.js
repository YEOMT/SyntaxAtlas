import {gradingRegistry as registry,createSentenceSnapshot,formsForCard,makeToken} from '../data/language/index.js';
import {formatSentence,validatePunctuation} from '../punctuation.js';
import {analyzeSentence} from './grammar/index.js';
import {supportWords} from './practice.js';

const limit=registry.maxSentenceCards??24;
const selection=t=>({formId:t.selectionId,fixedCase:t.fixedCase===true,fixedTense:t.fixedTense===true});
const normalize=s=>s.toLowerCase().trim().replace(/[.?!]$/,'');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function checkForm(def,id){
 if(typeof def!=='string'||typeof id!=='string'||!Object.hasOwn(registry.cardById,def)||
    !formsForCard(def,{registry}).some(f=>f.id===id))throw new Error('Unsupported practice form');
}
function snapshot({slots,anchor,harborTarget}){
 const instances=slots.map(({cardInstanceId:instanceId,cardDefId})=>({instanceId,cardDefId}));
 return createSentenceSnapshot(slots,instances,{registry,harborTarget,languageVersion:registry.languagePolicyVersion,
  punctuation:anchor===undefined?{}:{comma:{afterCardInstanceId:anchor}}});
}

// Never infer missing forms by tokenizing display text. Repeated words get
// distinct handles which cannot refer to a physical card in the expedition.
export function practiceOrigin(record){
 try{
  const {orderedTokens:tokens,punctuation=[]}=record.sentenceSnapshot;
  if(!Array.isArray(tokens)||!tokens.length||tokens.length>limit)return null;
  const slots=tokens.map((t,i)=>{
   checkForm(t.cardDefId,t.selectionId);
   if(['fixedCase','fixedTense'].some(k=>t[k]!==undefined&&typeof t[k]!=='boolean'))throw new Error('Invalid form lock');
   return {cardInstanceId:'practice.'+i,originIndex:i,cardDefId:t.cardDefId,selection:selection(t)};
  });
  const [comma]=validatePunctuation(punctuation,slots.length);
  const origin={slots,bank:[],...(record.sentenceSnapshot.harborTarget===true||
    record.practiceContext?.stageId==='stage.02'?{harborTarget:true}:{}),anchor:comma?slots[comma.gapIndex-1]?.cardInstanceId??null:undefined};
  const restored=snapshot(origin);
  if(restored.orderedTokens.some((t,i)=>!same(selection(t),slots[i].selection)))return null;
  return origin;
 }catch{return null;}
}

function supplement(state,analysis,available){
 if(!available||state.slots.length>=limit||[...state.slots,...state.bank].some(s=>s.extra))return;
 const issue=analysis.issues?.[0];
 if(!issue?.expected||!Number.isInteger(issue.gap)||!Array.isArray(analysis.credit?.examples))return;
 const examples=analysis.credit.examples.filter(s=>typeof s==='string').map(normalize);
 if(!examples.length)return;
 const at=issue.gap;
 if(at<0||at>state.slots.length)return;
 for(const cardDefId of supportWords){
  if(!available.includes(cardDefId))continue;
  for(const form of formsForCard(cardDefId,{registry})){
   if(form.surface!==issue.expected)continue;
   const extra={cardInstanceId:'practice.extra',extra:true,cardDefId,selection:selection(makeToken('practice.extra',cardDefId,form.id,at,registry,true))};
   const slots=state.slots.slice();
   slots.splice(at,0,extra);
   const proof=snapshot({...state,slots});
   if(!examples.includes(normalize(formatSentence(proof))))continue;
   const checked=analyzeSentence(proof,registry);
   if(checked.status==='VALID'&&!checked.issues.length)return {extra,at,word:form.surface};
  }
 }
}

export function createPractice(record){
 const origin=practiceOrigin(record);
 if(!origin)return null;
 const history=[];
 const canComma=origin.anchor!==undefined||record.practiceContext?.commaUnlocked===true;
 const available=Array.isArray(record.practiceContext?.support)?record.practiceContext.support.slice():[];
 // A recorded gap may suggest a helper before the first explicit check. Only
 // the corrected, practice-only copy is analyzed; the receipt stays untouched.
 let state=origin,result=null,proposal=supplement(origin,record,available);
 function replaceState(next){
  state=next;
  result=null;
  proposal=same(state,origin)?supplement(origin,record,available):undefined;
  return true;
 }
 const at=(i,n)=>Number.isInteger(i)&&i>=0&&i<=n;
 const ids=(s,id)=>s.cardInstanceId===id;
 const apply=next=>{
  if(same(state,next))return false;
  history.push(state);
  if(history.length>100)history.shift();
  return replaceState(next);
 };
 return {
  get state(){return state;},get result(){return result;},get offer(){return proposal;},get canUndo(){return history.length>0;},canComma,
  get changed(){
   const changed=state.slots.filter((s,i)=>!same(s,origin.slots[i])).map(s=>s.cardInstanceId);
   if(origin.anchor!==state.anchor&&state.slots.length)changed.push(state.anchor??state.slots[0].cardInstanceId);
   return new Set(changed);
  },
  get edited(){return !same(state,origin);},
  move(id,index){
   const s=state.slots.find(x=>ids(x,id));
   if(!s||!at(index,state.slots.length-1))return false;
   const slots=state.slots.filter(x=>x!==s);
   slots.splice(index,0,s);
   return apply({...state,slots});
  },
  setForm(id,formId){
   const s=state.slots.find(x=>ids(x,id));
   if(!s||!formsForCard(s.cardDefId,{registry}).some(f=>f.id===formId))return false;
   const next=selection(makeToken(id,s.cardDefId,formId,0,registry,true));
   return apply({...state,slots:state.slots.map(x=>x===s?{...x,selection:next}:x)});
  },
  setComma(gap){
   if(!canComma||!state.slots.length||gap!==null&&!at(gap,state.slots.length))return false;
   return apply({...state,anchor:gap===null?undefined:state.slots[gap-1]?.cardInstanceId??null});
  },
  remove(id){
   const s=state.slots.find(x=>ids(x,id));
   if(!s)return false;
   const slots=state.slots.filter(x=>x!==s);
   return apply({...state,slots,bank:[...state.bank,s],anchor:state.anchor===id||!slots.length?undefined:state.anchor});
  },
  restore(id,index=state.slots.length){
   const s=state.bank.find(x=>ids(x,id));
   if(!s||!at(index,state.slots.length)||state.slots.length>=limit)return false;
   const slots=state.slots.slice();slots.splice(index,0,s);
   return apply({...state,slots,bank:state.bank.filter(x=>x!==s)});
  },
  addSupport(current=proposal){
   if(!proposal||current!==proposal)return false;
   const {extra,at}=proposal,slots=state.slots.slice();
   slots.splice(at,0,extra);
   return apply({...state,slots});
  },
  undo(){return history.length>0&&replaceState(history.pop());},
  reset(){return apply(origin);},
  check(){
   if(!state.slots.length)return null;
   if(result)return result;
   const sentenceSnapshot=snapshot(state);
   const analysis=analyzeSentence(sentenceSnapshot,registry);
   proposal=supplement(state,analysis,available);
   result={sentenceSnapshot,analysis,offer:proposal};
   return result;
  }
 };
}
