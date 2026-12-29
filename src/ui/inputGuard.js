import {button} from './dom.js';

/** Gesture ownership survives view replacement; it never mutates a run. */
const guards=new WeakMap();
const tapControls=new WeakSet(),completed=new WeakMap();
const editable=n=>n?.closest?.('input,textarea,select,[contenteditable=true]');
const scope=n=>n?.closest?.('#app,.practice-overlay,.toast,dialog.app-dialog,dialog.starter-dialog,dialog.classroom-dialog,dialog.orientation-gate,.fullscreen-help');
// Only forward controls can mutate an offer on the next screen. Hand taps,
// drag handles, form choices and the rune order controls keep their cadence.
const flowControl=n=>n?.closest?.('button')&&n.closest('.shop-inventory,.shop-services,.shop-footer,.reward-choices,.reward-page,.flow-actions,.reward-target');
const action=n=>n?.closest?.('button,[role=button],a,summary')??n;
export const inputRevision=n=>n.closest('[data-input-revision]')?.dataset.inputRevision;

// Chromium can omit the compatibility click after a fast drag. Only explicitly
// registered controls take the touch path. Native mouse and keyboard clicks
// keep their normal handlers. Drag handles never use this path.
export function bindActionTap(control,activate){
 tapControls.add(control);
 control.addEventListener('pointerup',event=>{
  if(completed.get(event)!==control)return;
  completed.delete(event);
  activate(event);
 });
 return control;
}
export function tapButton(label,activate,className,props){
 return bindActionTap(button(label,activate,className,props),activate);
}

function validHit(doc,control,e){
 return !doc.hidden&&control.isConnected&&!control.disabled&&
  !control.closest('[inert],[hidden],[aria-disabled=true]')&&
  control.contains(doc.elementFromPoint(e.clientX,e.clientY));
}
function trackTap(doc,row,e){
 const control=row.target;
 row.tap={x:e.clientX,y:e.clientY,revision:inputRevision(control),modal:doc.querySelector('dialog[open]')};
 if(!validHit(doc,control,e)){row.blocked=true;return;}
 // A control may be removed, moved or disabled and restored before release.
 // Watch its own ancestry only, for the duration of this single contact.
 const invalidated=records=>records.some(r=>r.type==='attributes'||
  [...r.removedNodes].some(n=>n===control||n.contains(control)));
 const observer=new MutationObserver(records=>{if(invalidated(records))row.blocked=true;});
 for(let n=control;n;n=n.parentElement)observer.observe(n,{childList:true,attributes:true,
  attributeFilter:['disabled','hidden','inert','aria-disabled','data-input-revision','open']});
 row.disconnect=()=>{
  if(invalidated(observer.takeRecords()))row.blocked=true;
  observer.disconnect();
 };
}
export function installInputGuard(doc=document,win=window){
 if(guards.has(doc))return guards.get(doc);
 const active=new Map(),ended=new Map(),heldKeys=new Map();let multiple=false,lastEnd=null;
 let activation=null,boundary=null;
 const remember=(id,row)=>{
  row.disconnect?.();
  // A late compatibility click needs identity, never the old battle or dialog.
  row.origin=new WeakSet([row.target]);
  delete row.disconnect;delete row.target;delete row.tap;
  ended.set(id,row);lastEnd=row;
  if(ended.size>32)ended.delete(ended.keys().next().value);
 };
 const suppress=id=>{const row=active.get(id)??ended.get(id);if(row)row.blocked=true;};
 const block=()=>{for(const row of active.values())row.blocked=true;};
 const cancel=()=>{block();doc.dispatchEvent(new Event('atlas:cancel-drag'));};
 const releaseAll=()=>{boundary=null;activation=null;cancel();for(const [id,row]of active)remember(id,row);active.clear();heldKeys.clear();multiple=false;};
 const stop=e=>{if(e.cancelable)e.preventDefault();e.stopPropagation();};
 // Commands run synchronously inside their activating click. Only a successful
 // change of screen consumes that activation. Never retain its DOM or run.
 const changeScreen=()=>{
  block();
  const incoming=boundary=activation;
  activation=null;
  // Count the re-tap window from the first destination frame. Rendering a shop
  // on a busy device can itself take longer than a rapid second tap.
  if(incoming&&win.requestAnimationFrame){
   incoming.at=null;
   // A frame timestamp can predate the synchronous render by hundreds of ms.
   // Use the live clock after the first paint opportunity instead.
   win.requestAnimationFrame(()=>win.requestAnimationFrame(()=>{
    if(boundary===incoming)incoming.at=win.performance.now();
   }));
  }
 };
 const nearBoundary=e=>{
  if(!boundary||!flowControl(e.target)||Math.hypot(e.clientX-boundary.x,e.clientY-boundary.y)>22)return false;
  // A tap just outside a newly drawn product can be snapped onto its Buy
  // button by touch hit-testing. Keep the same-position shop guard through
  // the double-tap interval; scrolling, other products and keyboard are live.
  const limit=e.pointerType==='touch'&&e.target.closest('.shop-inventory,.shop-services')?470:360;
  return boundary.at===null||e.timeStamp-boundary.at<limit;
 };
 // A key held past the confirmation must not activate the next focused reward.
 const keyDown=e=>{
  if(!['Enter',' '].includes(e.key))return;
  if(e.repeat&&heldKeys.has(e.key)){stop(e);return;}
  if(e.target?.closest?.('dialog.starter-dialog')||flowControl(e.target))heldKeys.set(e.key,action(e.target));
 };
 const keyUp=e=>{const origin=heldKeys.get(e.key);if(heldKeys.delete(e.key)&&origin!==action(e.target))stop(e);};
 const down=e=>{
  if(e.button!==0)return;
  ended.delete(e.pointerId);lastEnd=null;activation=null;
  if(!scope(e.target)&&!active.size)return;
  active.get(e.pointerId)?.disconnect?.();
  const row={target:action(e.target),touch:e.pointerType==='touch',blocked:multiple||!!nearBoundary(e)};active.set(e.pointerId,row);
  if(row.touch&&[...active.values()].filter(r=>r.touch).length>1){multiple=true;cancel();}
  if(row.touch&&!row.blocked&&tapControls.has(row.target))trackTap(doc,row,e);
  if(row.blocked&&!editable(e.target))stop(e);
 };
 const move=e=>{
  const row=active.get(e.pointerId);if(!row?.tap||row.blocked)return;
  const {x,y}=row.tap;
  const far=p=>Math.hypot(p.clientX-x,p.clientY-y)>10;
  if(far(e)||e.getCoalescedEvents?.().some(far))row.blocked=true;
 };
 const scroll=e=>{
  for(const row of active.values())if(row.tap&&e.target.contains?.(row.target))row.blocked=true;
 };
 const lost=e=>{const row=active.get(e.pointerId);if(row?.tap)row.blocked=true;};
 const end=e=>{
  const row=active.get(e.pointerId);
  if(!row){
   // A lifecycle event can retire an active touch before its physical release.
   const retired=ended.get(e.pointerId);
   if(retired?.touch&&retired.blocked){retired.x=e.clientX;retired.y=e.clientY;}
   return;
  }
  if(e.type==='pointercancel')cancel();
  move(e);
  if(!row.target.isConnected)row.blocked=true;
  if(row.touch){row.x=e.clientX;row.y=e.clientY;}
  const {tap,target}=row;
  active.delete(e.pointerId);remember(e.pointerId,row);
  if(![...active.values()].some(r=>r.touch))multiple=false;
  if(row.blocked&&!editable(e.target)){stop(e);return;}
  if(tap){
   // Claim this pointer's click before the action can replace the screen.
   row.blocked=true;
   if(e.pointerType==='touch'&&target===action(e.target)&&
    tap.revision===inputRevision(target)&&tap.modal===doc.querySelector('dialog[open]')&&
    validHit(doc,target,e))completed.set(e,target);
  }
 };
 const click=e=>{
  activation=null;
  // Keyboard activation and text/slider editing retain their native path.
  if(editable(e.target)||e.detail===0&&!e.pointerType)return;
  // WebKit reports a tap as touch pointer 0 followed by a mouse click
  // (pointer 1) at the same coordinates, with no mouse pointerdown. A real
  // pointerdown clears lastEnd, including one outside the game.
  const compatibility=e.pointerType==='mouse'&&e.detail>0&&lastEnd?.touch&&
    Math.abs(e.clientX-lastEnd.x)<=1&&Math.abs(e.clientY-lastEnd.y)<=1;
  const row=e.pointerId==null||compatibility?lastEnd:ended.get(e.pointerId);
  const target=action(e.target);
  if((row&&(row.blocked||!target.isConnected||!row.origin.has(target)))||(!row&&nearBoundary(e)))stop(e);
  else if(scope(e.target)){
   const press=activation={x:e.clientX,y:e.clientY,at:e.timeStamp};
   setTimeout(()=>{if(activation===press)activation=null;},0);
  }
  if(row)row.blocked=true; // A repeated compatibility click is still this gesture.
 };
 const nativeSelection=e=>{
  const target=e.target.nodeType===3?e.target.parentElement:e.target;
  if(scope(target)&&!editable(target)&&!target.closest?.('a:not(.brand-small),[data-allow-copy]')&&
    (e.type!=='dragstart'||target.closest?.('img,picture,svg,.brand-small')))e.preventDefault();
 };
 const nativeEvents=['contextmenu','selectstart','dragstart'];
 for(const type of nativeEvents)doc.addEventListener(type,nativeSelection,true);
 const hidden=()=>{if(doc.hidden)releaseAll();};
 doc.addEventListener('pointermove',move,true);doc.addEventListener('scroll',scroll,true);doc.addEventListener('lostpointercapture',lost,true);
 doc.addEventListener('pointerdown',down,true);doc.addEventListener('pointerup',end,true);doc.addEventListener('pointercancel',end,true);doc.addEventListener('click',click,true);
 doc.addEventListener('atlas:cancel-drag',block);doc.addEventListener('visibilitychange',hidden);
 doc.addEventListener('keydown',keyDown,true);doc.addEventListener('keyup',keyUp,true);
 const resetEvents=['blur','pagehide','pageshow','hashchange','orientationchange'];
 for(const t of resetEvents)win.addEventListener(t,releaseAll);
 const guard={changeScreen,suppress,get blocked(){return multiple;},dispose(){
  releaseAll();
  for(const type of nativeEvents)doc.removeEventListener(type,nativeSelection,true);
  doc.removeEventListener('pointermove',move,true);doc.removeEventListener('scroll',scroll,true);doc.removeEventListener('lostpointercapture',lost,true);
  doc.removeEventListener('pointerdown',down,true);doc.removeEventListener('pointerup',end,true);doc.removeEventListener('pointercancel',end,true);doc.removeEventListener('click',click,true);
  doc.removeEventListener('atlas:cancel-drag',block);doc.removeEventListener('visibilitychange',hidden);
  doc.removeEventListener('keydown',keyDown,true);doc.removeEventListener('keyup',keyUp,true);
  for(const t of resetEvents)win.removeEventListener(t,releaseAll);guards.delete(doc);
 }};
 guards.set(doc,guard);return guard;
}
