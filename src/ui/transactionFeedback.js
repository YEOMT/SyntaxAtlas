import {el} from './dom.js';
import {runeReceipt} from './runeReceipt.js';
import {presentRune,cueOnce} from './runePromotion.js';
import {cardModel,cardDisplayScore} from './models.js';
import {blockedRects,feedbackArea,freeCenterY} from './feedbackSpace.js';
import {wordCard} from './cards.js';

const receipts=new WeakMap(),active=new WeakMap();
/** Verify displayed values against both committed physical card states. */
export function polishFeedbackReceipt(before,after,result){
 const e=result?.ok&&result.rewardEffect;
 if(e?.kind!=='POLISH'||before?.runId!==after?.runId||!(after.revision>before.revision))return null;
 const a=before.cardInstances?.[e.cardInstanceId],b=after.cardInstances?.[e.cardInstanceId];
 if(!a||!b||a.cardDefId!==b.cardDefId||a.cardDefId!==e.cardDefId||a.polishLevel!==e.beforeLevel||b.polishLevel!==e.afterLevel||e.afterLevel!==e.beforeLevel+1)return null;
 const old=cardModel(a,null,before,before.wordPolishPolicy),next=cardModel(b,null,after,after.wordPolishPolicy);
 if(next.cardKind==='WORD'&&(cardDisplayScore(old)!==e.beforeScore||cardDisplayScore(next)!==e.afterScore))return null;
 const change=next.cardKind==='WORD'?e.beforeScore+' → '+e.afterScore+'점':operationChange(old.operation,next.operation);
 return {before:old,after:next,effect:e,change};
}

function operationChange(before,after){
 if(before.opening!==after.opening)return '무작위 → 첫 손패 보장';
 if(before.afterUseDestination!==after.afterUseDestination)return '전투당 1회 → 다시 뽑아 재사용';
 return '최대 '+before.requestedCount+'장 → '+after.requestedCount+'장';
}

// The service text is a reserved, non-actionable slot. A floating mini-card
// may use empty scenery but never a button, a price, or a focus target.
function placePolish(root,note){
 const doc=root.ownerDocument,win=doc.defaultView;
 const slot=root.querySelector('[data-service-kind="POLISH"] > div');
 const shade='polish-slot-covered';
 const controls='button,summary,.shop-heading,.shop-price,.service-cost,.shop-advice,.shop-pager,.preparation-resources,.shop-item-info[open],.shop-notice-content,:focus:not([data-service-kind="POLISH"])';
 let frame=0;
 function position(){
  frame=0;
  const host=doc.fullscreenElement??doc.body;
  if(note.parentNode!==host)host.append(note);
  const area=feedbackArea(root);
  const deadline=area.top+area.height;
  const buttons=blockedRects(root,controls);
  const regions=blockedRects(root,'.shop-item,.shop-service,.shop-notices,.preparation-scroll');
  const blocks=[...buttons,...regions].sort((a,b)=>a.top-b.top);
  function fit(avoid,box=area){
   const w=note.offsetWidth,h=note.offsetHeight;
   if(w+8>box.width||h+8>box.height)return false;
   const mid=box.left+box.width/2;
   const centers=[mid,box.left+w/2+4,box.left+box.width-w/2-4];
   for(const x of centers){
    const y=freeCenterY(box,avoid,x,box.top+box.height/2,w,h);
    if(y===undefined)continue;
    note.style.left=x+'px';note.style.top=y+'px';
    return true;
   }
   return false;
  }
  note.hidden=false;
  slot?.classList.remove(shade);
  note.classList.remove('polish-compact');
  note.style.maxWidth=Math.max(0,area.width-8)+'px';
  if(fit(blocks))return;
  note.classList.add('polish-compact');
  const panel=slot?.getBoundingClientRect();
  if(panel){
   const top=Math.max(area.top,panel.top),left=Math.max(area.left,panel.left);
   const width=Math.min(area.left+area.width,panel.right)-left;
   const height=Math.min(deadline,panel.bottom)-top;
   note.style.maxWidth=Math.max(0,width)+'px';
   // Leave the occupied service's button and focus outline fully exposed.
   if(fit(buttons,{left:left-4,top:top-4,width:width+8,height:height+8})){
    slot.classList.add(shade);
    return;
   }
  }
  note.style.maxWidth=Math.max(0,area.width-8)+'px';
  if(fit(blocks))return;
  // A scrolled-off service can use a non-interactive shelf area instead.
  if(fit(buttons))return;
  // A keyboard or high magnification can leave less than a line available.
  // Keep observing until a safe rectangle is visible again.
  note.hidden=true;
 }
 const schedule=()=>{if(!frame)frame=win.requestAnimationFrame(position);};
 const events=[[doc,'atlas:viewport'],[doc,'fullscreenchange'],[root,'toggle'],[root,'scroll'],[root,'focusin'],
   [win,'resize'],[win.visualViewport,'resize'],[win.visualViewport,'scroll']];
 for(const [target,name] of events)target?.addEventListener(name,schedule,true);
 const observer=new ResizeObserver(schedule);
 for(const box of root.querySelectorAll('.shop-heading,.shop-shelves,.shop-services,.shop-footer,.preparation-scroll'))observer.observe(box);
 position();
 return ()=>{
  for(const [target,name] of events)target?.removeEventListener(name,schedule,true);
  observer.disconnect();win.cancelAnimationFrame(frame);
  slot?.classList.remove(shade);
 };
}

export function cancelTransactionFeedback(root){active.get(root)?.();}

/** Newly committed commands only; temporary copies never issue game commands. */
export function showTransactionFeedback(root,before,after,result,command,options={}){
 if(!result?.ok||before?.runId!==after?.runId||after?.revision!==before?.revision+1)return()=>{};
 const offer=command.type==='CHOOSE_REWARD'&&before.reward?.choices.find(c=>c.choiceId===command.choiceId);
 const item=command.type==='SHOP_BUY'&&before.shop?.inventory.find(i=>i.itemId===command.itemId);
 const rune=runeReceipt(before,after,result,command);
 const receipt=polishFeedbackReceipt(before,after,result);
 if((offer?.runeId||item?.kind==='RUNE'||command.serviceKind==='RUNE_UPGRADE'||result.runeUpgrade)&&!rune)return()=>{};
 const spent=before.economy.gold-after.economy.gold;
 if(command.type==='SHOP_BUY'&&!rune){
  const updated=after.shop?.inventory.find(i=>i.itemId===command.itemId);
  const id=updated?.resolution?.cardInstanceId;
  if(!id||item?.kind!=='CARD'||item.purchased||!updated.purchased||item.price!==spent||
     before.cardInstances[id]||after.cardInstances[id]?.cardDefId!==item.cardDefId||!after.activeCardIds.includes(id))return()=>{};
 }
 const key=JSON.stringify([after.runId,after.revision,command.type,command.commandId,command.offerId,
  command.shopId,command.itemId,command.choiceId,rune?.instanceId,rune?.level]),seen=receipts.get(root)??new Set();
 if(seen.has(key))return()=>{};
 seen.add(key);if(seen.size>128)seen.delete(seen.values().next().value);receipts.set(root,seen);active.get(root)?.();
 const doc=root.ownerDocument,win=doc.defaultView,timers=new Set(),animations=new Set(),nodes=new Set(),restore=[];
 const quiet=options.effectsOff||options.reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const speed=Math.max(.25,options.speed??1),later=(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);fn();},ms/speed);timers.add(t);};
 const animate=(node,frames,duration)=>{if(quiet||!node?.animate)return;const a=node.animate(frames,{duration:duration/speed,easing:'ease-out'});animations.add(a);a.finished.catch(()=>{}).finally(()=>{animations.delete(a);a.cancel();});};
 let done=false;
 const cleanup=()=>{if(done)return;done=true;win.removeEventListener('pagehide',cleanup);for(const t of timers)clearTimeout(t);timers.clear();for(const a of animations)a.cancel();animations.clear();nodes.forEach(n=>n.remove());nodes.clear();restore.forEach(f=>f());doc.removeEventListener('atlas:viewport',cleanup);doc.removeEventListener('visibilitychange',hide);doc.removeEventListener('fullscreenchange',cleanup);if(active.get(root)===cleanup)active.delete(root);};
 const hide=()=>{if(doc.hidden)cleanup();};
 win.addEventListener('pagehide',cleanup);active.set(root,cleanup);doc.addEventListener('visibilitychange',hide);
 if(!receipt){doc.addEventListener('atlas:viewport',cleanup);doc.addEventListener('fullscreenchange',cleanup);}
 const flash=node=>{if(!node)return;node.classList.add('purchase-feedback');if(quiet)node.style.animation='none';restore.push(()=>{node.classList.remove('purchase-feedback');if(quiet)node.style.animation='';});later(()=>node.classList.remove('purchase-feedback'),700);};
 restore.push(()=>options.audio?.cancelCues?.(key));
 if(spent>0){const gold=root.querySelector('[data-shop-gold]');if(gold){gold.textContent=`${after.economy.gold} 골드`;gold.setAttribute('aria-live','polite');flash(gold);}}
 const sold=item&&[...root.querySelectorAll('[data-item-id]')].find(n=>n.dataset.itemId===command.itemId);
 if(sold)flash(sold);
 if(rune){
  // Promotion owns its post-confirmation lifetime, independent of combat speed.
  restore.push(presentRune(root,rune,command,{...options,quiet,speed,owner:key,flash,onDone:cleanup}));
  return cleanup;
 }else if(item?.kind==='CARD'){
  const delta=after.activeCardIds.length-before.activeCardIds.length;
  const price=sold?.querySelector('.shop-price');
  if(price&&delta>0){
   const original=price.textContent;
   price.setAttribute('role','status');
   price.textContent='덱 +'+delta+'장 · −'+spent+'골드';
   const reset=()=>{price.textContent=original;price.removeAttribute('role');};
   restore.push(reset);
   later(reset,1900*speed);
  }
  cueOnce(options.audio,'shop_buy',key);
 }
 if(receipt){
  const {effect:e,before:model,after:next,change}=receipt;
  const note=el('div',{class:'polish-feedback polish-success',role:'status',dataset:{feedback:'card-polish',level:e.afterLevel}});
  const copy=wordCard(next,{readonly:true,compact:true}).cloneNode(true),copyValue=copy.querySelector('.card-value');
  copy.removeAttribute('data-card-id');
  copy.inert=true;copy.setAttribute('aria-hidden','true');
  for(const body of copy.querySelectorAll('[tabindex]')){body.removeAttribute('tabindex');body.removeAttribute('role');}
  note.dataset.static=String(!!quiet);(doc.fullscreenElement??doc.body).append(note);nodes.add(note);
  note.append(copy,el('div',{class:'polish-success-text'},el('strong',{text:model.surface+' · 연마 +'+e.afterLevel}),
   el('span',{class:'polish-success-score',text:change}),el('small',{text:next.cardKind==='WORD'?'카드 점수':'운영 효과'})));
  restore.push(placePolish(root,note));
  const word=copy.querySelector('.card-word'),range=doc.createRange();if(word&&word.getClientRects().length){range.selectNodeContents(word);const w=range.getBoundingClientRect().width,available=copy.querySelector('.card-body').clientWidth-12;if(w>available)word.style.fontSize=(parseFloat(win.getComputedStyle(word).fontSize)*available/w)+'px';}
  if(copyValue&&!quiet){copyValue.textContent=String(e.beforeScore);later(()=>{copyValue.textContent=String(e.afterScore);},180);}
  animate(copy,[{boxShadow:'0 0 0 transparent'},{boxShadow:`0 0 ${8+e.afterLevel*5}px var(--scene-glow), inset 0 0 0 2px var(--scene-focus)`,offset:.4},{boxShadow:'0 0 0 transparent'}],550);
  const badge=copy.querySelector('.polish-badge');animate(badge,[{filter:'brightness(1)'},{filter:'brightness(1.65)',offset:.4},{filter:'brightness(1)'}],500);
  if(!quiet)for(let i=0;i<Math.min(6,e.afterLevel*2);i++){const spark=el('i',{class:'polish-success-spark','aria-hidden':'true'});note.append(spark);const angle=i*Math.PI/3;animate(spark,[{opacity:0,transform:`translate(${Math.cos(angle)*36}px,${Math.sin(angle)*36}px)`},{opacity:.9,offset:.3},{opacity:0,transform:'translate(0,0)'}],450);later(()=>spark.remove(),470);}
  options.audio?.playPolish?.({level:e.afterLevel,kind:'success'});
  for(const n of root.querySelectorAll('[data-card-id]'))if(n.dataset.cardId===e.cardInstanceId)flash(n);
 }
 later(cleanup,4500);return cleanup;
}
