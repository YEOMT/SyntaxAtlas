import {runeForVersion} from '../data/runes.js';
import {button,el,modal} from './dom.js';
import {runeArt} from './runeArt.js';
import {participleNote,runeNotice} from './runes.js';
import {runeCondition,runeValue} from './models.js';
import './runeSwap.css';

// Preserve all tiers, including the single-participle exception, in comparisons.
export function runeEffect(definition,level,state){
 return runeCondition(definition)+' '+runeValue(definition,level,state);
}

/** Selecting a slot only changes the preview. The original offer owns the commit. */
export function showRuneSwap(state,offer,{price,commit,onBack}){
 const ids=state.runes.orderedInstanceIds,gold=state.economy.gold,paid=price!=null;
 const incoming=runeForVersion(offer.runeId,state),level=offer.offeredLevel??1;
 const label=(def,lv)=>def.nameKo+' Lv.'+lv;
 const comparison=(title,def,lv)=>[
  el('strong',{text:title+' · '+label(def,lv)}),
  el('p',{text:runeEffect(def,lv,state)}),
  def.soloValues&&el('small',{text:participleNote}),runeNotice(def.id,state)
 ].filter(Boolean);
 const previous=el('section',{'aria-live':'polite'},el('strong',{text:'빠질 룬'}),
  el('p',{text:'장착 룬을 누르면 두 효과를 비교할 수 있어요.'}));
 let selected,pending=false;
 const confirm=button(paid?'교체 구매':'교체하기',async()=>{
  if(!selected||pending||!view.dialog.open)return;
  pending=confirm.disabled=cancel.disabled=true;
  try{
   const result=await commit(selected);
   if(result?.ok&&view.dialog.open)view.close();
  }finally{pending=confirm.disabled=cancel.disabled=false;}
 },'primary',{disabled:true,id:'confirm-rune-swap'});
 const cancel=button('교체 취소',()=>{if(!pending){view.close();onBack?.();}},'secondary',
  {id:paid?'cancel-shop-replacement':'cancel-reward-replacement'});
 const slots=ids.map(id=>{
  const rune=state.runes.instances[id],def=runeForVersion(rune.runeId,state);
  const slot=button('',()=>{
   if(pending)return;
   selected=id;
   for(const option of slots)option.setAttribute('aria-pressed',String(option===slot));
   previous.replaceChildren(...comparison('빠질 룬',def,rune.level));
   confirm.disabled=false;
  },'secondary swap-option',{'aria-pressed':'false',dataset:{slotId:id}});
  slot.append(runeArt(def,{size:'offer'}),el('span',{text:label(def,rune.level)}));
  return slot;
 });
 const view=modal('장착 룬 '+ids.length+'개 중 교체',[
  el('div',{class:'swap-options',role:'group','aria-label':'장착 룬'},slots),
  el('div',{class:'swap-comparison'},previous,el('section',{},
   comparison('받을 룬',incoming,level),
   paid&&el('strong',{class:'swap-price',text:price+'골드 · '+gold+' → '+(gold-price)+'골드'})))
 ],{wide:true,actions:[cancel,confirm],onClose:()=>{if(view.wasDismissed())onBack?.();}});
 view.dialog.classList.add('rune-swap');
 view.dialog.addEventListener('cancel',event=>{if(pending)event.preventDefault();});
 return view;
}
