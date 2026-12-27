// Separate from timing runs. Exercise owned FX during rapid view disposal,
// settings changes, a paused attack, orientation changes and a long sentence.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const server=await createServer({base:'/',logLevel:'error',server:{port:5396,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5396/',{timeout:180000});
 await p.locator('#player-name').tap();
 await p.evaluate(mountCombatQA);
 await p.evaluate(async()=>{
  const {harbor}=await import('/tests/helpers/harbor095.js');
  const {shop099}=await import('/tests/helpers/shop099.js');
  const {RunController}=await import('/src/game/runController.js');
  const {newProfile}=await import('/src/services/localStore.js');
  const {renderCombat}=await import('/src/ui/combat.js');
  const {renderShop}=await import('/src/ui/shop.js');
  const {renderReward}=await import('/src/ui/progression.js');
  const {stopRewardMotion,prepareReward}=await import('/src/ui/rewardMotion.js');
  const {AudioManager}=await import('/src/services/audio.js');
  const {assignSentence,checked}=q.f;
  q.audio.configure({muted:true});
  const audio=q.sound=new AudioManager();
  if(!await audio.unlock())throw Error('gesture');
  const release=audio.installLifecycle();
  const root=q.root;
  q.view.cleanup();
  q.view=null;
  q.closed=[];
  const shop=shop099().getState();
  const trial=harbor({RunController,newProfile,...q.f,current:true});
  const initial=trial.getState();
  const profile=trial.getProfile();
  await audio.prepareBattle(initial);prepareReward(audio);
  const settle=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const clean=()=>{
   stopRewardMotion();
   document.querySelectorAll('dialog').forEach(n=>n.close());
   q.stop?.();q.stop=null;
   if(root.firstElementChild)q.closed.push(new WeakRef(root.firstElementChild));
   root.replaceChildren();
  };
  q.next=async(i)=>{
   clean();
   const c=new RunController({profile});
   // Copy the exact pre-submit state, including card and rune instance IDs.
   c._state=structuredClone(initial);
   if(i===4)c._state.runes.orderedInstanceIds.reverse();
   if(i===5){
    assignSentence(c,'I give you a book and you give me a book and they give her a book and we give him a good book.');
    c._state.eligibility.runOwnUnlocks.push('pack.clauseLink');
   }
   if(i===8){
    const state=c.getState();
    // Comma is available from battle 15. Use an encounter without temporary
    // supplies so the assigned display hand never displaces a frost copy.
    state.progress={stageId:'stage.05',roundIndex:0,battleNumber:18,contentBoundary:null};
    state.combat=null;c._beginBattle(state);c._state=state;
    const ids=assignSentence(c,'Seeing you I smiled.');
    checked(c,{type:'SET_COMMA',afterCardInstanceId:ids[1]});
   }
   const before=c.getState(),calls=[],groups=[],fx=[];
   const options={speed:2,lowBudget:true,effectsOff:i===2,reducedMotion:i===3};
   audio.configure({muted:i===1});
   await audio.prepareBattle(before);
   prepareReward(audio);
   const original=audio.cue,play=original.bind(audio);
   audio.cue=(id,opts)=>{const ok=play(id,opts);if(ok)calls.push(id);return ok;};
   let pending;
   const v=renderCombat(root,before,{command:cmd=>{if(cmd.type==='SUBMIT')pending=run(cmd);}});
   q.stop=()=>v.cleanup();
   await v.imagesReady;await settle();
   q.result=()=>pending;
   async function run(cmd){
    const r=checked(c,cmd).resolution;
    v.beginPresentation();
    const view=q.p.createDOMPresentation(v.element,{audio});
    view.onError=e=>{throw e};
    const score=view.onScore;
    view.onScore=(e,...a)=>{
     score(e,...a);
     if(e.sourceId==='COMPLETE_SENTENCE')fx.push(document.querySelectorAll('.completion-stitch').length);
     if(e.phase==='MAIN_FRAME')groups.push(...Array.from(root.querySelectorAll('[data-argument-role]')).map(n=>n.dataset.argumentRole));
    };
    const task=q.p.playAttack(r,view,options);
    if(i===6){
     await new Promise(r=>setTimeout(r,390));
     Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));
     await new Promise(r=>setTimeout(r,90));
     if(audio.samples.voices.size)throw Error('audio while hidden');
     delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
    }
    const result=await task;
    checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
    const end=c.getState();
    const verdict={grade:r.analysis.credit.grade,events:r.scoreTimeline.map(e=>[e.sourceId,e.after]),power:r.finalPower,loss:r.actualHpLoss,status:end.status,rng:end.rng,
      boss:end.combat.enemyState.bossMechanic,reward:end.reward,gold:end.economy.gold,deck:end.activeCardIds};
    clean();
    if(end.reward)q.stop=renderReward(root,end,{command:()=>{},audio,settings:options,fresh:true});
    await settle();clean();
    q.stop=renderShop(root,structuredClone(shop),{command:()=>{},audio});
    await settle();clean();await settle();
    audio.cue=original;
    return {verdict,groups,calls,fx,played:result.status,reason:result.reason,voices:audio.samples.voices.size+audio.voices.size,
      leaks:document.querySelectorAll('.completion-stitch,.sentence-spark,.combat-impact-stage,.combo-particle,.reward-flight,.rune-fx-node,dialog[open]').length};
   }
  };
  q.nextShop=()=>{q.stop=renderShop(root,structuredClone(shop),{command:()=>{},audio,onDictionary:()=>{q.dictionary=true;}});};
  q.closeAudio=()=>{clean();release();audio.stopAll();};
 });
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:2});
 const counts=[];
 let expected;
 for(let i=0;i<10;i++){
  await p.setViewportSize(i%2?{width:844,height:390}:{width:390,height:844});
  await p.evaluate(i=>q.next(i),i);
  await p.locator('#attack-submit').tap();
  const row=await p.evaluate(async()=>{const row=await q.result();q.result=null;return row;});
  assert.ok(row);console.log(i,row.played,row.verdict.grade,row.fx,row.groups,row.calls.join(' '),row.leaks,row.voices);
  if(i===6){assert.equal(row.played,'FAST_FORWARDED');assert.equal(row.reason,'hidden');assert.equal(row.calls.includes('strike'),false);}
  else assert.equal(row.played,'FINISHED');
  assert.equal(row.voices+row.leaks,0);
  if(i===0)expected=row.verdict;
  if(![4,5,8].includes(i))assert.deepEqual(row.verdict,expected);
  if(i===4)assert.ok(row.calls.indexOf('diamond')>=0&&row.calls.indexOf('diamond')<row.calls.indexOf('topaz'));
  if(i===1)assert.deepEqual(row.calls,[]);
  if(i===6)continue;
  assert.equal(row.verdict.grade,'FULL');
  if(i!==5&&i!==8)assert.deepEqual(row.groups,['IO','DO','DO']);
  if(i===2||i===3)assert.deepEqual(row.fx,[0]);else assert.ok(row.fx.length===1&&row.fx[0]>0);
  if(i!==1)assert.equal(row.calls.filter(id=>id==='full_lock').length,1);
  if(i===1||i===7||i===9){
   await cdp.send('HeapProfiler.collectGarbage');
   console.log('retained views',await p.evaluate(()=>q.closed.filter(r=>r.deref()).length));
   counts.push(await cdp.send('Memory.getDOMCounters'));
  }
 }
 console.log(counts);
 // Blink's last actionable tap target survives until a different control
 // is tapped. Keep the new shop mounted while probing all previous views.
 await p.evaluate(()=>q.nextShop());
 await p.getByRole('button',{name:'사전',exact:true}).tap();
 assert.equal(await p.evaluate(()=>q.dictionary),true);
 await p.waitForTimeout(700);
 await cdp.send('HeapProfiler.collectGarbage');
 const remaining=await p.evaluate(()=>q.closed.map(r=>r.deref()?.className).filter(n=>n!=null));
 console.log('remaining',remaining,await cdp.send('Memory.getDOMCounters'));
 assert.deepEqual(remaining,[]);
 await p.evaluate(()=>q.closeAudio());
 assert.ok(counts[2].jsEventListeners<=counts[0].jsEventListeners);
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
