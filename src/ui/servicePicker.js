import {cardParts} from './partsOfSpeech.js';
import {button,el,modal} from './dom.js';
import {POS_LABELS,wordCard} from './cards.js';
import {cardDisplayScore,cardModel,operationText,operationPolishPreview} from './models.js';
import {getRemovalWarning} from '../game/rewards.js';
import {canPolish,maxPolish} from '../data/cardCatalog.js';

// A preview only. Losing the last will is recoverable if it is offered again.
export function golemRemovalHint(state,id){
 const {stageId,battleNumber}=state.progress;
 if(stageId!=='stage.03'||battleNumber<8||battleNumber>=12||!state.entryGrants?.['stage.03']?.applied)return '';
 const isWill=key=>state.cardInstances[key]?.cardDefId==='card.will';
 return isWill(id)&&state.activeCardIds.includes(id)&&!state.activeCardIds.some(key=>key!==id&&isWill(key))
   ?'마지막 will입니다. 다시 얻지 못하면 시간의 골렘의 미래 코어를 공략할 수 없습니다.':'';
}

// Only confirm dispatches a command. The selected physical card survives sorting.
export function chooseServiceCard(state,{kind,ids,price,commit,onBack,memory={}}){
 const polish=kind==='POLISH',paid=price!=null,action=polish?'연마':'제거';
 // Offers contain only legal targets. Show fully polished copies alongside
 // them for orientation, without making them transaction targets.
 const offered=new Set(ids);
 const targets=state.activeCardIds.flatMap((id,index)=>{
  const copy=state.cardInstances[id];
  const capped=polish&&copy.polishLevel>0&&copy.polishLevel===maxPolish(copy,state);
  if(!offered.has(id)&&!capped)return [];
  const m=cardModel(copy,null,state,state.wordPolishPolicy);
  const op=m.cardKind==='OPERATION',pos=op?'운영':cardParts(m.lexeme,m.secondaryLexemes).map(p=>POS_LABELS[p]).join('·');
  const effect=op?operationText(m).effect:cardDisplayScore(m)+'점';
  const eligible=offered.has(id)&&(!polish||canPolish(copy,state));
  const change=!polish||!eligible?effect:op?operationPolishPreview(m):effect+' → '+cardDisplayScore(m,m.polish+1)+'점';
  return {id,model:m,name:m.surface,pos,rank:m.polish??0,max:maxPolish(copy,state),eligible,change,order:index+1};
 });
 const options=(label,values)=>el('select',{'aria-label':label},values.map(text=>el('option',{text,value:text})));
 const filter=options('카드 분류',['전체',...new Set(targets.map(t=>t.pos))]),sort=options('카드 정렬',['기본순','이름순']);
 const list=el('div',{class:'service-list'}),summary=el('div',{class:'service-selection','aria-live':'polite'});
 const controls=el('div',{class:'service-filters'},paid&&el('strong',{text:'잔액 '+state.economy.gold+'골드'}),filter,sort);
 let selected=targets.find(t=>t.id===memory.id&&t.eligible),pending=false,confirming=false,completed=false,listTop=0;
 if(memory.filter)filter.value=memory.filter;
 if(memory.sort)sort.value=memory.sort;
 const matches=t=>filter.value==='전체'||filter.value===t.pos;
 const cancel=button('취소',()=>{
  if(pending)return;
  if(confirming){backToCards();return;}
  view.close();
 },'secondary',{id:paid?'cancel-shop-target':'cancel-reward-target'});
 const approve=button('',submit,polish?'primary':'destructive',{id:'confirm-card-service'});
 const view=modal('카드 '+action+(paid?' · '+price+'골드':''),[controls,list],{
  actions:[summary,cancel,approve],onClose:()=>{
   if(!completed&&!pending&&!document.querySelector('dialog[open]'))onBack?.();
  }
 });
 view.dialog.classList.add('service-picker');
 function revealSelection(){
  if(view.dialog.open&&!confirming)list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
 }
 // CSS reflows the same elements on rotation. Only the list should scroll.
 const resize=new ResizeObserver(revealSelection);
 resize.observe(list);
 view.dialog.addEventListener('close',()=>resize.disconnect(),{once:true});
 view.dialog.addEventListener('cancel',e=>{
  if(pending||confirming)e.preventDefault();
  if(confirming&&!pending)backToCards();
 });
 function backToCards(){
  confirming=false;
  render();
  list.scrollTop=listTop;
  list.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
 }
 function refresh(){
  const active=selected&&matches(selected);
  approve.disabled=pending||!active||!selected.eligible||(paid&&(state.economy.gold<price||state.shop.services[kind].used));
  approve.textContent=confirming?'제거하기':(paid?price+'골드로 ':'')+action;
  const cost=paid?`${price}골드 · ${state.economy.gold}골드 → ${state.economy.gold-price}골드`:'무료';
  summary.textContent=active?`${selected.name} #${selected.order} · 연마 +${selected.rank}${polish?' → +'+(selected.rank+1)+' (최대 +'+selected.max+')':''} · ${selected.change} · ${cost}`:action+'할 카드 한 장을 고르세요.';
  for(const row of list.querySelectorAll('[data-target-id]'))row.setAttribute('aria-pressed',String(selected?.id===row.dataset.targetId));
 }
 function render(){
  controls.hidden=summary.hidden=false;
  view.dialog.classList.remove('confirm-removal');
  list.classList.add('service-grid');
  const focused=document.activeElement?.dataset.targetId;
  const visible=targets.filter(matches);
  if(sort.value==='이름순')visible.sort((a,b)=>a.name.localeCompare(b.name,'en')||a.order-b.order);
  list.replaceChildren(...visible.map(t=>{
   const row=button('',()=>{if(!pending&&!confirming){selected=t;memory.id=t.id;refresh();}},'service-tile',{disabled:!t.eligible,dataset:t.eligible?{targetId:t.id}:{}});
   const card=wordCard(t.model,{readonly:true});
   // Operation cards normally open details. Only the physical target button is interactive here.
   card.inert=true;
   const label='#'+t.order+(polish?(t.eligible?' · +'+t.rank+' / 최대 +':' · 연마 최대 +')+t.max:'');
   row.setAttribute('aria-label',card.querySelector('.card-body').getAttribute('aria-label')+' · '+label);
   row.append(card,el('small',{text:label}));
   return row;
  }));
  if(!visible.length)list.append(el('p',{text:'이 분류에 카드가 없습니다.'}),button('전체 보기',()=>{filter.selectedIndex=0;render();},'secondary'));
  refresh();
  if(focused)Array.from(list.children).find(node=>node.dataset.targetId===focused)?.focus();
  else revealSelection();
 }
 async function submit(){
  if(approve.disabled||pending||completed||!view.dialog.open||!selected?.eligible||!matches(selected))return;
  if(!polish&&!confirming){
   listTop=list.scrollTop;
   confirming=true;
   const warning=getRemovalWarning(state,selected.id);
   controls.hidden=summary.hidden=true;
   view.dialog.classList.add('confirm-removal');
   list.classList.remove('service-grid');
   list.replaceChildren(el('strong',{class:'removal-name',text:selected.name+' #'+selected.order}),
    el('p',{text:'이 카드를 덱에서 제거하시겠습니까?'}),
    el('p',{text:paid?`제거 비용 ${price}골드 · ${state.economy.gold}골드 → ${state.economy.gold-price}골드`:'무료 보상'}));
   if(warning){
    const lost=warning.match(/확인된 ([1-5]형식(?:·[1-5]형식)*) 문장 경로/);
    list.append(el('p',{class:'entry-warning',text:lost?'이 카드를 빼면 '+lost[1]+' 문장을 만들기 어려울 수 있습니다.':warning}));
   }
   const hint=golemRemovalHint(state,selected.id);
   if(hint)list.append(el('p',{class:'entry-warning',text:hint}));
   refresh();cancel.focus();return;
  }
  pending=true;approve.disabled=true;cancel.disabled=true;
  try{
   const result=await commit(selected.id);
   if(result?.ok){completed=true;view.close();}
  }finally{pending=false;cancel.disabled=false;refresh();}
 }
 filter.onchange=sort.onchange=()=>{
  Object.assign(memory,{filter:filter.value,sort:sort.value});
  render();
 };
 list.addEventListener('scroll',()=>{if(!confirming&&view.dialog.open)memory.scroll=list.scrollTop;});
 render();
 if(memory.scroll)list.scrollTop=memory.scroll;
 return view;
}
