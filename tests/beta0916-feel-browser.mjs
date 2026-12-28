import {createServer} from 'vite';
import {chromium} from 'playwright';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
import assert from 'node:assert/strict';
const server=await createServer({base:'/',logLevel:'error',server:{port:0,watch:null,hmr:false,host:'127.0.0.1'}});
await server.listen();
const browser=await chromium.launch({executablePath:process.env.CHROME});
const errors=[];
const p=await browser.newPage({viewport:{width:1920,height:1080},serviceWorkers:'block'});
const origin=server.resolvedUrls.local[0];
await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto(origin,{timeout:90000});
 await p.locator('#player-name').click();
 await p.evaluate(mountCombatQA);
 const prepare=()=>p.evaluate(async()=>{
  const {harbor}=await import('/tests/helpers/harbor095.js'),{RunController}=await import('/src/game/runController.js'),{newProfile}=await import('/src/services/localStore.js');
  const c=harbor({...q.f,RunController,newProfile,current:true});
  const s=c.getState();s.eligibility.runOwnUnlocks.push('pack.clauseLink');c._state=s;
  q.f.assignSentence(c,'I give you a book and you give me a book and they give her a book and we give him a good book.');
  const before=c.getState(),t=performance.now();
  const r=q.f.checked(c,{type:'SUBMIT'}).resolution;
  const t2=performance.now();
  q.show(true,before);q.view.beginPresentation();
  await q.view.imagesReady;await document.fonts.ready;
  const t3=performance.now();await q.audio.unlock();q.audio.configure({muted:false,bgmVolume:0,volume:1});
  await q.audio.prepareBattle(before);
  Object.assign(q,{before,r,c});
  return {submit:t2-t,renderLoad:t3-t2,audio:performance.now()-t3};
 });
 for(const mode of ['normal','fast','rotate','hidden','muted','denied']){
  const timing=await prepare();
  const run=p.evaluate(async mode=>{
   const {r,c,before,audio}=q,events=[],sounds=[],contacts=[],bad=[],rects=[];
   const mute=mode==='muted',denied=mode==='denied',hide=mode==='hidden',rotate=mode==='rotate';
   audio.configure({muted:mute});
   // Rejected unlock / missing haptics must not be prerequisites for UI playback.
   if(denied)Object.defineProperty(navigator,'vibrate',{value:undefined,configurable:true});
   const {AudioManager}=await import('/src/services/audio.js');
   const playback=denied?new AudioManager({contextFactory:()=>{throw new DOMException('Autoplay denied','NotAllowedError')}}):audio;
   if(denied&&await playback.unlock())throw new Error('Synthetic audio rejection unexpectedly succeeded');
   const sound=playback.playScoreCue.bind(playback);
   playback.playScoreCue=(event,cue)=>{
    const ok=sound(event,cue);
    if(event.sourceType==='RUNE'&&ok)sounds.push(event.eventId);
    return ok;
   };
   const view=q.p.createDOMPresentation(q.view.element,{audio:playback});
   const {onScore,impact,finish:cleanup,setLocked}=view;
   const finalization={};
   view.finish=(...args)=>{
    const t=performance.now();cleanup(...args);
    finalization.clear=performance.now()-t;
   };
   view.setLocked=locked=>{
    const t=performance.now();setLocked(locked);
    if(!locked)finalization.unlock=performance.now()-t;
   };
   const {scoreOverlayGeometry}=await import('/src/ui/scoreOverlay.js');
   view.onError=e=>bad.push(e.message);
   view.onScore=(e,ctx)=>{
    onScore(e,ctx);
    events.push([e.eventId,e.after]);
    if(ctx.cue.actualDurationMs){
     const b=q.root.querySelector('.combat-sentence').getBoundingClientRect();
     const a=document.querySelector('.score-overlay-number').getBoundingClientRect();
     if(!a.width||!a.height||a.left<0||a.right>innerWidth||a.top<0||a.bottom>innerHeight||Math.abs((rotate?2*scoreOverlayGeometry(q.view.element).x:b.left+b.right)-a.left-a.right)>4)bad.push(e.eventId);
     rects.push([Math.round(a.width),Math.round(a.height)]);
    }
    if(hide&&events.length===5){
     Object.defineProperty(document,'hidden',{value:true,configurable:true});
     document.dispatchEvent(new Event('visibilitychange'));
    }
   };
   view.impact=i=>{contacts.push(!!i.silent);impact(i)};
   const result=await q.p.playAttack(r,view,{speed:mode==='normal'?1:2,reducedMotion:mute,effectsOff:denied});
   if(hide){delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}
   playback.playScoreCue=sound;
   if(denied)delete navigator.vibrate;
   const submitEnd=performance.now();
   const finish={type:'FINISH_PRESENTATION',attackId:r.attackId};
   q.f.checked(c,finish);
   finalization.settle=performance.now()-submitEnd;
   const duplicate=c.dispatch(finish),s=c.getState();
   const expected=r.scoreTimeline.slice(0,hide?5:undefined).map(e=>[e.eventId,e.after]);
   const runes=mute||denied||hide?[]:r.scoreTimeline.filter(e=>e.sourceType==='RUNE').map(e=>e.eventId);
   const clean=!playback.attackSession&&!s.combat?.pendingAttackId&&q.view.element.dataset.presenting==='false'&&
    !document.querySelector('.score-overlay,.attack-overlay,.combo-particle,.rune-fx-node,.combat-impact-stage');
   return {result,finalization,events,sounds,runes,bad,contacts,expected,visible:rects.length,clean,
    single:!duplicate.ok&&s.stats.attacks===before.stats.attacks+1&&s.stats.totalActualDamage-before.stats.totalActualDamage===r.actualHpLoss};
  },mode);
  if(mode==='rotate'){
   await p.locator('.score-overlay-number').waitFor();
   await p.setViewportSize({width:768,height:1024});
  }
  const data=await run;
  if(mode==='rotate')await p.setViewportSize({width:1920,height:1080});
  console.log(mode,JSON.stringify({timing:{...timing,...data.finalization},clean:data.clean,single:data.single,result:data.result,visible:data.visible,sounds:data.sounds.length}));
  assert.ok(Object.values(data.finalization).length===3);
  assert.deepEqual(data.bad,[]);
  assert.deepEqual(data.contacts,[mode==='hidden']);
  assert.deepEqual(data.sounds,data.runes);
  assert.deepEqual(data.events,data.expected);
  assert.equal(data.result.status,mode==='hidden'?'FAST_FORWARDED':'FINISHED');
  assert.equal(data.result.reason,mode==='hidden'?'hidden':null);
  assert.equal(data.result.lastEventId,data.expected.at(-1)[0]);
  assert.ok(data.clean&&data.single&&data.visible>0);
 }
 await p.close();
 // Assigned #3 reward immediately followed by a paid purchase in the same shop.
 const m=await browser.newPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 m.on('pageerror',e=>errors.push(e.message));
 await m.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await m.route('**/setup.html',r=>r.fulfill({body:'<!doctype html><html></html>',contentType:'text/html'}));
 await m.goto(origin+'setup.html');
 await m.evaluate(async()=>{
  const {shop099}=await import('/tests/helpers/shop099.js');
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const c=shop099({reward:true,runes:{svoo:1}});
  const state=c.getState(),profile=c.getProfile();
  state.economy.gold=90;
  const db=await new LocalStore({registry}).init();
  await db.saveProfile(profile);
  await db.writeProgress(profile.playerId,null,state,{localOnly:true});
  db.db.close();
 });
 const tap=s=>m.locator(s).first().tap();
 const pick='dialog[open] [data-rune-id="rune.svoo"] button';
 const stats=()=>m.evaluate(()=>{
  const state=window.__SB_DEV__.getState();
  return [state.runes.instances['assigned.svoo'].level,state.economy.gold];
 });
 await m.goto(origin+'?debug=1');
 await tap('#continue-run');
 await tap(pick);
 await tap('[data-service-kind=RUNE_UPGRADE] button');
 assert.deepEqual(await stats(),[2,90]);
 await tap(pick);
 // rune.svoo is UNCOMMON. The 2→3 service costs 22, versus COMMON jade's 16.
 await tap('#confirm-rune-upgrade');
 await tap('#save-shop');
 await tap('dialog[open] button[aria-label="슬롯 1 저장"]');
 await m.getByText('슬롯 1에 저장했습니다.').first().waitFor();
 assert.deepEqual(await stats(),[3,68]);
 await m.reload();
 await tap('#continue-run');
 await tap('#leave-shop');
 assert.deepEqual(await stats(),[3,68]);
 await tap('dialog[open] button.primary');
 await m.locator('#leave-shop').waitFor({state:'detached'});
 assert.deepEqual(await stats(),[3,68]);
 console.log('375x667 reward → purchase → save → reload → leave',await stats());
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
