import {el} from './dom.js';
import {runeReceipt} from './runeReceipt.js';
import {presentRune,cueOnce} from './runePromotion.js';
import {cardModel,cardDisplayScore,operationText} from './models.js';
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
 return {before:old,after:next,effect:e};
}

export function cancelTransactionFeedback(root){active.get(root)?.();}

/** Newly committed commands only; temporary copies never issue game commands. */
export function showTransactionFeedback(root,before,after,result,command,options={}){
 if(!result?.ok||before?.runId!==after?.runId||after?.revision!==before?.revision+1)return()=>{};
 const offer=command.type==='CHOOSE_REWARD'&&before.reward?.choices.find(c=>c.choiceId===command.choiceId);
 const item=command.type==='SHOP_BUY'&&before.shop?.inventory.find(i=>i.itemId===command.itemId);
 const rune=runeReceipt(before,after,result,command);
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
 win.addEventListener('pagehide',cleanup);active.set(root,cleanup);doc.addEventListener('atlas:viewport',cleanup);doc.addEventListener('visibilitychange',hide);doc.addEventListener('fullscreenchange',cleanup);
 const flash=node=>{if(!node)return;node.classList.add('purchase-feedback');if(quiet)node.style.animation='none';restore.push(()=>{node.classList.remove('purchase-feedback');if(quiet)node.style.animation='';});later(()=>node.classList.remove('purchase-feedback'),700);};
 restore.push(()=>options.audio?.cancelCues?.(key));
 if(spent>0){const gold=root.querySelector('[data-shop-gold]');if(gold){gold.textContent=`${after.economy.gold} 골드`;gold.setAttribute('aria-live','polite');flash(gold);}}
 const sold=item&&[...root.querySelectorAll('[data-item-id]')].find(n=>n.dataset.itemId===command.itemId);
 if(sold)flash(sold);
 if(rune){
  restore.push(presentRune(root,rune,command,{...options,quiet,speed,owner:key,flash}));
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
 const receipt=polishFeedbackReceipt(before,after,result);
 if(receipt){
  const {effect:e,before:model,after:next}=receipt;
  const note=el('div',{class:'polish-feedback polish-success',role:'status',dataset:{polishedCardId:e.cardInstanceId,level:e.afterLevel},'aria-live':'polite'});
  const copy=wordCard(next,{readonly:true,compact:true}),copyValue=copy.querySelector('.card-value');copy.removeAttribute('data-card-id');copy.dataset.feedbackCopy=e.cardInstanceId;copy.setAttribute('aria-hidden','true');
  const score=next.cardKind==='WORD'?`${e.afterScore}점`:operationText(next).effect+' · '+operationText(next).limit;
  note.append(copy,el('div',{class:'polish-success-text'},el('strong',{text:`${model.surface} · 연마 +${e.afterLevel}`}),el('span',{class:'polish-success-score',text:score}),el('small',{text:next.cardKind==='WORD'?'카드 점수':'운영 효과'})));
  note.addEventListener('click',event=>{event.stopPropagation();cleanup();},{once:true});
  note.dataset.static=String(!!quiet);(doc.fullscreenElement??doc.body).append(note);nodes.add(note);
  const r=root.getBoundingClientRect(),v=win.visualViewport,left=Math.max(r.left,v?.offsetLeft??0),right=Math.min(r.right,(v?.offsetLeft??0)+(v?.width??win.innerWidth)),bottom=Math.min(r.bottom,(v?.offsetTop??0)+(v?.height??win.innerHeight));
  note.style.maxWidth=Math.max(150,right-left-16)+'px';note.style.left=((left+right)/2)+'px';note.style.top=Math.max(v?.offsetTop??0,bottom-note.getBoundingClientRect().height-12)+'px';
  const word=copy.querySelector('.card-word'),range=doc.createRange();if(word){range.selectNodeContents(word);const w=range.getBoundingClientRect().width,available=copy.querySelector('.card-body').clientWidth-12;if(w>available)word.style.fontSize=(parseFloat(win.getComputedStyle(word).fontSize)*available/w)+'px';}
  if(copyValue&&!quiet){copyValue.textContent=String(e.beforeScore);later(()=>{copyValue.textContent=String(e.afterScore);},180);}
  animate(copy,[{boxShadow:'0 0 0 transparent'},{boxShadow:`0 0 ${8+e.afterLevel*5}px #e9c772, inset 0 0 0 2px #fff2b6`,offset:.4},{boxShadow:'0 0 0 transparent'}],550);
  const badge=copy.querySelector('.polish-badge');animate(badge,[{filter:'brightness(1)'},{filter:'brightness(1.65)',offset:.4},{filter:'brightness(1)'}],500);
  if(!quiet)for(let i=0;i<Math.min(6,e.afterLevel*2);i++){const spark=el('i',{class:'polish-success-spark','aria-hidden':'true'});note.append(spark);const angle=i*Math.PI/3;animate(spark,[{opacity:0,transform:`translate(${Math.cos(angle)*36}px,${Math.sin(angle)*36}px)`},{opacity:.9,offset:.3},{opacity:0,transform:'translate(0,0)'}],450);later(()=>spark.remove(),470);}
  options.audio?.playPolish?.({level:e.afterLevel,kind:'success'});
  for(const n of root.querySelectorAll('[data-card-id]'))if(n.dataset.cardId===e.cardInstanceId)flash(n);
 }
 later(cleanup,4500);return cleanup;
}
