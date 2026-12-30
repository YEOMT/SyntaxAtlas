// Linguistic evidence only. The scorer owns all amounts, floors and rounding.
// A trial never touches the editor, RNG or inventory. Insertions are unowned
// grammatical slots (null), used only to prove a reading, never to score one.
import {hasGrammar097,hasGrammar098,hasGrammar0910,hasGrammar0911,hasGrammar0915,hasPropositions} from '../../data/betaPolicy.js';
import {formsForCard} from '../../data/language/index.js';
import {activityFeedback,incompleteFeedback,parallelFeedback,participleFeedback} from './correction.js';
import {parseSupportedClause} from './parser.js';

const id=t=>t.cardInstanceId;
const word=t=>t?.surface.toLowerCase();
const pos=(t,p)=>t?.lex.pos===p;
const verb=t=>pos(t,'VERB')&&t.forms.some(f=>f.grammaticalFeatures.tense);
const subject=t=>pos(t,'PRONOUN')&&t.forms.some(f=>f.grammaticalFeatures.case==='NOMINATIVE');
const finite=t=>verb(t)&&t.forms.some(f=>['PRESENT','PAST','FUTURE'].includes(f.grammaticalFeatures.tense));
const accepts=(t,frame)=>t?.senses.some(s=>s.frameBindings.some(b=>b.frameId===frame&&b.runtimeReady));
const joins=t=>['and','but','or','because','if','that','when'].includes(word(t));
const move=(arr,i,to)=>{const a=arr.slice();a.splice(to,0,...a.splice(i,1));return a;};
const omit=(arr,i)=>arr.filter((_,k)=>k!==i);
const sentence=(ts,comma=null)=>{
 const s=ts.map((t,i)=>t.surface+(i+1===comma?',':'')).join(' ');
 return s.charAt(0).toUpperCase()+s.slice(1)+'.';
};
const complete=a=>a?.status==='VALID'||a?.status==='VALID_WITH_ISSUES';
const mark=(code,t,messageKo,more={})=>({code,cardIds:[id(t)],position:t.position,messageKo,...more});
const rateOrder=['FULL','MINOR','LOCAL','FRAGMENT','ZERO'];
const severity=list=>{
 const n=list.reduce((v,i)=>v+(i.level==='FRAGMENT'?3:i.level==='LOCAL'?2:1),0);
 return rateOrder[Math.min(3,n)];
};

function attribute(a,tokens,extra,removed){
 const nodes=new Map(a.nodes.map(n=>[n.id,n]));
 const markers=new Set(a.resolvedTokenRoles.filter(r=>['CLAUSE_CONNECTOR','CLAUSE_MARKER','RELATIVE_CONNECTOR','NOMINAL_MARKER'].includes(r.role)).map(r=>r.cardInstanceId));
 const owners=new Map(),rows=[];
 for(const c of [...a.clauses].sort((x,y)=>(x.level??0)-(y.level??0))){
  const ids=nodes.get(c.nodeId)?.cardIds??[];
  const row={id:c.id,role:c.role,parentId:c.parentClauseId??null,finiteCardId:c.finiteVerbCardIds?.[0]??null,cardIds:[],causeIds:[]};
  rows.push(row);
  for(const cid of ids)owners.set(cid,row);
 }
 if(extra){
  rows.push(extra);
  for(const cid of extra.members)owners.set(cid,extra);
  delete extra.members;
 }
 // A correction proof can omit the student's infinitive marker. Keep
 // that card with its governing clause, never with an unrelated matrix.
 for(const issue of a.issues){
  if(!['GERUND_REQUIRED','BARE_COMPLEMENT_REQUIRED'].includes(issue.code))continue;
  const owner=owners.get(issue.anchorId);
  if(owner)for(const cid of issue.cardIds)if(!owners.has(cid))owners.set(cid,owner);
 }
 const main=rows.find(r=>r.id===a.mainClauseId)??rows[0];
 for(const t of tokens){
  if(markers.has(id(t))||removed.has(id(t)))continue;
  (owners.get(id(t))??main)?.cardIds.push(id(t));
 }
 const seen=new Map();
 for(const problem of a.issues){
  if(problem.punctuation)continue;
  const target=problem.cardIds.at(-1),index=tokens.findIndex(t=>id(t)===target);
  const position=problem.position??index;
  const row=owners.get(problem.anchorId)??owners.get(target)??main;
  const causeId=[row?.id,problem.code,problem.anchorId??row?.finiteCardId,problem.gap??problem.cardIds.join('|')].join(':');
  if(seen.has(causeId))continue;
  seen.set(causeId,{...problem,position,displayPosition:position+1,kind:problem.code,causeId,clauseId:row?.id??null});
  row?.causeIds.push(causeId);
 }
 a.issues=[...seen.values(),...a.issues.filter(i=>i.punctuation)].map((x,i)=>({...x,id:x.id??'credit.issue.'+i}));
 for(const row of rows){
  row.grade=severity(row.causeIds.map(key=>seen.get(key)));
  if(row.grade==='FULL'&&!row.parentId&&['MAIN','COORDINATE'].includes(row.role)){
   const clause=a.clauses.find(c=>c.id===row.id);
   const ids=nodes.get(clause?.nodeId)?.cardIds;
   if(ids?.length&&ids.length<tokens.length&&ids.every(cid=>cid!=null&&!removed.has(cid))&&
      !a.issues.some(i=>i.cardIds.some(cid=>ids.includes(cid))))row.floorCardIds=ids;
  }
 }
 for(const row of rows){
  if(row.floorCardIds&&rows.some(other=>other.grade!=='FULL'&&other.cardIds.some(cid=>row.floorCardIds.includes(cid))))delete row.floorCardIds;
 }
 return rows;
}

function trials(tokens,registry,punctuation,harborTarget){
 const cache=new Map();
 let count=0,limited=false;
 const remap=(list,p)=>list.filter(t=>t.position<p.gapIndex).length;
 const example=list=>sentence(list,hasGrammar097(registry.gradingPolicy)&&punctuation.length?remap(list,punctuation[0]):null);
 function parse(list){
  if(!list.length||list.length>24)return;
  const key=JSON.stringify(list.map(t=>[t.position,t.selectionId]));
  if(cache.has(key))return cache.get(key);
  if(count>=32){limited=true;return;}
  count++;
  const marks=punctuation.map(p=>({...p,gapIndex:remap(list,p)}));
  try{
   const result=parseSupportedClause(list.map((t,i)=>({...t,position:i})),registry,{punctuation:marks,harborTarget});
   cache.set(key,result);
   return result;
  }catch(error){if(error.code!=='ENGINE_LIMIT')throw error;limited=true;}
 }
 function form(surface,at,original,tense){
  const f=registry.forms.find(v=>v.runtimeReady&&word(v)===surface&&(!tense||v.grammaticalFeatures.tense===tense)&&(!original||original.lexemeId===v.lexemeId||original.lex.id===v.lexemeId));
  if(!f)return;
  const lex=registry.lexemeById[f.lexemeId],senses=lex.senseIds.map(k=>registry.senseById[k]).filter(Boolean);
  const forms=lex.formIds.map(k=>registry.formById[k]).filter(v=>v.runtimeReady&&word(v)===surface&&(!tense||v.id===f.id));
  return {position:at,lex,lexemeId:lex.id,sense:senses.find(s=>s.id.endsWith('.sense.basic'))??senses[0],senses,forms,surface:f.surface,selectionId:f.id,cardInstanceId:original?.cardInstanceId??null,cardDefId:original?.cardDefId??registry.cards.find(c=>c.lexemeId===lex.id)?.id};
 }
 function singular(t){
  // A shared spelling can also be a third-person verb. Inflect the
  // noun selected by this NP, not the parser's default verb candidate.
  const noun=t.forms.find(f=>f.allowedRoleCandidates.includes('NOUN_HEAD')&&f.grammaticalFeatures.number==='PLURAL');
  if(!noun)return;
  const lex=registry.lexemeById[noun.lexemeId];
  if(!hasGrammar0910(registry.gradingPolicy)&&!pos(t,'NOUN'))return;
  return form(lex.lemma,t.position,{...t,lex,lexemeId:lex.id});
 }
 function superlative(t){
  const f=t.lex.formIds.map(k=>registry.formById[k]).find(f=>f.runtimeReady&&f.grammaticalFeatures.degree==='SUPERLATIVE');
  return f&&form(word(f),t.position,t);
 }
 function insert(at,surface,source=tokens){
  const slot=form(surface,at-.5);
  return slot&&[...source.slice(0,at),slot,...source.slice(at)];
 }
 return {registry,parse,form,insert,singular,superlative,example,attempts:()=>count,limited:()=>limited};
}

// One noun edit can resolve both number checks. Verify against the same
// subject and finite head. Never collapse errors just because they co-occur.
function nounFeedback(a,ts,trial){
 const handled=new Set();
 for(const issue of a.issues){
  if(issue.code==='ARTICLE_FORM'){
   const at=ts.findIndex(t=>id(t)===issue.cardIds[0]);
   if(at<0)continue;
   const expected=word(ts[at])==='a'?'an':'a';
   Object.assign(issue,{position:at,cardIds:[id(ts[at])],expected,
    messageKo:(at+1)+'번째 '+ts[at].surface+' → '+expected+' · 바로 뒤 단어의 첫소리에 맞춰 보세요.'});
  }
  if(issue.code!=='DETERMINER_NUMBER_AGREEMENT')continue;
  const nounId=issue.cardIds.at(-1),at=ts.findIndex(t=>id(t)===nounId);
  const noun=ts[at];
  const singular=noun&&trial.singular(noun);
  if(!singular)continue;
  const fixed=ts.slice();fixed[at]=singular;
  const proof=trial.parse(fixed);
  if(!complete(proof)||proof.mainFrameId!==a.mainFrameId)continue;
  const agreement=a.issues.find(i=>i.code==='SUBJECT_VERB_AGREEMENT'&&i.subjectId===nounId);
  const others=a.issues.filter(i=>i!==issue&&i!==agreement);
  if(proof.issues.length!==others.length||!others.every(i=>proof.issues.some(p=>p.causeId===i.causeId)))continue;
  if(agreement)handled.add(agreement);
  Object.assign(issue,{cardIds:[nounId],position:at,expected:singular.surface,
   messageKo:(at+1)+'번째 '+noun.surface+' → '+singular.surface+' · 앞의 한정사에 맞춰 단수로 써 보세요.'});
 }
 a.issues=a.issues.filter(i=>!handled.has(i));
}

// A corrected example has to pass the same parser without any recovery.
function corrections(a,ts,trial,verify){
 const order=a.issues.find(i=>i.code==='DATIVE_ORDER');
 if(order){
  const {recipient,recipientEnd,start,preposition}=order;
  const variants=[[...ts.slice(0,start),...ts.slice(recipient,recipientEnd),
    ...ts.slice(start,recipient),...ts.slice(recipientEnd)]];
  // Prefer the prepositional reading with a pronominal theme.
  if(preposition&&word(ts[start])==='it')variants.length=0;
  if(preposition)variants.push(trial.insert(recipient,preposition));
  return variants.filter(list=>list&&trial.parse(list)?.status==='VALID').map(trial.example);
 }
 const edits=[];
 for(const issue of a.issues){
  if(issue.punctuation)continue;
  const t=ts[issue.position];if(!t)return [];
  const expected=issue.expected??issue.messageKo.match(/→ ([a-zA-Z]+)/)?.[1]?.toLowerCase();
  if(issue.code==='FINITE_PAST_REQUIRED'||issue.code==='FINITE_PRESENT_REQUIRED')continue;
  if(hasGrammar097(trial.registry.gradingPolicy)&&issue.code==='EMBEDDED_QUESTION_ORDER'&&issue.cardIds.length===2){
   const at=ts.findIndex(x=>id(x)===issue.cardIds[0]);
   if(at<0||at>=t.position||t.position>=issue.subjectEnd)continue;
   // Remove interrogative DO from the example, transferring its tense
   // and agreement to the lexical verb. Only a clean reparse is shown.
   const aux=ts[at],lexical=ts[issue.subjectEnd];
   if(aux.lex.lemma==='do'&&verb(lexical)){
    const tense=aux.forms.find(f=>['PRESENT','PAST'].includes(f.grammaticalFeatures.tense))?.grammaticalFeatures;
    const form=tense&&lexical.lex.formIds.map(key=>trial.registry.formById[key]).find(f=>f.runtimeReady&&
     f.grammaticalFeatures.tense===tense.tense&&(tense.tense==='PAST'||f.grammaticalFeatures.person===tense.person));
    const replacement=form&&trial.form(word(form),lexical.position,lexical,tense.tense);
    if(replacement){
     edits.push({at:lexical.position,replacement},{at,remove:true});
     issue.messageKo=`간접의문문에서는 조동사 ${aux.surface}를 빼고 주어 뒤에 ${replacement.surface}를 써요.`;
     continue;
    }
   }
   edits.push({at,after:issue.subjectEnd-1});
   continue;
  }
  if(['SUPERLATIVE_FORM_OR_DETERMINER','DOUBLE_COMPARISON_MARKING'].includes(issue.code)&&
     word(ts[t.position-1])==='most'&&word(ts[t.position-2])==='the'){
   const fixed=ts.slice();
   const replacement=trial.superlative(t);
   if(replacement){
    fixed.splice(t.position-1,2,replacement);
    if(trial.parse(fixed)?.status==='VALID'){
     issue.messageKo='most '+t.surface+' → '+replacement.surface+' · 이 단어는 최상급 형태를 선택하세요.';
     return [sentence(fixed)];
    }
   }
  }
  if(hasGrammar0910(trial.registry.gradingPolicy)&&['ARTICLE_COUNTABILITY_MISMATCH','DETERMINER_NUMBER_AGREEMENT'].includes(issue.code)&&!expected){
   const article=ts.findIndex(t=>id(t)===issue.cardIds[0]);
   if(article>=0&&['a','an'].includes(word(ts[article]))&&trial.parse(omit(ts,article))?.status==='VALID'){
    issue.messageKo=(article+1)+'번째 관사 '+ts[article].surface+'를 빼고 명사는 그대로 두세요.';
    issue.position=article;issue.displayPosition=article+1;issue.cardIds=[id(ts[article])];edits.push({at:article,remove:true});continue;
   }
  }
  if(issue.code==='DETERMINER_REQUIRED'){
   const at=issue.phraseStart?ts.findIndex(w=>id(w)===issue.phraseStart):ts.indexOf(t);
   if(at<0)continue;
   for(const article of ['a','an','the']){
    const candidate=trial.insert(at,article,ts);
    if(!candidate)continue;
    const res=trial.parse(candidate);
    if(complete(res)&&!res.issues.some(i=>['ARTICLE_FORM','DETERMINER_REQUIRED'].includes(i.code)&&
       (i.cardIds.includes(id(t))||i.cardIds.includes(null)))){
     issue.gap=at;issue.expected=article;
     issue.messageKo=ts[at].surface+' 앞에 '+article+(article==='an'?'을':'를')+' 넣어 보세요.';
     edits.push({at,add:candidate[at]});break;
    }
   }
  }else if(expected){
   // A multipurpose card can be indexed by a noun or adjective even
   // when this predicate selected its verb. Reparse that same card.
   let source=t;
   if(hasGrammar0915(trial.registry.gradingPolicy)&&issue.code==='SUBJECT_VERB_AGREEMENT'&&verb(t)){
    source={...t,lexemeId:t.lex.id};
   }else if(hasGrammar0911(trial.registry.gradingPolicy)&&issue.code==='INFINITIVE_BASE_REQUIRED'){
    const form=t.forms.find(f=>f.grammaticalFeatures.tense&&
     trial.registry.lexemeById[f.lexemeId]?.lemma===expected);
    if(form)source={...t,lexemeId:form.lexemeId,lex:trial.registry.lexemeById[form.lexemeId]};
   }
   const replacement=issue.code==='DETERMINER_NUMBER_AGREEMENT'&&hasGrammar0910(trial.registry.gradingPolicy)?
    trial.singular(t):trial.form(expected,t.position,source,issue.requiredTense);
   if(replacement){edits.push({at:t.position,replacement});issue.expected=replacement.surface;}
  }
 }
 if(!edits.length)return [];
 const changed=ts.slice();
 for(const {at,add,replacement,after,remove} of edits.sort((a,b)=>b.at-a.at)){
  if(remove)changed.splice(at,1);
  else if(after!==undefined)changed.splice(after,0,...changed.splice(at,1));
  else if(add)changed.splice(at,0,add);else changed[at]=replacement;
 }
 const proof=trial.parse(changed);
 return proof?.status==='VALID'&&(!verify||verify(proof))?[trial.example(changed)]:[];
}

// Prefer one missing infinitive marker over a second, defective finite
// clause when an overt object belongs to a licensed object + TO predicate.
// The trial justifies the gap, never an SVOC or infinitive multiplier.
function objectInfinitiveGap(ts,raw,trial){
 if(!raw.issues.some(i=>i.code==='OBJECT_TO_REQUIRED'||i.code==='PRONOUN_CASE'))return;
 if(ts.some(joins))return;
 for(let i=3;i<ts.length;i++){
  const predicate=ts[i],object=ts[i-1];
  if(!verb(predicate)||word(predicate)!==predicate.lex.lemma||
      !pos(object,'NOUN')&&!(pos(object,'PRONOUN')&&object.forms.some(f=>f.grammaticalFeatures.case==='OBJECTIVE')))continue;
  const fixed=trial.insert(i,'to'),proof=fixed&&trial.parse(fixed);
  if(proof?.status!=='VALID'||proof.mainFrameId!=='frame.svoc'||
     !proof.grammarHits.some(h=>h.tag==='CLAUSE.INFINITIVE'&&h.cardIds.includes(null)&&h.cardIds.includes(id(predicate))))continue;
  const head=proof.clauses.find(c=>c.id===proof.mainClauseId)?.verbCardId;
  if(!head)continue;
  return {extra:{id:'clause.main',parentId:null,role:'MAIN',finiteCardId:head,members:ts.map(id),cardIds:[],causeIds:[]},
   issues:[mark('MISSING_INFINITIVE_TO',predicate,predicate.surface+' 앞에 to를 넣어 보세요.',
      {gap:i,anchorId:head,expected:'to',level:'LOCAL'})],examples:[sentence(fixed)]};
 }
}

// Consecutive copies of the same adjunct cannot farm length, modifier or
// polish bonuses. Keep licensed intensifiers and repetitions across clauses.
function repeatedAdjuncts(ts,raw,trial){
 const spans=new Map();
 for(const h of raw.grammarHits){
  const i=ts.findIndex(t=>id(t)===h.cardIds[0]);
  if(i<0)continue;
  if(h.tag==='PHRASE.PP'||h.tag==='MODIFIER.ADVERB'&&h.cardIds.length===1&&
      !ts[i].senses.some(s=>s.adverbPolicy?.degree)){
   if(h.cardIds.every((cid,k)=>ts[i+k]&&id(ts[i+k])===cid))spans.set(i,h.cardIds.length);
  }
 }
 const removed=new Set(),issues=[];
 for(const [i,n] of spans){
  if(spans.get(i+n)!==n||removed.has(id(ts[i])))continue;
  const duplicate=[];
  for(let j=i+n;spans.get(j)===n;j+=n){
   const span=ts.slice(j,j+n);
   if(!span.every((t,k)=>word(ts[i+k])===word(t)))break;
   duplicate.push(...span.map(id));
  }
  if(!duplicate.length)continue;
  for(const cid of duplicate)removed.add(cid);
  issues.push(mark('EXTRA_WORD',ts[i+n],'같은 꾸밈말이 이어져요. 한 번만 써 보세요.',
    {cardIds:duplicate,anchorId:id(ts[i])}));
 }
 if(!removed.size)return;
 const kept=ts.filter(t=>!removed.has(id(t))),base=trial.parse(kept);
 if(complete(base)&&base.mainFrameId===raw.mainFrameId&&base.issues.length===raw.issues.length&&
    base.issues.every(e=>raw.issues.some(r=>r.causeId===e.causeId)))
  return {base,issues,removed:[...removed],ceiling:kept.map(id),examples:base.status==='VALID'?[sentence(kept)]:[]};
}

// Remove one identifiable extra card only when the rest already forms a
// sentence. A second identical word can have a different role (e.g. had had).
function intrusion(ts,raw,trial){
 if(!ts.some(finite))return;
 const modal=raw.issues.some(i=>i.code==='MODAL_BASE_REQUIRED');
 const bare=raw.issues.some(i=>i.code==='CAUSATIVE_BASE_REQUIRED');
 for(let i=1;i<ts.length;i++){
  const t=ts[i],same=word(t)===word(ts[i-1]);
  const strayTo=(modal||bare)&&word(t)==='to'&&verb(ts[i+1]);
  const degree=raw.status==='INVALID_CORE'&&verb(ts[i-1])&&t.sense.adverbPolicy?.degree&&
   !t.sense.adverbPolicy.positions.includes('PRE_VERB')&&pos(ts[i+1],'NOUN')&&!ts[i+1].forms.some(f=>f.allowedRoleCandidates.includes('ADJECTIVE'));
  if(!same&&!strayTo&&!degree)continue;
  const kept=omit(ts,i),base=trial.parse(kept);
  if(base?.status!=='VALID'||!base.resolvedTokenRoles.some(r=>r.role==='SUBJECT'))continue;
  if(strayTo&&!(modal&&['can','will'].includes(ts[i-1].lex.lemma)||bare&&
    base.clauses.some(c=>c.internalFrameId==='frame.svoc.bare')))continue;
  const doubleTo=hasPropositions(trial.registry.gradingPolicy)&&same&&word(t)==='to'&&
   base.resolvedTokenRoles.some(r=>r.cardInstanceId===id(ts[i-1])&&r.role==='INFINITIVE_CONNECTOR');
  const message=doubleTo?'부정사의 to가 겹쳤어요. 두 번째 to를 빼세요.':degree?'명사 바로 앞에서 이 부사가 꾸밀 말을 찾기 어려워요. 빼고 읽어 보세요.':
   modal?'조동사 다음에는 to 없이 동사원형을 써요.':
   bare?'사역동사 뒤의 목적격보어에는 to 없이 동사원형을 써요.':
   t.surface+' 카드가 이어서 두 번 나왔어요. 한 장을 빼 보세요.';
  const code=doubleTo?'DUPLICATE_INFINITIVE_TO':modal?'MODAL_BASE_REQUIRED':bare?'CAUSATIVE_BASE_REQUIRED':'EXTRA_WORD';
  // Proof by removing a repeated connector cannot unlock the very
  // construction that crosses it. Independent goals remain available.
  const brokenLink=same&&hasGrammar0911(trial.registry.gradingPolicy)&&
   base.grammarHits.some(h=>h.connectorCardIds?.includes(id(ts[i-1])));
  return {base,interruption:word(t)==='to'||brokenLink?i:null,issues:[mark(code,t,message,{anchorId:id(ts[i-1])})],
   removed:[id(t)],ceiling:kept.map(id),examples:[sentence(kept)]};
 }
}

// Prove an omitted finite BE with the registered predicate, including
// locatives and progressives. Use the proof only to partition the real cards.
// A fabricated finite verb must never become a frame, tense or boss witness.
function missingBe(ts,trial){
 const candidates=[];
 for(let i=1;i<ts.length;i++){
  const head=ts[i-1],next=ts[i];
  if(!subject(head)&&!pos(head,'NOUN'))continue;
  // Article-led nominal groups can stand alone as a caption (a dog
  // with a friend). Do not turn that attachment into a free predicate.
  if(pos(head,'NOUN')&&['a','an','the'].includes(word(ts[i-2]))&&
     (pos(next,'DETERMINER')||['with','in','at','on'].includes(word(next))))continue;
  const progressive=next.forms.some(f=>f.grammaticalFeatures.tense==='PRESENT_PARTICIPLE');
  if(!(progressive||pos(next,'ADJECTIVE')||pos(next,'DETERMINER')||
      pos(next,'ADVERB')&&pos(ts[i+1],'ADJECTIVE')||subject(head)&&pos(next,'NOUN')||
      ['in','at','on','with','home'].includes(word(next))))continue;
  if(i>1&&!joins(ts[i-2])&&!pos(head,'NOUN')&&!accepts(ts[i-2],'frame.svo.content'))continue;
  const f=head.forms[0].grammaticalFeatures;
  const be=f.person===1&&f.number==='SINGULAR'?'am':f.number==='PLURAL'||f.person===2?'are':'is';
  const added=trial.form(be,i-.5);
  if(added)candidates.push({i,head,next,be,added});
 }
 const pairs=candidates.length===2&&ts.some(joins)?[candidates]:[];
 for(const edits of [...candidates.slice(0,6).map(g=>[g]),...pairs]){
  const fixed=ts.slice();
  for(const {i,added} of [...edits].reverse())fixed.splice(i,0,added);
  const proof=trial.parse(fixed);
  if(!complete(proof))continue;
  const incidental=[];
  if(proof.status!=='VALID'){
   // The other error must be independently located and one edit must
   // verify the whole reading. Never invent a missing content word.
   if(edits.length!==1||proof.issues.length!==1)continue;
   const [e]=proof.issues,at=ts.findIndex(t=>id(t)===e.cardIds.at(-1));
   if(at<0)continue;
   const j=fixed.indexOf(ts[at]);
   if(e.code==='DETERMINER_REQUIRED'&&subject(edits[0].head)&&
      ts[at].senses.some(s=>s.referent==='PERSON')&&e.phraseStart===id(edits[0].next)){
    for(const article of ['a','an']){
     const corrected=fixed.slice(),gap=edits[0].i;
     corrected.splice(gap+1,0,trial.form(article,gap-.25));
     if(trial.parse(corrected)?.status!=='VALID')continue;
     fixed.splice(0,fixed.length,...corrected);
     incidental.push(mark(e.code,ts[at],'사람 한 명을 나타내는 명사 앞에 관사 '+article+(article==='an'?'을':'를')+' 넣어 보세요.',{gap,expected:article}));
     break;
    }
   }else if(e.code==='SUBJECT_VERB_AGREEMENT'){
    const form=trial.form(e.expected,at,ts[at]);
    if(!form)continue;
    fixed[j]=form;
    if(trial.parse(fixed)?.status==='VALID')incidental.push(mark(e.code,ts[at],
     (at+1)+'번째 '+ts[at].surface+' → '+form.surface+' · 주어에 맞는 형태를 써요.',{expected:form.surface}));
   }
   if(!incidental.length)continue;
  }
  const nodes=new Map(proof.nodes.map(n=>[n.id,n.cardIds]));
  const missing=proof.clauses.filter(c=>proof.verbPhrases.some(v=>v.clauseId===c.id&&
    v.finiteIndex!=null&&fixed[v.finiteIndex].cardInstanceId===null));
  if(missing.length!==edits.length||!edits.every(({head})=>missing.some(c=>
    nodes.get(c.subjectNodeId)?.includes(id(head))&&(
     c.frameId?.startsWith('frame.svc')||c.internalFrameId==='frame.beLocative'||
     proof.grammarHits.some(h=>h.tag==='TIME.PROGRESSIVE'&&h.cardIds.includes(null)&&h.cardIds.includes(c.verbCardId))))))continue;
  // Without a predicate, repeating the very same nominal head on both
  // sides is not enough evidence of a subject/complement relation.
  if(missing.some(c=>c.frameId==='frame.svc.np'&&edits.some(({head})=>
    nodes.get(c.subjectNodeId)?.includes(id(head))&&ts.some(t=>
      nodes.get(c.subjectComplementNodeId)?.includes(id(t))&&t.lex.id===head.lex.id))))continue;
  const markers=proof.resolvedTokenRoles.filter(r=>['CLAUSE_CONNECTOR','NOMINAL_MARKER','CLAUSE_MARKER'].includes(r.role)).map(r=>r.cardInstanceId);
  const issues=edits.map(({i,head,next,be})=>mark('MISSING_COPULA',next,
    head.surface+' 뒤에 '+be+' 동사를 넣어 보세요.',{level:'LOCAL',gap:i,expected:be}));
  issues.push(...incidental);
  // Retain the original main clause only if it also parses on its own.
  const boundary=ts.findIndex(t=>markers.includes(id(t)));
  if(missing.length===1&&proof.clauses.length===2&&boundary>0&&
     missing[0].id!==proof.mainClauseId&&['and','but','or','because','when'].includes(word(ts[boundary]))){
   const left=trial.parse(ts.slice(0,boundary));
   if(left?.status==='VALID'&&left.clauses.length===1)return {base:left,issues,
    extra:{id:'clause.tail',parentId:null,role:missing[0].role,finiteCardId:null,
      members:ts.slice(boundary+1).map(id),cardIds:[],causeIds:[]},
    removed:markers,examples:[sentence(fixed)]};
  }
  return {creditPartition:proof,issues,removed:markers,examples:[sentence(fixed)]};
 }
}

// A condition or time clause can establish a command context.
// With a preposed clause, the student's comma must delimit that same clause.
// The trial changes one selectable form, retaining every physical card.
function commandForm(ts,trial,punctuation){
 const {registry}=trial;
 const marker=t=>['if','when'].includes(t?.lex.lemma);
 const preposed=marker(ts[0]),start=preposed?punctuation[0]?.gapIndex:0;
 const standalone=registry.syntax0921&&!punctuation.length&&!ts.some(marker);
 if(!standalone&&(preposed?(!start||start>=ts.length):punctuation.length||!ts.some(marker)))return;
 if(!verb(ts[start])&&!pos(ts[start],'ADVERB'))return;
 const head=ts.slice(start).find(verb);
 if(!head||registry.formById[head.selectionId]?.lexemeId!==head.lex.id)return;
 const plain=formsForCard(head.cardDefId,{registry}).find(f=>f.lexemeId===head.lex.id&&
  word(f)===head.lex.lemma&&['BASE','PRESENT'].includes(f.grammaticalFeatures.tense));
 if(!plain||plain.id===head.selectionId)return;
 // Without a clause establishing command context, only a syncretic
 // first form can be recovered. Never change a word or infer an object.
 if(standalone&&(head.position!==0||word(head)!==word(plain)))return;
 const fixed=ts.slice(),cid=id(head);
 fixed[head.position]={...head,selectionId:plain.id,surface:plain.surface,forms:[plain]};
 const proof=trial.parse(fixed);
 if(proof?.status!=='VALID'||proof.issues.length||proof.coverage.unlicensedCardIds.length)return;
 const root=proof.nodes.find(n=>n.id===proof.rootNodeId);
 if(standalone?root?.type!=='CLAUSE':root?.type!=='ADVERBIAL_CONNECTION'||root.linkRole!=='ADVERBIAL_CLAUSE')return;
 const connector=ts.find(t=>id(t)===root.connector);
 const main=proof.clauses.find(c=>c.id===proof.mainClauseId);
 const vp=proof.verbPhrases.find(v=>v.clauseId===main?.id&&v.verbCardIds?.[0]===cid);
 if(!standalone&&!marker(connector)||main?.mood!=='IMPERATIVE'||!vp||
    proof.nodes.find(n=>n.id===main.nodeId)?.cardIds[0]!==id(ts[start])||
    !standalone&&!proof.clauses.some(c=>c.parentClauseId===main.id&&c.role==='ADVERBIAL'&&c.finite))return;

 // Keep the real arguments and the unaffected clause. The corrected head
 // cannot supply a frame, link, tense or rune witness in the submission.
 const problem=mark('IMPERATIVE_BASE_REQUIRED',head,head.surface===plain.surface?
  `철자는 같아요. 명령문에서는 ${head.surface} 카드의 원형을 선택하세요.`:
  `명령문에서는 동사원형을 써요. ${head.surface} → ${plain.surface}`,
  {id:'issue.0',expected:plain.surface,expectedFormId:plain.id});
 const base={...proof,
  clauses:proof.clauses.map(c=>c===main?{...c,implicitSubject:{...c.implicitSubject,verified:false}}:c),
  verbPhrases:proof.verbPhrases.map(v=>v===vp?{...v,chainWellFormed:false,issueIds:[problem.id]}:v),
  grammarHits:proof.grammarHits.filter(h=>!h.cardIds.includes(cid)),
  evidenceMarks:proof.evidenceMarks.filter(h=>!h.cardIds.includes(cid))};
 return {base,issues:[problem],examples:[trial.example(fixed)],praiseKo:standalone?'같은 낱말의 형태만 확인하세요.':connector.surface+'절을 잘 만들었어요.'};
}

// The only second edit allowed after recovering a selected participle is
// one local diagnosis from the parser. No reordering, deletion or search
// for an easier fragment. Every original card must keep its role.
const companionCauses=new Set(['DETERMINER_REQUIRED','ARTICLE_FORM','PRONOUN_CASE',
 'SUBJECT_VERB_AGREEMENT','INFINITIVE_BASE_REQUIRED','AUXILIARY_FORM_REQUIRED']);
function sameReading(before,after){
 return !after.coverage.unlicensedCardIds.length&&before.clauses.length===after.clauses.length&&
  before.clauses.every((c,i)=>{
   const other=after.clauses[i];
   return c.role===other.role&&c.parentClauseId===other.parentClauseId&&
    c.verbCardId===other.verbCardId&&c.internalFrameId===other.internalFrameId&&
    c.finiteVerbCardIds.every(cid=>other.finiteVerbCardIds.includes(cid));
  })&&before.resolvedTokenRoles.every(r=>after.resolvedTokenRoles.some(x=>
    x.cardInstanceId===r.cardInstanceId&&x.role===r.role));
}

// A separate clause can keep evidence verified on its own original tokens.
// Never lift an embedded clause, a shorter prefix or a coordinate's FRAME.
function independentPeer(ts,trial,partition,issues){
 if(!partition.clauses.some(c=>c.role==='COORDINATE'&&!c.parentClauseId))return;
 for(const c of partition.clauses){
  if(c.parentClauseId||!['MAIN','COORDINATE'].includes(c.role))continue;
  const members=partition.nodes.find(n=>n.id===c.nodeId)?.cardIds??[];
  const list=ts.filter(t=>members.includes(id(t)));
  if(!list.length||issues.some(i=>i.cardIds.some(cid=>members.includes(cid))))continue;
  const offset=list[0].position;
  if(!list.every((t,i)=>t.position===offset+i))continue;
  const actual=trial.parse(list);
  if(actual?.status!=='VALID'||actual.coverage.unlicensedCardIds.length||
     actual.clauses[0]?.verbCardId!==c.verbCardId||actual.clauses[0].internalFrameId!==c.internalFrameId)continue;
  if(c.role==='MAIN')return actual;
  // Keep the normal independent score floor for complex peers. For a plain
  // coordinate, carry its verified clause-local hits at the original offsets.
  if(actual.clauses.length!==1)continue;
  const grammarHits=actual.grammarHits.filter(h=>h.scope!=='MAIN_CLAUSE');
  return {...actual,mainClauseId:null,mainScoreClauseId:null,primaryScoringClauseId:null,mainFrameId:null,
   interpretation:undefined,clauses:[{...actual.clauses[0],role:c.role,id:c.id}],
   nodes:actual.nodes.map(n=>n.clauseId?{...n,clauseId:c.id}:n),
   verbPhrases:actual.verbPhrases.map(v=>({...v,clauseId:c.id,range:v.range.map(i=>offset+i),
    finiteIndex:v.finiteIndex===null?null:offset+v.finiteIndex,lexicalIndex:offset+v.lexicalIndex})),
   grammarHits,evidenceMarks:actual.evidenceMarks.filter(m=>grammarHits.some(h=>h.evidenceKey===m.evidenceKey))};
 }
}
function finiteFormRepair(ts,trial){
 for(const t of ts){
  if(!t.fixedTense||!verb(t)||finite(t))continue;
  const selected=trial.registry.formById[t.selectionId];
  if(selected.grammaticalFeatures.tense!=='PAST_PARTICIPLE')continue;
  // A p.p. may share a spelling with the present form instead of
  // the past. Only a full reparse can license that form as a finite head.
  const target=trial.form(word(t),t.position,t,'PAST')||
   (trial.registry.syntax0920&&trial.form(word(t),t.position,t,'PRESENT'));
  if(!target||target.lexemeId!==selected.lexemeId)continue;
  const fixed=ts.slice();
  fixed[t.position]={...t,selectionId:target.selectionId,forms:target.forms};
  const proof=trial.parse(fixed);
  if(!complete(proof)||proof.coverage.unlicensedCardIds.length||proof.issues.length>1||
     !proof.clauses.some(c=>c.finiteVerbCardIds?.includes(id(t))))continue;
  const tense=target.forms[0].grammaticalFeatures.tense;
  const label=tense==='PAST'?'과거형':'원형(현재형)';
  const prompt=(t.position+1)+'번째 '+t.surface+' · 철자는 같아요. 형태에서 과거분사 → '+label+'으로 바꿔요.';
  const issues=[mark(tense==='PAST'?'FINITE_PAST_REQUIRED':'FINITE_PRESENT_REQUIRED',t,prompt,
   {expected:t.surface,expectedFormId:target.selectionId,requiredTense:tense,level:'MINOR'})];
  let examples=[];
  if(proof.issues.length){
   const problem=proof.issues[0];
   if(!companionCauses.has(problem.code)||problem.cardIds.includes(id(t)))continue;
   const cause={...problem,position:problem.position??ts.findIndex(x=>id(x)===problem.cardIds.at(-1))};
   const repair={issues:[cause]};
   nounFeedback(repair,fixed,trial);
   examples=corrections(repair,fixed,trial,after=>sameReading(proof,after));
   if(!examples.length)continue;
   issues.push(cause);
  }
  const removed=proof.resolvedTokenRoles.filter(r=>r.role==='CLAUSE_CONNECTOR').map(r=>r.cardInstanceId);
  const base=independentPeer(ts,trial,proof,issues);
  return {base,creditPartition:proof,issues,removed,examples};
 }
}

function recover(ts,raw,trial){
 const {parse,insert}=trial;
 // Remove misplaced modifiers only from the *evidence* projection. Require
 // a licensed attachment as well as a complete predicate without the modifier.
 const moves=[];
 for(let i=1;i<ts.length;i++){
  const t=ts[i],prev=ts[i-1];
  if(pos(t,'ADVERB')&&verb(prev)&&ts[i+1]&&!joins(ts[i+1])&&!verb(ts[i+1])||
     pos(t,'ADVERB')&&verb(prev)&&pos(ts[i+1],'VERB')&&ts[i+1].forms.some(f=>f.allowedRoleCandidates.includes('NOUN_HEAD'))){
   moves.push({i,type:'ADVERB'});
  }else if(pos(t,'ADJECTIVE')&&pos(prev,'NOUN')&&(!ts[i+1]||joins(ts[i+1])))moves.push({i,type:'ADJECTIVE'});
 }
 if(moves.length&&moves.length<=6){
  const misplaced=new Set(moves.map(m=>id(ts[m.i])));
  const fixed=ts.slice();
  for(const {i} of moves)[fixed[i-1],fixed[i]]=[ts[i],ts[i-1]];
  const proposed=parse(fixed);
  if(complete(proposed)&&moves.every(({i,type})=>proposed.resolvedTokenRoles.some(r=>r.cardInstanceId===id(ts[i])&&r.role===type))){
   const stripped=ts.filter(t=>!misplaced.has(id(t))),base=parse(stripped);
   if(complete(base)&&base.mainFrameId===proposed.mainFrameId){
    const issues=moves.map(({i,type})=>mark('MISPLACED_'+type,ts[i],
     ts[i].surface+'를 '+ts[i-1].surface+' 앞으로 옮겨 보세요.',{anchorId:id(ts[i-1]),gap:i-1,expected:ts[i].surface}));
    return {base,issues,removed:[...misplaced],ceiling:stripped.map(id),examples:proposed.status==='VALID'?[sentence(fixed)]:[]};
   }
  }
 }
 if(raw.status==='UNSUPPORTED')return;
 const duplicate=raw.issues.find(i=>i.code==='DUPLICATE_OBJECT'&&i.cardIds.length===1);
 if(duplicate){
  const removed=duplicate.cardIds;
  const rest=ts.filter(t=>!removed.includes(id(t))),base=parse(rest);
  if(base?.status==='VALID')return {base,issues:[duplicate],removed,ceiling:rest.map(id),examples:[sentence(rest)]};
 }
 // Independent clause boundaries must be explicit. Never salvage a scoring
 // subsequence from the middle of an arbitrary fragment.
 const boundary=ts.findLastIndex((t,i)=>i>0&&['and','but','or','because'].includes(word(t)));
 const start=boundary+1,part=ts.slice(start),prefix=ts.slice(0,Math.max(0,boundary));
 const left=prefix.length?parse(prefix):null;
 const leftOK=complete(left);
 if(trial.registry.gapPrepositions){
  // Confirm the open PP in a proof, then retain only the independent
  // physical matrix. No invented connector, PP or relative bonus.
  const v=ts.at(-1),prep=trial.registry.gapPrepositions[v.lex.lemma];
  if(pos(v,'PRONOUN')&&v.forms.some(f=>f.allowedRoleCandidates.includes('NP_OBJECT'))&&
     ts.at(-2)?.forms.some(f=>f.allowedRoleCandidates.includes('PREPOSITION'))){
   const kept=ts.slice(0,-1),proof=parse(kept);
   const pp=proof?.nodes?.find(n=>n.type==='PP'&&n.gapRole==='PREPOSITION_OBJECT'&&n.cardIds.includes(id(kept.at(-1))));
   const rel=pp&&proof.nodes.find(n=>n.type==='RELATIVE_CLAUSE'&&n.antecedentCardId===pp.antecedentCardId);
   if(proof?.status==='VALID'&&rel){
    const base=parse(kept.slice(0,ts.findIndex(t=>id(t)===rel.cardIds[0])));
    if(complete(base))return {base,creditPartition:proof,removed:[id(v)],
     issues:[mark('DUPLICATE_OBJECT',v,'앞의 명사를 가리킨다면 전치사 뒤의 '+v.surface+'을 빼세요.',{anchorId:id(kept.at(-1))})],
     examples:[sentence(kept)]};
   }
  }
  if(prep&&verb(v)){
   const fixed=insert(ts.length,prep),proof=fixed&&parse(fixed);
   const pp=proof?.nodes?.find(n=>n.type==='PP'&&n.gapRole==='PREPOSITION_OBJECT'&&n.cardIds.includes(null));
   const rel=proof?.nodes?.find(n=>n.type==='RELATIVE_CLAUSE'&&n.cardIds.includes(null));
   if(complete(proof)&&rel&&pp&&rel.antecedentCardId===pp.antecedentCardId){
    const cut=ts.findIndex(t=>id(t)===rel.cardIds[0]),base=parse(ts.slice(0,cut));
    if(complete(base)&&base.mainFrameId===proof.mainFrameId&&proof.issues.length===base.issues.length){
     const hint=v.lex.lemma==='dream'?'목표로 삼아 꿈꾼다는 뜻이라면 dream of를 써요.':'무엇에 관해 생각한다는 뜻이라면 think of를 써요.';
     const problem=mark('MISSING_GOVERNED_PREPOSITION',v,hint,{gap:ts.length,expected:prep,level:'LOCAL'});
     return {base,issues:[problem],creditPartition:proof,removed:rel.cardIds.filter(Boolean),
      examples:proof.status==='VALID'?[sentence(fixed)]:[]};
    }
   }
  }
 }
 const be=missingBe(ts,trial);
 if(be)return be;
 const lead=part[0];
 // A noun phrase can be the subject too. Confirm its boundary in the
 // reparse, without turning a lone NP or two adjacent nouns into a sentence.
 let headIndex=0;
 if(!subject(lead)){
  if(pos(lead,'DETERMINER'))headIndex++;
  while(pos(part[headIndex],'ADJECTIVE'))headIndex++;
 }
 const nominal=part[headIndex],subjectOK=subject(lead)||pos(nominal,'NOUN');
 const gap=start+headIndex+1,v=ts[gap];
 const row=(members,finiteCardId=null)=>({id:leftOK?'clause.tail':'clause.main',parentId:null,role:leftOK?'COORDINATE':'MAIN',finiteCardId,members,cardIds:[],causeIds:[]});
 // A same-spelling participle is a recoverable form choice only if the
 // selected verb, as finite past, completes the whole sentence. A trial
 // can partition credit but cannot supply a tense, frame or boss hit.
 if(!hasGrammar0915(trial.registry.gradingPolicy))for(const t of ts){
  if(!verb(t)||finite(t)||!t.forms.some(f=>f.grammaticalFeatures.tense==='PAST_PARTICIPLE'))continue;
  const past=trial.form(word(t),t.position,t,'PAST');
  if(!past)continue;
  const fixed=ts.slice();fixed[t.position]=past;
  const proof=parse(fixed);
  if(proof?.status!=='VALID'||!proof.clauses.some(c=>c.finiteVerbCardIds?.includes(id(t))))continue;
  const prompt=(t.position+1)+'번째 '+t.surface+' · 철자는 같아요. 형태에서 과거형을 선택하세요.';
  const issues=[mark('FINITE_PAST_REQUIRED',t,prompt,{expected:t.surface,level:'MINOR'})];
  const markers=proof.resolvedTokenRoles.filter(r=>r.role==='CLAUSE_CONNECTOR').map(r=>r.cardInstanceId);
  if(leftOK&&t.position>boundary&&markers.includes(id(ts[boundary]))&&proof.clauses.length===2)
   return {base:left,extra:row(part.map(id)),removed:markers,issues};
  return {creditPartition:proof,issues,removed:markers};
 }
 if(leftOK){
  // A complete infinitive followed by a stranded marker (or a predicate
  // without its required argument) is a recoverable unfinished structure.
  // Never export a target or rune from a truncated prefix.
  if(hasGrammar0911(trial.registry.gradingPolicy)&&left.status==='VALID'&&
     ['and','or','but'].includes(word(ts[boundary]))&&word(lead)==='to'&&
     left.nonfinitePhrases.some(n=>n.interpretation==='INFINITIVE'&&n.cardIds.at(-1)===id(prefix.at(-1)))){
   const head=part[1];
   const needsObject=part.length===2&&verb(head)&&accepts(head,'frame.svo')&&!accepts(head,'frame.sv');
   if(part.length===1||needsObject){
    const anchor=part.at(-1);
    return {extra:{...row(ts.map(id)),role:'MAIN',id:'clause.main'},
     removed:ts.slice(boundary).map(id),ceiling:prefix.map(id),
     issues:[mark('UNFINISHED_CLAUSE',anchor,anchor.surface+(needsObject?
      ' 뒤에 동작의 대상을 이어 보세요.':' 뒤에 이어지는 동사의 원형을 넣어 보세요.'),{level:'FRAGMENT',gap:ts.length})]};
   }
  }
  const incompleteAux=subjectOK&&(part.length===headIndex+2||
    part.length===headIndex+3&&v?.lex.lemma==='be'&&['a','an','the'].includes(word(part.at(-1))))&&
    ['be','can','will'].includes(v?.lex.lemma)
    &&v.forms.some(f=>['PRESENT','PAST','MODAL','FUTURE'].includes(f.grammaticalFeatures.tense));
  if(!part.length||part.length===1&&subject(lead)||incompleteAux){
   const marker=ts[boundary];
   return {base:left,extra:row([id(marker),...part.map(id)]),removed:ts.slice(boundary).map(id),ceiling:prefix.map(id),
    issues:[mark('UNFINISHED_CLAUSE',marker,marker.surface+' 뒤에 '+(lead?lead.surface+'의 행동이나 상태를':'문장을')+' 이어 보세요.',{level:'FRAGMENT'})],
    examples:left.status==='VALID'?[sentence(prefix)]:[]};
  }
 }
 // Only registered direction predicates and selected infinitival complements.
 for(let i=1;i<ts.length-1;i++){
  const head=ts[i],next=ts[i+1];
  if(!verb(head))continue;
  const direction=['go','come','run','walk','travel','move','return'].includes(head.lex.lemma)&&
   (pos(next,'DETERMINER')||pos(next,'NOUN')||pos(next,'ADJECTIVE'));
  const infinitive=accepts(head,'frame.svo.to')&&verb(next)&&word(next)===next.lex.lemma;
  if(!direction&&!infinitive)continue;
  const fixed=insert(i+1,'to'),verified=fixed&&parse(fixed);
  if(!complete(verified))continue;
  const agreement=verified.issues.filter(e=>e.code==='SUBJECT_VERB_AGREEMENT'&&e.cardIds[0]===id(head));
  if(verified.issues.length!==agreement.length||agreement.length>1)continue;
  if(direction&&!verified.grammarHits.some(h=>h.tag==='PHRASE.PP'&&h.cardIds.includes(null)))continue;
  if(infinitive&&!verified.grammarHits.some(h=>h.tag==='CLAUSE.INFINITIVE'&&h.cardIds.includes(null)))continue;
  const issue=mark(direction?'MISSING_DIRECTION_TO':'MISSING_INFINITIVE_TO',next,
   (direction?'그곳으로 갔다는 뜻이라면 ':'')+next.surface+' 앞에 to를 넣어 보세요.',
   {gap:i+1,anchorId:id(head),expected:'to',level:direction?'MINOR':'LOCAL'});
  const corrected=fixed.slice();
  if(agreement.length){
   const change=trial.form(agreement[0].expected,i,head);
   if(!change)continue;
   corrected[i]=change;
   if(parse(corrected)?.status!=='VALID')continue;
  }
  // Keep time and frame facts only if the original head stands independently.
  const base=parse(ts.slice(0,i+1));
  if(direction&&trial.registry.gapPrepositions&&complete(base)&&base.issues.length===agreement.length&&
     base.verbPhrases.some(v=>v.lexicalVerbCardId===id(head)||v.cardIds?.includes(id(head))))
   return {base,creditPartition:verified,issues:[issue],examples:[sentence(corrected)]};
  if(direction&&complete(base)&&base.mainFrameId==='frame.sv'&&base.issues.length===agreement.length)
   return {base,issues:[issue],examples:[sentence(corrected)]};
  if(infinitive&&start<=i&&(!prefix.length||leftOK))return {base:leftOK?left:null,
   removed:leftOK?[id(ts[boundary])]:[],extra:row(part.map(id),id(head)),issues:[issue,...agreement],examples:[sentence(corrected)]};
 }
 // A final verb can move across one intact object or complement. Verify
 // both arguments in the new tree so subject/object swaps cannot qualify.
 if(subjectOK&&finite(part.at(-1))&&ts.length-gap>=2&&(start===0||leftOK)&&
    (word(v)==='to'||pos(v,'DETERMINER')||pos(v,'NOUN')||pos(v,'ADJECTIVE')||
     v.forms.some(f=>f.allowedRoleCandidates.includes('NP_OBJECT')))){
  const fixed=move(ts,ts.length-1,gap),base=parse(fixed);
  const clause=base?.clauses?.find(c=>c.verbCardId===id(part.at(-1)));
  const members=nodeId=>base?.nodes.find(n=>n.id===nodeId)?.cardIds??[];
  const argument=members(clause?.objectNodeId??clause?.subjectComplementNodeId);
  if(base?.status==='VALID'&&members(clause?.subjectNodeId).includes(id(nominal))&&
     (word(v)==='to'&&base.grammarHits.some(h=>h.tag==='PHRASE.PP'&&h.cardIds.includes(id(v)))||
      argument.length===ts.length-gap-1&&ts.slice(gap,-1).every(t=>argument.includes(id(t))))){
   return {base,issues:[mark('VERB_ORDER',part.at(-1),part.at(-1).surface+'를 '+nominal.surface+' 뒤로 옮겨 보세요.',
    {level:'LOCAL',gap})],examples:[sentence(fixed)]};
  }
 }
 // A recipient plus a well-formed purpose still lacks the transferred
 // object. Keep fragment credit only if both boundaries are proven.
 if(hasGrammar0910(trial.registry.gradingPolicy)&&raw.issues.some(i=>i.code==='RECIPIENT_THEME_REQUIRED')&&
    subjectOK&&finite(v)&&v.lex.lemma==='give'){
  const at=ts.findIndex((t,i)=>i>gap+1&&word(t)==='to');
  if(at>gap&&verb(ts[at+1])&&word(ts[at+1])===ts[at+1].lex.lemma&&
     parse(ts.slice(0,at))?.issues.some(i=>i.code==='RECIPIENT_THEME_REQUIRED')&&
     parse(ts.slice(at+1))?.status==='VALID'){
   return {extra:row(ts.map(id),id(v)),issues:[mark('UNFINISHED_CLAUSE',ts[at],
    '받는 사람 뒤에 무엇을 주는지 먼저 이어 보세요.',{level:'FRAGMENT',gap:at})]};
  }
 }
 const recipientOnly=raw.issues.some(i=>i.code==='RECIPIENT_THEME_REQUIRED')&&
    (ts.length===gap+2&&pos(ts.at(-1),'PRONOUN')&&ts.at(-1).forms.some(f=>f.grammaticalFeatures.case==='OBJECTIVE')||
     hasGrammar0910(trial.registry.gradingPolicy)&&v?.lex.lemma==='give'&&ts.at(-1).senses.some(s=>s.referent==='PERSON'));
 if((start===0||leftOK)&&subjectOK&&finite(v)&&
    (accepts(v,'frame.svo')||accepts(v,'frame.svoo'))&&
    (recipientOnly||ts.length===gap+1&&raw.issues.some(i=>i.code==='MISSING_REQUIRED_COMPLEMENT'))){
  return {base:leftOK?left:null,extra:row(part.map(id),id(v)),removed:leftOK?[id(ts[boundary])]:[],
   issues:[mark('UNFINISHED_CLAUSE',ts.at(-1),recipientOnly?'누구에게 무엇을 주는지 대상을 이어 보세요.':v.surface+' 뒤에 동작의 대상을 이어 보세요.',{level:'FRAGMENT'})]};
 }
 // A single isolated intrusion, never a replacement predicate or subject.
 if(ts.length>=3&&ts.length<=14&&ts.some(finite)&&!ts.some(joins)){
   const i=ts.length-1,t=ts[i];
   if(verb(t)||pos(t,'PRONOUN')||pos(t,'FUNCTION')||pos(t,'PREPOSITION'))return;
   const kept=omit(ts,i),base=parse(kept);
   if(base?.status!=='VALID'||!base.resolvedTokenRoles.some(r=>r.role==='SUBJECT'))return;
   return {base,issues:[mark('EXTRA_WORD',t,t.surface+'의 연결을 확인하거나 이 카드를 빼 보세요.')],
    removed:[id(t)],ceiling:kept.map(id),examples:[sentence(kept)]};
 }
}

// A successful edit proves the correction, not the student's original
// relative. Compare its physical span (including the antecedent) with the
// submitted order. Leave independent clauses and tense evidence untouched.
function protectRelativeEvidence(a,tokens,proposal){
 const indices=new Map(tokens.map((t,i)=>[id(t),i]));
 for(const row of a.relativeClauses??[]){
  if(row.validity!=='VALID')continue;
  const positions=[row.antecedentHeadCardId,...row.cardIds].map(cid=>indices.get(cid));
  const begin=positions[0],end=positions.at(-1);
  const brokenOrder=positions.some((p,i)=>p===undefined||i>0&&p<=positions[i-1]);
  const depends=issue=>{
   const touches=issue.cardIds.some(cid=>row.cardIds.includes(cid));
   const gap=Number.isInteger(issue.gap)&&issue.gap>begin&&issue.gap<=end;
   const removed=issue.cardIds.some(cid=>proposal.removed?.includes(cid)&&
    (indices.get(cid)>begin&&indices.get(cid)<=end||
     row.relativeRole==='OBJECT'&&indices.get(cid)===end+1&&
      ['DUPLICATE_OBJECT','EXTRA_WORD'].includes(issue.code)));
   return touches||gap||removed;
  };
  const causes=a.issues.filter(issue=>proposal.issues.some(e=>e.code===issue.code&&
   e.position===issue.position)&&(brokenOrder||depends(issue)));
  if(!causes.length)continue;
  row.validity='RECOVERED';
  row.bonusEligible=false;
  row.ownIssueIds.push(...causes.map(issue=>issue.id));
  for(const hit of a.grammarHits)if(hit.relativeClauseId===row.id){
   hit.validity='RECOVERED';
   hit.bonusEligible=false;
  }
 }
}

// A deletion proof can establish clause boundaries, but a structure
// crossing the removed marker is not an unassisted goal or rune witness.
function markInterrupted(a,issue,tokens,includePhrase=false){
 const adjacent=tokens.slice(issue.position-1,issue.position+2).filter(t=>t.position!==issue.position).map(id);
 const spans=row=>adjacent.every(cid=>row.cardIds.includes(cid));
 for(const row of [...(a.relativeClauses??[]),...(a.nominalStructures??[])])if(spans(row)){
  row.validity='RECOVERED';row.bonusEligible=false;row.ownIssueIds.push(issue.id);
 }
 for(const row of a.nonfinitePhrases??[])if(spans(row))row.issueIds.push(issue.id);
 for(const h of a.grammarHits)if((h.tag.startsWith('CLAUSE.')||h.tag==='LINK.CLAUSE'||includePhrase&&h.tag==='LINK.PHRASE')&&spans(h)){
  h.validity='RECOVERED';h.bonusEligible=false;
 }
}

// A repair proves a single valency error only when the corrected form is
// actually attached to the expected governor. Never forward the proof's
// grammar hits, synthetic tokens, boss evidence or rune contributions.
function placeRepair(ts,raw,trial){
 if(raw.status==='VALID')return;
 for(let i=2;i<ts.length;i++){
  const t=ts[i],roles=t.sense.contextualBareRoles;
  if(!roles?.some(r=>r.role==='PLACE_ADVERB'))continue;
  const direction=word(ts[i-1])==='to',at=direction?i-1:i;
  if(!direction&&!roles.some(r=>r.role==='PP_OBJECT'&&r.prepositions.includes('at')))continue;
  const base=trial.parse(omit(ts,at));
  if(base?.status!=='VALID')continue;
  const fixed=direction?omit(ts,at):trial.insert(i,'at');
  const proof=fixed&&trial.parse(fixed);
  if(proof?.status!=='VALID')continue;
  const issue=direction?mark('UNNECESSARY_DIRECTION_TO',ts[at],t.surface+' 자체가 방향을 나타내요. 앞의 to를 빼 보세요.'):
   mark('MISSING_PLACE_PREPOSITION',t,'장소를 나타낼 때 '+t.surface+' 앞에 at을 넣어 보세요.',{gap:i,expected:'at'});
  return {base,issues:[issue],removed:[id(ts[at])],examples:[trial.example(fixed)]};
 }
}
function complementRepair(ts,raw,trial){
 const omitted=raw.relativeClauses?.some(r=>r.markerOmitted);
 const ambiguousPP=raw.nonfinitePhrases?.some(p=>p.function==='NOUN_MODIFIER');
 if(raw.status==='VALID'&&!omitted&&!ambiguousPP)return;
 const proofFor=(fixed,i,code,message,verify,extra={})=>{
  const proof=fixed&&trial.parse(fixed);
  if(proof?.status!=='VALID'||!verify(proof))return;
  const issue=mark(code,ts[i],message,{level:'LOCAL',...extra});
  // A complete, independent coordinate can still earn its original credit.
  const split=ts.findLastIndex((t,k)=>k<i&&['and','but','or'].includes(word(t)));
  const left=split>0&&trial.parse(ts.slice(0,split));
  const base=left?.status==='VALID'&&proof.clauses.some(c=>c.role==='COORDINATE'&&
    c.finiteVerbCardIds?.some(cid=>ts.slice(split+1,i+1).some(t=>id(t)===cid)))?left:null;
  return {base,creditPartition:proof,issues:[issue],examples:[trial.example(fixed)]};
 };
 for(let i=1;i<ts.length;i++){
  const v=ts[i],prev=ts[i-1],to=word(prev)==='to';
  // A non-action WHAT subject does not license a bare complement.
  // Prefer a verified infinitive over a speculative progressive repair.
  if(trial.registry.syntax0921&&prev.lex.lemma==='be'&&verb(v)&&word(v)===v.lex.lemma&&
     raw.issues.some(e=>e.code==='AUXILIARY_FORM_REQUIRED'&&e.cardIds.includes(id(v)))&&
     raw.nominalStructures?.some(n=>n.kind==='NOMINAL_WHAT'&&n.externalRole==='SUBJECT')){
   const p=proofFor(trial.insert(i,'to'),i,'MISSING_INFINITIVE_TO',
    '동작을 말하려면 '+v.surface+' 앞에 to를 넣어 보세요.',
    a=>a.clauses.some(c=>c.verbCardId===id(prev)&&a.nominalStructures.some(n=>
     n.nodeId===c.subjectNodeId&&n.kind==='NOMINAL_WHAT'&&n.gapRole==='OBJECT'))&&
     a.nonfinitePhrases.some(n=>n.function==='SUBJECT_COMPLEMENT'&&n.cardIds[0]===null&&n.cardIds[1]===id(v)),
    {gap:i,anchorId:id(prev),expected:'to'});
   if(p)return p;
  }
  if(!complete(raw)){
   // A modal or an infinitive marker may lose its copula. A clean
   // reparse must assign that very marker and BE to the same predicate.
   const modal=['will','can'].includes(prev.lex.lemma);
   if((modal||to)&&!verb(v)&&(pos(v,'DETERMINER')||v.sense.adverbPolicy?.degree||
      v.forms.some(f=>f.allowedRoleCandidates.includes('ADJECTIVE')))){
    const p=proofFor(trial.insert(i,'be'),i,'MISSING_COPULA',
     '상태나 신분을 말하려면 '+prev.surface+' 다음에 be를 넣어 보세요.',
     a=>a.clauses.some(c=>c.verbCardId===null&&['frame.svc.adj','frame.svc.np'].includes(c.internalFrameId))&&
      (modal?a.verbPhrases.some(vp=>vp.cardIds.includes(id(prev))&&vp.cardIds.includes(null)):
       a.nonfinitePhrases.some(n=>n.cardIds[0]===id(prev)&&n.cardIds[1]===null&&
        ['OBJECT','OBJECT_COMPLEMENT'].includes(n.function))),
     {gap:i,anchorId:id(prev),expected:'be'});
    if(p)return p;
   }
   // In an action reading, test the adverb in the exact modifier slot.
   // WELL is a different card. Never give its modifier credit to GOOD.
   if(v.lex.id==='lex.good.adjective'&&word(v)===v.lex.lemma){
    const alternative=trial.form('well',i);
    if(alternative){
     const fixed=ts.slice();fixed[i]=alternative;
     const p=proofFor(fixed,i,'MANNER_ADVERB_REQUIRED',
      '동작을 잘한다는 뜻에는 형용사 good 대신 부사 well을 써요.',
      a=>a.resolvedTokenRoles.some(r=>r.cardInstanceId===null&&r.role==='ADVERB')&&
       a.clauses.some(c=>['frame.sv','frame.svo'].includes(c.frameId)),{expected:'well',level:'MINOR'});
     if(p)return p;
    }
   }
   // The same card can supply a bare action noun or a verb. Only
   // suggest TO if the current governor actually licenses this object.
   if(accepts(prev,'frame.svo.to')&&verb(v)&&word(v)===v.lex.lemma&&v.forms.some(f=>f.allowedRoleCandidates.includes('NOUN_HEAD'))){
    const p=proofFor(trial.insert(i,'to'),i,'MISSING_INFINITIVE_TO',
     '동작을 말하려면 '+v.surface+' 앞에 to를 넣어 보세요.',
     a=>a.clauses.some(c=>c.verbCardId===id(prev)&&c.internalFrameId==='frame.svo.to')&&
      a.nonfinitePhrases.some(n=>n.function==='OBJECT'&&n.cardIds[0]===null&&n.cardIds[1]===id(v)),
     {gap:i,anchorId:id(prev),expected:'to'});
    if(p)return p;
   }
  }
  if(!verb(v)||word(v)!==v.lex.lemma)continue;
  const head=ts[i-(to?2:1)];
  if(!head)continue;
  // A participant may intervene before the activity. A single edit is
  // evidence only if the reparse binds it to this exact gerund object.
  if(trial.registry.syntax0916&&!complete(raw)){
   const at=to?i-1:i;
   const hosts=ts.slice(0,at-1).filter(t=>t.senses.some(s=>s.frameBindings.some(b=>b.gerundActor))&&
    !accepts(t,'frame.svoc.to')&&!accepts(t,'frame.svoc.bare'));
   if(hosts.length){
    const ing=v.lex.formIds.map(k=>trial.registry.formById[k]).find(f=>f.runtimeReady&&f.grammaticalFeatures.tense==='PRESENT_PARTICIPLE');
    const changed=ing&&trial.form(word(ing),i,v);
    if(changed){
     const fixed=[...ts.slice(0,at),changed,...ts.slice(i+1)];
     for(const host of hosts){
      const repair=proofFor(fixed,at,'GERUND_REQUIRED',
       host.surface+' 뒤에서 누가 하는 활동인지 나타낼 때 '+ts.slice(at,i+1).map(t=>t.surface).join(' ')+' 대신 '+changed.surface+' 형태를 써요.',
       a=>a.nonfinitePhrases.some(n=>n.headCardId===id(v)&&n.interpretation==='GERUND'&&n.function==='OBJECT'&&
        n.controllerNodeId&&a.clauses.some(c=>c.verbCardId===id(host)&&c.internalFrameId==='frame.svo.gerund'&&c.objectNodeId===n.parentNodeId)),
       {anchorId:id(host),cardIds:ts.slice(at,i+1).map(id),expected:changed.surface});
      if(repair)return repair;
     }
    }
   }
  }
  const gerund=accepts(head,'frame.svo.gerund')&&!accepts(head,'frame.svo.to')&&!accepts(head,'frame.svo.bare');
  const prep=!to&&pos(head,'PREPOSITION');
  // Keep a real count-noun reading. A hypothetical -ing alternative must
  // not displace a parser diagnosis of just a missing determiner.
  if(prep&&hasGrammar0915(trial.registry.gradingPolicy)&&complete(raw)&&
     v.forms.some(f=>f.allowedRoleCandidates.includes('NOUN_HEAD'))&&
     raw.issues.some(e=>e.code==='DETERMINER_REQUIRED'&&e.cardIds.includes(id(v))))continue;
  if((gerund||prep)&&(raw.status!=='VALID'||gerund&&omitted||prep&&ambiguousPP)){
   const ing=v.lex.formIds.map(k=>trial.registry.formById[k]).find(f=>f.runtimeReady&&f.grammaticalFeatures.tense==='PRESENT_PARTICIPLE');
   const changed=ing&&trial.form(word(ing),i,v);
   if(changed){
    const at=to?i-1:i,fixed=[...ts.slice(0,at),changed,...ts.slice(i+1)];
    const p=proofFor(fixed,at,'GERUND_REQUIRED',head.surface+' 뒤에는 동명사를 써요. '+ts.slice(at,i+1).map(t=>t.surface).join(' ')+' → '+changed.surface+' 형태로 바꿔 보세요.',
     a=>a.nonfinitePhrases.some(n=>n.interpretation==='GERUND'&&n.cardIds[0]===id(v)&&
       (prep?n.function==='PREPOSITION_OBJECT':n.function==='OBJECT'&&a.clauses.some(c=>
         c.verbCardId===id(head)&&c.internalFrameId==='frame.svo.gerund'&&
         (raw.status!=='VALID'||c.role==='CONTENT_OBJECT')))),
     {anchorId:id(head),cardIds:ts.slice(at,i+1).map(id),expected:changed.surface});
    if(p)return p;
   }
  }
  if(raw.status==='VALID')continue;
  // A diagnosed causative already has a one-card MINOR repair in intrusion().
  if(to&&!raw.issues.some(e=>e.code==='CAUSATIVE_BASE_REQUIRED')&&ts.slice(0,i-1).some(t=>accepts(t,'frame.svoc.bare')&&!accepts(t,'frame.svoc.to'))){
   const p=proofFor(omit(ts,i-1),i-1,'BARE_COMPLEMENT_REQUIRED','목적어 뒤에서 to를 빼고 '+v.surface+' 원형을 써요.',
    a=>a.nonfinitePhrases.some(n=>n.function==='OBJECT_COMPLEMENT'&&n.formKind==='BARE'&&n.cardIds[0]===id(v)&&
      a.clauses.some(c=>c.internalFrameId==='frame.svoc.bare'&&c.objectNodeId&&
       a.nodes.find(node=>node.id===c.objectNodeId)?.cardIds.at(-1)===id(head))),{anchorId:id(head)});
   if(p)return p;
  }
  if(!to&&accepts(prev,'frame.svoc.bare')){
   const p=proofFor(trial.insert(i,'to'),i,'PASSIVE_TO_REQUIRED','수동태에서는 '+v.surface+' 앞에 to를 넣어요.',
    a=>a.clauses.some(c=>c.verbCardId===id(prev)&&c.sourceFrameId==='frame.svoc.bare'&&c.internalFrameId==='frame.svc.to')&&
     a.nonfinitePhrases.some(n=>n.function==='SUBJECT_COMPLEMENT'&&n.cardIds[0]===null&&n.cardIds[1]===id(v)),
    {anchorId:id(prev),gap:i,expected:'to'});
   if(p)return p;
  }
 }
}

export function gradeSubmission(base,tokens,registry,punctuation,harborTarget=false){
 if(!complete(base)&&base.status!=='INVALID_CORE'&&!['cap.svoc','cap.svoo'].includes(base.diagnostics?.capabilityId))return base;
 const trial=trials(tokens,registry,punctuation,harborTarget&&hasGrammar0915(registry.gradingPolicy));
 const current=hasGrammar098(registry.gradingPolicy);
 const a={...base};
 const missingLink=registry.syntax0918&&base.issues.find(e=>e.code==='CLAUSE_CONNECTOR_REQUIRED'&&Number.isInteger(e.gap));
 const proposal=missingLink?null:(hasGrammar0915(registry.gradingPolicy)&&base.status==='INVALID_CORE'&&finiteFormRepair(tokens,trial))||
    (hasGrammar0910(registry.gradingPolicy)&&(placeRepair(tokens,base,trial)||complementRepair(tokens,base,trial)))||
    (complete(base)&&repeatedAdjuncts(tokens,base,trial))||
    (current&&['INVALID_CORE','VALID_WITH_ISSUES'].includes(base.status)&&commandForm(tokens,trial,punctuation))||
    (base.status!=='VALID'&&intrusion(tokens,base,trial))||
    (base.status!=='VALID'&&objectInfinitiveGap(tokens,base,trial))||
    (complete(base)?null:recover(tokens,base,trial));
 let extra,examples=[],ceiling;
 const excluded=new Set();
 if(proposal){
  const {base:structure,issues,removed=[]}=proposal;
  if(structure)Object.assign(a,structure);
  else Object.assign(a,{mainFrameId:null,mainClauseId:null,rootNodeId:null,nodes:[],clauses:[],grammarHits:[],resolvedTokenRoles:[],verbPhrases:[],coverage:{unlicensedCardIds:[]}});
  if(!structure&&hasGrammar0910(registry.gradingPolicy)){
   // The rejected reading may have parsed an apparent relative clause.
   // Never expose that analysis to boss, codex or scoring consumers.
   for(const key of ['nominalStructures','relativeClauses','questionClauses','embeddedQuestions',
    'formUses','structures','nonfinitePhrases','evidenceMarks','corridorStructures','ambiguities'])
    if(Array.isArray(a[key]))a[key]=[];
  }
  a.issues=[...(structure?.issues??[]),...issues];
  a.status='VALID_WITH_ISSUES';
  extra=proposal.extra;examples=proposal.examples??[];ceiling=proposal.ceiling;
  for(const cid of removed)excluded.add(cid);
 }else if(a.status==='UNSUPPORTED')return a;
 else if(a.status==='INVALID_CORE'&&trial.limited()){
  return {...base,status:'UNSUPPORTED',messageKo:'분석 한도에 도달했어요. 문장을 짧게 나누어 보세요.',
   diagnostics:{limit:'RECOVERY',recoveryTrials:trial.attempts()}};
 }
 const zero=a.status==='INVALID_CORE';
 if(current&&zero)incompleteFeedback(a,tokens,punctuation);
 for(const cid of a.coverage.unlicensedCardIds)excluded.add(cid);
 if(zero)for(const t of tokens)excluded.add(id(t));
 if(!zero)nounFeedback(a,tokens,trial);
 // Do not export any nodes, tags or synthetic tokens from a repair proof.
 const projection=proposal?.creditPartition;
 const attribution=projection?{...projection,issues:a.issues}:a;
 const clauses=attribute(attribution,tokens,extra,excluded);
 a.issues=attribution.issues;
 // Keep the gerund analysis and the one agreement deduction. A subject
 // that fails to agree with its own predicate has not earned the bonus
 // for that use. Do not suppress valid objects or other clauses.
 if(hasGrammar0915(registry.gradingPolicy))for(const issue of a.issues){
  if(issue.code!=='SUBJECT_VERB_AGREEMENT'||!issue.subjectId)continue;
  for(const hit of a.grammarHits)if(hit.tag==='CLAUSE.GERUND'&&hit.function==='SUBJECT'&&
     hit.cardIds.includes(issue.subjectId)){
   hit.validity='RECOVERED';
   hit.bonusEligible=false;
  }
 }
 if(hasPropositions(registry.gradingPolicy)&&proposal?.interruption!=null)
  markInterrupted(a,a.issues.find(i=>i.position===proposal.interruption),tokens,hasGrammar0911(registry.gradingPolicy));
 if(registry.syntax0918&&proposal?.base)protectRelativeEvidence(a,tokens,proposal);
 if(missingLink){
  const fixed=trial.insert(missingLink.gap,missingLink.expected);
  if(fixed&&trial.parse(fixed)?.status==='VALID')examples=[trial.example(fixed)];
 }else if(!zero&&a.issues.length&&!examples.length)examples=corrections(a,tokens,trial);
 // A noun/verb homograph after HAVE can support either a missing article
 // or a missing participle. Keep the original choices and show both readings.
 if(a.issues.length===1&&a.issues[0].code==='AUXILIARY_FORM_REQUIRED'){
  const issue=a.issues[0],i=issue.position,t=tokens[i];
  if(tokens[i-1]?.lex.lemma==='have'&&t?.forms.some(f=>registry.lexemeById[f.lexemeId].pos==='NOUN')){
   for(const article of ['a','an']){
    const alt=trial.insert(i,article);
    if(alt&&trial.parse(alt)?.status==='VALID'){
     examples=[sentence(alt),...examples].slice(0,2);
     issue.messageKo='가지고 있다는 뜻이면 '+t.surface+' 앞에 '+article+'를 넣어요. 경험을 말하려면 과거분사를 써요.';
     issue.alternative=true;break;
    }
   }
  }
 }
 if(zero&&!current){
  const demo=[trial.form('i',0),trial.form('run',1)];
  if(demo.every(Boolean)&&trial.parse(demo)?.status==='VALID')examples=[sentence(demo)];
 }
 const grade=zero?'ZERO':rateOrder[Math.max(0,...clauses.map(c=>rateOrder.indexOf(c.grade)))];
 const parallel=current&&!zero&&a.issues.length?parallelFeedback(a,tokens,clauses):null;
 const activity=registry.syntax0916&&grade==='FULL'?activityFeedback(a,tokens):null;
 const participle=registry.syntax0917&&grade==='FULL'?participleFeedback(a,tokens):null;
 const praiseKo=proposal?.praiseKo??activity??participle??parallel??(zero?(current?'':'누가 무엇을 하는지부터 만들어 볼까요?'):
  grade==='FULL'?'문장 구조가 완성됐어요.':
  clauses.length>1&&clauses[0].grade==='FULL'&&grade==='FRAGMENT'?
   sentence(tokens.filter(t=>!excluded.has(id(t)))).slice(0,-1)+'까지 인정했어요.':
  clauses.length>1&&clauses[0].grade==='FULL'?'첫 번째 절은 잘 만들었어요.':
  grade==='FRAGMENT'?'주어와 동사를 찾았어요.':
  a.issues[0]?.code==='MISPLACED_ADVERB'?'주어와 동사가 잘 맞아요.':'문장의 뜻을 파악할 수 있어요.');
 if(!missingLink&&clauses.length===2&&clauses[0].grade==='FULL'&&clauses[1].role==='COORDINATE'&&clauses[1].grade!=='FRAGMENT'){
  for(const issue of a.issues)if(issue.clauseId===clauses[1].id)issue.messageKo='두 번째 절에서 '+issue.messageKo;
 }
 // A generic rejection covers the entire input. Unless incompleteFeedback
 // found a specific cause, don't blame the final card or underline every word.
 if(zero&&hasGrammar0915(registry.gradingPolicy)&&tokens.length>1){
  for(const issue of a.issues)if(issue.cardIds.length===tokens.length&&
    ['MISSING_FINITE_VERB','MISSING_REQUIRED_COMPLEMENT','MISSING_SUBJECT','CORE_WORD_ORDER'].includes(issue.code)){
   issue.cardIds=[];
   delete issue.position;
   delete issue.displayPosition;
  }
 }
 a.excludedCardIds=[...excluded];
 a.coverage={consumedCardIds:tokens.map(id),issueAffectedCardIds:[...new Set(a.issues.flatMap(i=>i.cardIds))],unlicensedCardIds:a.excludedCardIds};
 a.credit={policy:registry.gradingPolicy,grade,clauses,examples,praiseKo,excludedCardIds:a.excludedCardIds,
  ...(ceiling?{ceilingCardIds:ceiling}:{})};
 a.diagnostics={...a.diagnostics,recoveryTrials:trial.attempts()};
 if(proposal||parallel)a.messageKo=a.issues[0].messageKo;
 if(zero)a.messageKo=a.issues[0]?.messageKo??praiseKo;
 return a;
}
