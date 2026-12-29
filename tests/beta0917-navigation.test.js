import test from 'node:test';
import assert from 'node:assert/strict';
import {installRunHistory,dismissPanel} from '../src/ui/runHistory.js';

// Exercise entry ownership, not the browser's own traversal implementation.
// Real popstate/hashchange and touch inputs are covered separately in Chromium.
function page(){
 const target=new EventTarget(),entries=[{hash:'#other'},{hash:'#lobby',state:{x:1}}];
 let pos=1;
 const move=step=>{
  if(!entries[pos+step])return;
  pos+=step;
  target.dispatchEvent(Object.assign(new Event('popstate'),{state:entries[pos].state}));
 };
 target.history={
  get state(){return entries[pos].state;},
  get length(){return entries.length;},
  back(){move(-1);},
  forward(){move(1);},
  pushState(state,_,hash){entries.splice(++pos,entries.length,{state,hash:hash||entries[pos-1].hash});},
  replaceState(state,_,hash){entries[pos]={state,hash:hash||entries[pos].hash};}
 };
 target.location={get hash(){return entries[pos].hash;}};
 return target;
}

test('0917 Back owns only the active boundary, not the record, practice or lobby entries',()=>{
 const win=page(),{history}=win;
 let pauses=0;
 const nav=installRunHistory(()=>pauses++,win);
 assert.equal(nav.enter(),true);
 assert.equal(win.location.hash,'#game');
 assert.equal(nav.enter(),false);
 assert.equal(history.length,3);
 history.pushState({...history.state,atlasRecords:1},'');
 history.pushState({...history.state,atlasPractice:1},'');
 history.back();history.back();
 assert.equal(pauses,0);
 for(let i=0;i<8;i++){
  history.back();
  assert.equal(pauses,i+1);
  assert.equal(win.location.hash,'#game');
  assert.equal(history.length,3);
 }
 assert.equal(nav.leave(),true);
 assert.equal(win.location.hash,'#lobby');
 assert.equal(history.state.x,1);
 history.forward();
 assert.equal(win.location.hash,'#lobby','history cannot resurrect an explicitly abandoned expedition');
 history.back();history.back();
 assert.equal(win.location.hash,'#other');
 assert.equal(pauses,8);
});

test('0917 reload reuses the existing boundary and a finished run never traps Back',()=>{
 const win=page();
 let active=true,pauses=0;
 // Reload has retained this page's history but replaced the JS context.
 win.history.replaceState({atlasReturn:9},'','#lobby');
 win.history.pushState({atlasPlay:9},'','#game');
 const nav=installRunHistory(()=>pauses++,win,()=>active);
 assert.equal(nav.enter(),true);
 assert.equal(win.history.length,3);
 win.history.back();
 assert.equal(pauses,1);
 assert.equal(win.location.hash,'#game');
 active=false;
 win.history.back();
 assert.equal(pauses,1);
 assert.equal(win.location.hash,'#lobby');
 win.history.forward();
 assert.equal(win.location.hash,'#lobby');
});

test('0917 an unavailable history API leaves the explicit route fallback available',()=>{
 const win=page();
 win.history.pushState=()=>{throw new Error('history disabled');};
 const nav=installRunHistory(()=>assert.fail(),win);
 assert.equal(nav.enter(),false);
 assert.equal(nav.leave(),false);
 win.history.back();
 assert.equal(win.location.hash,'#other');
});

test('0917 Back requests cancellation and honors inline and non-dismissable controls',()=>{
 const dialog=new EventTarget();
 let closes=0;
 dialog.close=()=>closes++;
 dialog.addEventListener('cancel',e=>e.preventDefault(),{once:true});
 dismissPanel(dialog);
 assert.equal(closes,0);
 dismissPanel(dialog);
 assert.equal(closes,1);
});
