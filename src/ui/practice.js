import {el,modal,button as dialogButton} from './dom.js';
import {tapButton as button} from './inputGuard.js';
import {wordCard,bindCardDrag,POS_LABELS} from './cards.js';
import {formLabel,visibleForms} from './formView.js';
import {audio} from '../services/audio.js';
import {gradingRegistry as registry,formsForCard,createSentenceSnapshot,submissionRegistry} from '../data/language/index.js';
import {formatSentence} from '../punctuation.js';
import {studentStatus} from '../engine/learningRecords.js';
import {practiceContext} from '../engine/practice.js';
import {practiceOrigin,createPractice} from '../engine/practiceSession.js';
import {verdict,reviewReasons,reviewVerdict} from '../engine/verdict.js';
import {recordGrammarLabel} from '../data/grammarGuideData.js';
import {versionLabel} from '../appVersion.js';
import './practice.css';

// Order errors involve two constituents. The first affected position is
// usually the theme, not the person the message asks the student to move.
export function orderLocation(issue,tokens){
 if(issue?.code!=='DATIVE_ORDER')return null;
 const indices=tokens.flatMap((t,i)=>issue.cardIds?.includes(t.cardInstanceId)?[i]:[]);
 if(indices.length<2)return '두 목적어의 순서';
 const range=(first,last)=>first===last?(first+1)+'번째':(first+1)+'~'+(last+1)+'번째';
 const group=range(indices[0],indices.at(-1))+' 카드';
 const {recipient,recipientEnd}=issue;
 return recipient>indices[0]&&indices.includes(recipient)&&recipientEnd===indices.at(-1)+1
  ?group+' 중 '+range(recipient,recipientEnd-1)+'를 먼저':group;
}

let serial=0;
const text=(value,tag='p')=>el(tag,{text:value});
const row=(...parts)=>el('div',{class:'practice-row'},parts);
const unavailable='이전 기록의 카드와 형태를 복원할 수 없어 원문만 볼 수 있어요.';

// Keep the real record, its open details and scroll containers mounted.
// modal() on its own would dismiss the entire history view.
function panel(trigger,title,build){
 const parent=trigger.closest('dialog[open]');
 if(!trigger.isConnected||trigger.closest('.practice-paused')||(!parent&&document.querySelector('dialog[open]')))return;
 const owner=parent??modal(title,[]).dialog;
 const from=trigger.closest('.practice-sheet');
 const original=from?[from]:[...owner.children];
 const scroll=[...owner.querySelectorAll('*')].filter(n=>n.scrollTop).map(n=>[n,n.scrollTop]);
 const id=++serial;
 const sheet=el('section',{class:'practice-sheet',role:'region','aria-label':title});
 const controller=new AbortController(),{signal}=controller;
 const current=()=>owner.open&&sheet.isConnected&&!signal.aborted;
 let cleanup,tracked=false;
 const exit=({popped=false}={})=>{
  if(signal.aborted)return;
  controller.abort();
  cleanup?.();
  sheet.remove();
  if(!from)owner.classList.remove('practice-open');
  original.forEach(n=>n.classList.remove('practice-paused'));
  if(!parent)owner.close();
  if(owner.open&&trigger.isConnected&&!trigger.closest('.practice-paused')){
   scroll.forEach(([n,y])=>{n.scrollTop=y;});
   trigger.focus({preventScroll:true});
  }
  if(!popped&&tracked&&history.state?.atlasPractice===id)history.back();
 };
 const close=()=>exit();
 // Dismiss on native click. Closing on touch pointerup lets the synthesized
 // mousedown steal focus from the trigger in the newly uncovered record.
 const back=from?'연습으로':parent?.querySelector('.reward-choices')?'보상으로':
  parent?'기록으로':'돌아가기';
 const done=dialogButton(back,close,'secondary');
 sheet.append(el('header',{},text(title,'h2'),done));
 document.dispatchEvent(new Event('atlas:cancel-drag'));
 original.forEach(n=>n.classList.add('practice-paused'));
 owner.classList.add('practice-open');
 owner.append(sheet);
 const top=()=>current()&&!sheet.classList.contains('practice-paused');
 owner.addEventListener('close',close,{once:true,signal});
 owner.addEventListener('cancel',e=>{if(top()){e.preventDefault();close();}},{signal});
 window.addEventListener('keydown',e=>{
  if(top()&&e.key==='Escape'){
   e.preventDefault();e.stopImmediatePropagation();close();
  }
 },{capture:true,signal});
 try{
  history.pushState({...history.state,atlasPractice:id},'');
  tracked=true;
  window.addEventListener('popstate',()=>{if(top()&&history.state?.atlasPractice!==id)exit({popped:true});},{signal});
 }catch{ /* Native dialog dismissal remains available in restricted webviews. */ }
 cleanup=build({sheet,owner,current:top,close});
 done.focus({preventScroll:true});
}

function clipboardControls(current,label){
 const preview=el('textarea',{readOnly:true,dataset:{allowCopy:'true'},'aria-label':'판정 정보'});
 const status=el('p',{role:'status',text:label});
 const confirm=dialogButton('복사',async()=>{
  if(!current()||confirm.disabled||!preview.value)return;
  const value=preview.value;
  confirm.disabled=true;
  try{
   await navigator.clipboard.writeText(value);
   if(current()&&preview.value===value)status.textContent='복사했어요.';
  }catch{
   if(current()&&preview.value===value){
    status.textContent='선택한 내용을 직접 복사해 주세요.';
    preview.focus();preview.select();preview.scrollTop=0;preview.scrollIntoView({block:'nearest'});
   }
  }finally{if(current())confirm.disabled=!preview.value;}
 },'primary');
 return {preview,status,confirm};
}

function copyButton(record,result){
 return button('판정 정보 복사',e=>{
  const body=verdict(record,result);
  if(!body)return;
  panel(e.currentTarget,'판정 정보 미리보기',({sheet,current})=>{
   const {preview,status,confirm}=clipboardControls(current,result?'현재 연습 판정':'당시 판정');
   preview.value=JSON.stringify(body,null,2);
   sheet.classList.add('practice-copy');
   sheet.append(preview,row(status,confirm));
  });
 },'quiet verdict-button');
}

function sourceLine(record,practice,body){
 const source=practice?'연습 결과':'원래 공격';
 const outcome=practice?studentStatus({...practice.analysis,complete:practice.analysis.status==='VALID'}):studentStatus(record);
 return el('p',{class:'review-source'},text(source+' · '+outcome,'strong'),
  el('span',{lang:'en',text:body.sentence}));
}

function reviewButton(record,result){
 // Wait for this gesture's click before uncovering the native reason picker.
 return dialogButton('판정 확인 요청',e=>{
  const body=verdict(record,result);
  if(!body)return;
  panel(e.currentTarget,'판정 확인 요청',({sheet,current,close})=>{
   sheet.classList.add('practice-copy','review-sheet');
   const {preview,status,confirm}=clipboardControls(current,'이유를 골라 주세요.');
   confirm.disabled=true;
   preview.hidden=true;
   const reason=el('select',{'aria-label':'확인할 이유'},
    el('option',{value:'',text:'이유를 골라 주세요',disabled:true,selected:true}),
    Object.entries(reviewReasons).map(([value,label])=>el('option',{value,text:label})));
   reason.addEventListener('change',()=>{
    const request=reviewVerdict(record,result,reason.value);
    preview.value=request?JSON.stringify(request,null,2):'';
    preview.hidden=confirm.disabled=!request;
    status.textContent=request?(result?'연습 결과를 복사해요.':'원래 공격을 복사해요.'):'이유를 골라 주세요.';
   });
   const labels=[...new Set(body.grammarHits.map(tag=>recordGrammarLabel(tag,result?.analysis??record)).filter(Boolean))];
   const summary=el('div',{class:'review-content'},
    sourceLine(record,result,body),
    el('p',{class:'review-grammar',text:[body.appVersion&&versionLabel(body.appVersion),...labels].filter(Boolean).join(' · ')}),
    el('label',{},text('확인할 이유','strong'),reason),
    text('복사한 내용을 선생님께 직접 보여 주세요. 자동으로 전송되지 않아요.'),
    text('선택한 어형','strong'),
    el('ol',{},body.tokens.map(t=>{
     const form=registry.formById[t.selectionId];
     const label=formLabel(form);
     const pos=registry.lexemeById[form.lexemeId]?.pos;
     return el('li',{},el('b',{lang:'en',text:t.surface}),
      text(label&&label!==t.surface?label:(POS_LABELS[pos]||'기본형'),'small'));
    })),
    preview);
   sheet.append(summary,row(status,dialogButton('취소',close,'secondary'),confirm));
  });
 },'secondary review-button');
}

export function practiceActions(record){
 if(!practiceOrigin(record))return text(unavailable,'small');
 return el('div',{class:'practice-actions'},
  button('고쳐보기',e=>{
   const session=createPractice(record);
   if(session)panel(e.currentTarget,'내 문장 다시 고쳐보기',view=>editor(view,record,session));
  },'secondary'),copyButton(record),reviewButton(record));
}

// An unposted attempt has no history slot. Its entry point lives exactly
// as long as the existing notice. No saved practice draft or new stats.
export function reviewUnsubmitted(state,analysis,shell){
 const toast=document.querySelector('#toast.visible');
 if(!toast)return;
 const language=submissionRegistry(state);
 const sentenceSnapshot=createSentenceSnapshot(state.combat.sentenceSlots,state.cardInstances,{
  registry:language,harborTarget:state.progress.stageId==='stage.02',languageVersion:language.languagePolicyVersion??language.version,punctuation:state.combat.punctuation
 });
 const record={sentenceSnapshot,status:analysis.status,issues:analysis.issues,practiceContext:practiceContext(state)};
 const review=button('지난 문장 살펴보기',()=>{
  if(shell.isConnected&&toast.classList.contains('visible'))
   modal('지난 문장 살펴보기',[text(formatSentence(sentenceSnapshot)),text('아직 이 문장 구조는 판정하기 어려워요.'),practiceActions(record)],{size:'grammar'});
 },'secondary');
 const observer=new MutationObserver(()=>{
  if(!toast.contains(review)||!toast.classList.contains('visible')||!shell.isConnected){observer.disconnect();review.remove();}
 });
 toast.append(review);
 observer.observe(toast,{attributes:true,childList:true});
}

function model(slot){
 const id=slot.cardInstanceId,formId=slot.selection.formId;
 const definition=registry.cardById[slot.cardDefId];
 const lexeme=registry.lexemeById[definition.lexemeId];
 const secondaryLexemes=(definition.secondaryLexemeIds??[]).map(x=>registry.lexemeById[x]);
 return {id,definition,formId,lexeme,secondaryLexemes,pos:lexeme.pos,rarity:definition.rarity,
  surface:registry.formById[formId].surface,forms:formsForCard(definition.id,{registry})};
}

// Match the original physical copy even after a reorder. The selected form
// and the interpreted role are separate, and nothing here grades an edit.
function compareForms(record,slots,result){
 const rows=[];
 const label=(id,role)=>{
  const form=registry.formById[id];
  if(form.grammaticalFeatures.tense==='PAST')return '과거형';
  if(id==='form.like.auto')return role?.selectedPos?'자동 ('+POS_LABELS[role.selectedPos]+')':'자동';
  return formLabel(form);
 };
 for(const {cardInstanceId:id,selection,originIndex} of slots){
  const original=record.sentenceSnapshot.orderedTokens[originIndex];
  if(!original)continue;
  const prior=original.selectionId,next=selection.formId;
  const homograph=original.fixedTense&&(
   prior!==next&&registry.formById[prior].surface===registry.formById[next].surface||
   record.issues?.some(i=>i.cardIds?.includes(original.cardInstanceId)&&i.requiredTense==='PAST_PARTICIPLE')
  );
  if(!homograph&&prior!=='form.like.auto'&&next!=='form.like.auto')continue;
  const previous=record.lexicalUses?.find(r=>r.cardInstanceId===original.cardInstanceId);
  const active=result?.analysis.resolvedTokenRoles?.find(r=>r.cardInstanceId===id);
  rows.push(text(original.surface+' · 원래 '+label(prior,previous)+' / 연습 '+label(next,active),'small'));
 }
 return rows.length?row(...rows):null;
}

function editor({sheet,owner,current},record,session){
 const note=el('div',{class:'practice-note'},text('연습이에요. 턴과 점수는 그대로예요.','span'),text('당시 판정 · '+studentStatus(record),'span'));
 const board=el('div',{class:'practice-board',dataset:{cardZone:'sentence'}});
 const feedback=el('div',{class:'practice-feedback',role:'status'});
 const tools=el('div',{class:'practice-tools'});
 const check=button('문장 확인',()=>{
  if(!current()||!session.state.slots.length)return;
  const fresh=!session.result;
  revising=false;
  const {analysis}=session.check();
  display(fresh);
  if(fresh&&analysis.status==='VALID'&&session.edited)audio.play('operation',{intensity:.6});
 },'primary');
 const undo=button('되돌리기',()=>edit(session.undo()));
 const reset=button('처음으로',()=>edit(session.reset(),null));
 const controls=row(undo,reset,check);
 sheet.append(note,board,tools,feedback,controls);
 let selected=null,mode='',revising=false;
 const locate=id=>session.state.slots.findIndex(s=>s.cardInstanceId===id);
 const focus=id=>board.querySelector('[data-card-id="'+id+'"] .card-body')?.focus({preventScroll:true});
 function edit(changed,id=selected){
  mode='';selected=id;
  if(changed){revising=false;display();}else showTools();
  focus(selected);
 }
 function choose(id){
  const i=locate(id);
  if(mode==='comma')return edit(session.setComma(i),null);
  if(selected&&selected!==id&&mode!=='form')return edit(session.move(selected,i-(locate(selected)<i?1:0)),null);
  mode='';selected=selected===id?null:id;showTools();focus(id);
 }
 function showTools(){
  const {slots,anchor,bank}=session.state;
  const index=locate(selected);
  if(index===-1)selected=null;
  board.querySelectorAll('.word-card').forEach(n=>{
   const picked=n.dataset.cardId===selected;
   n.classList.toggle('practice-selected',picked);
   n.querySelector('.card-body').setAttribute('aria-pressed',String(picked));
  });
  const cancel=button('취소',()=>edit(false,null),'quiet');
  const options=row();
  if(mode==='form'&&selected){
   const m=model(slots[index]);
   for(const f of visibleForms(m.pos,m.forms)){
    const change=button('',()=>edit(session.setForm(selected,f.id),null),f.aliasFormIds.includes(m.formId)?'primary':'secondary',{dataset:{formId:f.id}});
    change.append(text(f.surface,'strong'),text(formLabel(f)||'기본형','small'));options.append(change);
   }
   options.append(cancel);
  }else if(mode==='comma'){
   options.append(text('쉼표 바로 뒤에 올 카드를 선택하세요.','span'),button('맨 뒤',()=>edit(session.setComma(slots.length),null)),cancel);
  }else if(selected){
   const move=i=>edit(session.move(selected,i));
   options.append(text('뒤에 올 카드나 화살표를 누르세요.','small'),
    button('맨 앞',()=>move(0),'',{disabled:!index}),
    button('←',()=>move(index-1),'',{'aria-label':'왼쪽 한 칸',disabled:!index}),
    button('→',()=>move(index+1),'',{'aria-label':'오른쪽 한 칸',disabled:index===slots.length-1}),
    button('맨 뒤',()=>move(slots.length-1),'',{disabled:index===slots.length-1}),
    button('빼기',()=>edit(session.remove(selected),null)),cancel);
  }else{
   options.append(text('카드를 끌거나 누른 뒤 옮길 곳을 선택하세요.','small'));
   if(session.canComma&&slots.length)options.append(button(anchor===undefined?'쉼표 넣기':'쉼표 옮기기',()=>{mode='comma';showTools();}));
   if(anchor!==undefined)options.append(button('쉼표 빼기',()=>edit(session.setComma(null))));
  }
  tools.replaceChildren(options);
  if(bank.length)tools.append(row(text('보관 중','span'),bank.map(s=>button(model(s).surface+' 복귀',()=>edit(session.restore(s.cardInstanceId),null)))));
  tools.scrollTop=0;
 }
 function display(fresh=false){
  const {slots,anchor}=session.state;
  const changed=session.changed;
  const result=revising?null:session.result;
  const a=result?.analysis,first=a?.issues?.[0],success=a?.status==='VALID'&&!a.issues.length;
  const y=board.scrollTop;
  board.replaceChildren(...slots.map((slot,i)=>{
   const m=model(slot);
   const n=wordCard(m,{zone:'practice',displayMode:'sentence',onActivate:choose,onForm:id=>{
    selected=id;mode='form';showTools();tools.querySelector('button')?.focus({preventScroll:true});
   }});
   n.dataset.zone='sentence';n.removeAttribute('title');
   const b=n.querySelector('.card-body');
   b.setAttribute('aria-label',(i+1)+'번째 카드 '+m.surface+(slot.extra?' · 연습용':''));
   n.classList.toggle('practice-changed',changed.has(m.id));
   n.classList.toggle('practice-corrected',success&&fresh&&changed.has(m.id));
   const gap=first?.gap;
   if(first?.cardIds?.includes(m.id)||first?.position===i||gap===i||gap===slots.length&&i===slots.length-1)n.classList.add('practice-issue');
   if(slot.extra)n.querySelector('.pos-label').textContent='연습용';
   if(anchor===m.id||!i&&anchor===null)n.append(el('span',{class:'practice-comma'+(anchor===null?' before':''),text:','}));
   return n;
  }));
  board.scrollTop=y;
  if(fresh)board.querySelector('.practice-issue,.practice-corrected')?.scrollIntoView({block:'nearest'});
  showTools();
  check.disabled=!slots.length;undo.disabled=!session.canUndo;reset.disabled=!session.edited;
  feedback.replaceChildren();
  const proposal=session.offer;
  const add=proposal&&button('연습용 '+proposal.word+' 추가',()=>current()&&edit(session.addSupport(proposal),null),'secondary');
  const comparison=compareForms(record,slots,result);
  if(!result&&add)feedback.append(row(add));
  if(comparison)feedback.append(comparison);
  feedback.scrollTop=0;
  if(!result)return;
  const message=success?(!session.edited&&!record.complete?'지금 기준에서는 맞는 문장이에요.':'좋아요! 문장이 완성됐어요.'):
   ['UNSUPPORTED','ENGINE_ERROR'].includes(a.status)?'아직 이 문장 구조는 판정하기 어려워요.':
    first?.messageKo||a.messageKo||'주어와 동사, 빠진 카드가 있는지 살펴보세요.';
  const location=orderLocation(first,result.sentenceSnapshot.orderedTokens);
  const activity=success&&a.clauses?.some(c=>c.frameId==='frame.svoc'&&
   a.nonfinitePhrases?.some(n=>n.nodeId===c.objectNodeId&&n.interpretation==='GERUND'));
  const participle=success&&a.grammarHits?.some(h=>h.validity==='VALID'&&
   (h.tag.startsWith('PARTICIPLE.')||h.tag.startsWith('CLAUSE.PARTICIPIAL.')));
  feedback.append(row(text(['현재 연습 판정',location,message,(activity||participle)&&a.credit?.praiseKo].filter(Boolean).join(' · '),'strong'),
   add,
   button(success?'다시 고치기':'계속 편집',()=>{revising=true;display();focus(slots[0].cardInstanceId);},'quiet'),
   copyButton(record,result),reviewButton(record,result)));
  for(const issue of (a.issues??[]).slice(1)){
   const at=orderLocation(issue,result.sentenceSnapshot.orderedTokens);
   if(issue.messageKo)feedback.append(text([at,issue.messageKo].filter(Boolean).join(' · ')));
  }
  if(a.interpretation?.reasonKo)feedback.append(text([a.interpretation.reasonKo,
   a.interpretation.exampleKo].filter(Boolean).join(' ')));
  feedback.append(sourceLine(record,null,verdict(record)),sourceLine(record,result,verdict(record,result)));
  feedback.scrollTop=0;
 }
 display();
 return bindCardDrag(sheet,({cardId,index})=>edit(session.move(cardId,index),null),
  {ownerDialog:owner,enabled:current,onTap:({cardId})=>choose(cardId)});
}
