import test from 'node:test';
import assert from 'node:assert/strict';
import {installInputGuard} from '../src/ui/inputGuard.js';

function flow(){
 const doc=new EventTarget(),win=new EventTarget();
 const guard=installInputGuard(doc,win);
 const button=transaction=>({isConnected:true,closest(selector){
  if(selector.startsWith('#app')||selector.startsWith('button')||transaction&&selector.startsWith('.shop-inventory'))return this;
  return null;
 }});
 const origin=button(true),buy=button(true),card=button(false);
 const fire=(type,target,id=2,at=100,x=323,more={})=>{
  const event=new Event(type,{cancelable:true});
  for(const [k,value] of Object.entries({target,button:0,pointerId:id,pointerType:'touch',clientX:x,clientY:247,timeStamp:at,detail:1,...more}))Object.defineProperty(event,k,{value});
  doc.dispatchEvent(event);
  return event.defaultPrevented;
 };
 const tap=(node,id,at,x,more)=>['pointerdown','pointerup','click'].map(type=>fire(type,node,id,at,x,more));
 const choose=(time=100)=>{assert.deepEqual(tap(origin,2,time),[false,false,false]);guard.changeScreen();};
 return {doc,win,guard,origin,buy,card,fire,tap,choose};
}
test('0918 / reward tap does not buy in the destination, including a later compatibility click',()=>{
 for(const id of [2,3]){
  const f=flow();
  try{
   f.choose();
   assert.equal(f.fire('pointerdown',f.buy,id,270,328),true);
   assert.equal(f.fire('pointerup',f.buy,id,790,328),true);
   assert.equal(f.fire('click',f.buy,1,900,328,{pointerType:'mouse'}),true);
   assert.deepEqual(f.tap(f.buy,id,950),[false,false,false]);
  } finally{f.guard.dispose();}
 }
});
test('0918 / new purchases elsewhere, card taps, normal mouse and failed commands do not incur a delay',()=>{
 const f=flow();
 try{
  f.tap(f.origin,2,50);
  assert.deepEqual(f.tap(f.origin,2,75),[false,false,false]);
  f.choose();
  assert.deepEqual(f.tap(f.buy,1,130,390,{pointerType:'mouse'}),[false,false,false]);
  assert.deepEqual(f.tap(f.card,4,150),[false,false,false]);
  assert.deepEqual(f.tap(f.card,5,178),[false,false,false]);
  assert.deepEqual(f.tap(f.buy,1,690,323,{pointerType:'mouse'}),[false,false,false]);
 } finally{f.guard.dispose();}
});
test('0918 / cancel and screen replacement retire unfinished presses, held Enter or Space cannot claim a new choice',()=>{
 const f=flow();
 try{
  for(const kind of ['pointercancel','screen']){
   f.fire('pointerdown',f.origin,1,100,200,{pointerType:'mouse'});
   if(kind==='screen')f.guard.changeScreen();
   f.fire(kind==='screen'?'pointerup':'pointercancel',f.origin,1,150,200,{pointerType:'mouse'});
   assert.equal(f.fire('click',f.buy,1,160,200,{pointerType:'mouse'}),true);
   assert.deepEqual(f.tap(f.buy,9,180,390),[false,false,false]);
  }
  for(const key of [' ','Enter']){
   const send=(type,where,repeat=false)=>f.fire(type,where,0,300,0,{key,repeat,pointerType:'',detail:0});
   assert.equal(send('keydown',f.origin),false);
   f.guard.changeScreen();
   assert.equal(send('keydown',f.buy,true),true);
   assert.equal(send('keyup',f.buy),true);
   assert.equal(send('keydown',f.buy),false);
   assert.equal(send('keyup',f.buy),false);
  }
 } finally{f.guard.dispose();}
});
test('0918 / the destination paint, not a stale pre-render frame timestamp, starts the guard',()=>{
 const f=flow();
 try{
  const frames=[];
  f.win.requestAnimationFrame=fn=>frames.push(fn);
  f.win.performance={now:()=>720};
  f.choose();
  frames.shift()(111);
  assert.deepEqual(f.tap(f.buy,3,620),[true,true,true]);
  frames.shift()(555);
  assert.deepEqual(f.tap(f.buy,4,850),[true,true,true]);
  assert.deepEqual(f.tap(f.buy,5,1130),[true,true,true]);
  assert.deepEqual(f.tap(f.buy,5,1220),[false,false,false]);
  f.choose(1300);
  f.win.dispatchEvent(new Event('orientationchange'));
  for(const frame of frames)frame(1340);
  assert.deepEqual(f.tap(f.buy,6,1390),[false,false,false]);
 } finally{f.guard.dispose();}
});
