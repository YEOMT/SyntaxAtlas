// Assigned hands. Exercise real SUBMIT, live presentation and settlement in a fresh local page.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch({executablePath:process.env.CHROME});
const errors=[];
try{
 for(const [width,height,long,touch] of [[1366,768,false,false],[1366,768,true,false],[1920,1080,true,false],[390,844,false,true],[844,390,false,true]]){
  const name=width+'×'+height+(long?' long':' short');
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(name+' '+e.message));
  const origin=new URL(server.resolvedUrls.local[0]).origin;
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await page.goto(origin+'/');
  await page.locator('#player-name').waitFor({state:'attached'});
  await page.evaluate(mountCombatQA);
  const r=await page.evaluate(async long=>{
   const {harbor}=await import('/tests/helpers/harbor095.js');
   const {RunController}=await import('/src/game/runController.js');
   const {newProfile}=await import('/src/services/localStore.js');
   const c=harbor({...q.f,RunController,newProfile,current:true});
   if(long){
    const s=c.getState();
    s.eligibility.runOwnUnlocks.push('pack.clauseLink');c._state=s;
    q.f.assignSentence(c,'I give you a book and you give me a book and they give her a book and we give him a good book.');
   }
   const before=c.getState(),attack=q.f.checked(c,{type:'SUBMIT'}).resolution;
   q.show(true,before);q.view.beginPresentation();
   await q.view.imagesReady;await document.fonts.ready;
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const board=q.root.querySelector('.combat-sentence');
   const rows=new Set([...board.querySelectorAll('.word-card')].map(n=>n.offsetTop)).size;
   const v=q.p.createDOMPresentation(q.view.element,{audio:q.audio}),samples=[],fail=[];
   v.onError=e=>fail.push(e.message);
   for(const key of ['begin','onScore','powerCue','charge']){
    const run=v[key];
    v[key]=(...args)=>{
     const value=run(...args);
     if(key==='onScore'&&!args[1].cue.actualDurationMs)return value;
     const e=key==='onScore'?args[0]:null;
     const factor=e?.operation==='MULTIPLY'&&e.after>e.before?'×'+(e.operand.num/e.operand.den):null;
     const b=board.getBoundingClientRect();
     const box=document.querySelector('.score-overlay-number').getBoundingClientRect();
     samples.push({key,factor,dx:Math.abs((box.left+box.right-b.left-b.right)/2),gap:b.top-box.bottom,
      visible:box.width>0&&box.height>0&&box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight,
      label:document.querySelector('.score-overlay-label').textContent,
      delta:document.querySelector('.score-overlay-delta')?.textContent??''});
     return value;
    };
   }
   const outcome=await q.p.playAttack(attack,v,{speed:2});
   q.f.checked(c,{type:'FINISH_PRESENTATION',attackId:attack.attackId});
   return {rows,status:outcome.status,fail,samples,residual:document.querySelectorAll('.score-overlay').length};
  },long);
  await page.close();
  const maxDx=Math.max(...r.samples.map(s=>s.dx)),gaps=r.samples.map(s=>s.gap);
  const factors=r.samples.filter(s=>s.label.includes('×')).length;
  console.log(name,{rows:r.rows,beats:r.samples.length,maxDx,gap:[Math.min(...gaps),Math.max(...gaps)],factors,
   increments:r.samples.filter(s=>/\+\d/.test(s.label+s.delta)).length});
  assert.deepEqual([r.status,r.residual,r.fail],['FINISHED',0,[]],name);
  if(long)assert.ok(r.rows>=2,name+' did not exercise the wrapped board');
  for(const key of ['begin','onScore','powerCue','charge'])assert.ok(r.samples.some(s=>s.key===key),name+' '+key);
  assert.ok(factors>=2,name+' missing multipliers');
  for(const rune of ['토파즈','다이아몬드']){
   assert.ok(r.samples.some(s=>s.factor&&s.label.includes(rune)&&s.label.includes(s.factor)),name+' '+rune);
  }
  for(const s of r.samples){
   if(!s.visible||(s.factor&&!s.label.includes(s.factor))||/\+\d/.test(s.label+s.delta)||(!touch&&(s.dx>2||s.gap< -1||s.gap>85)))
    errors.push(name+' '+JSON.stringify(s));
  }
 }
 assert.deepEqual(errors.slice(0,5),[]);
}finally{await browser.close();await server.close();}
