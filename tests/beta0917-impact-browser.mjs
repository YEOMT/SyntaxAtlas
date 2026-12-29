// Run this file with the checkout under test as the working directory.
// Same 24 cards as the overkill test in the 0.9.17 QA. Recording and
// performance samples are deliberately separate runs.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {installRecorder,record} from './helpers/record912.mjs';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const [dir='.local-validation/beta0917/timing',mode='timing',filter]=process.argv.slice(2);
const out=resolve(dir),baseline=JSON.parse(await readFile('package.json','utf8')).version==='0.90.16';
const server=await createServer({base:'/',root:process.cwd(),logLevel:'error',server:{watch:null,port:0,hmr:false,host:'127.0.0.1'}});
await mkdir(out,{recursive:true});
await server.listen();
const browser=await chromium.launch();
const url=server.resolvedUrls.local[0],detailed=mode!=='timing',clips=mode==='record',errors=[];
const plan=mode==='route'?[[1280,720]]:mode==='timing'?[[1920,1080],[1024,768],[390,844],[844,390]]:
 mode==='record'?[[1920,1080],[390,844],[844,390]]:[[1366,768],[768,1024],[375,667]];
async function play({speed,detailed,scenario}){
 const {harbor}=await import('/tests/helpers/harbor095.js');
 const {RunController}=await import('/src/game/runController.js');
 const {newProfile}=await import('/src/services/localStore.js');
 let c;
 const starter=scenario.startsWith('turn'),moon=scenario==='moon',zero=scenario==='zero';
 if(starter){
  const {snapshotFromText}=await import('/src/engine/grammar/index.js');
  const {gradingRegistry:registry}=await import('/src/data/language/index.js');
  if(scenario==='turn1'){
   q.seeded=new RunController({profile:{...newProfile('Starter QA'),guidedTutorialCompletedVersion:'0.2.1'}});
   q.f.checked(q.seeded,{type:'NEW_RUN',config:{starterDeckId:'traveler',difficulty:1,vocabularyMode:'BEGINNER',seed:'record-917-10'}});
   q.f.checked(q.seeded,{type:'START_BATTLE'});
  }
  c=q.seeded;
  const sentence=scenario==='turn1'?'Run':'Be very nice';
  for(const token of snapshotFromText(sentence,{registry}).orderedTokens){
   const s=c.getState(),cardId=s.combat.handIds.find(id=>s.cardInstances[id].cardDefId===token.cardDefId);
   if(!cardId)throw Error('Missing starter card '+token.surface);
   q.f.checked(c,{type:'ADD_CARD',cardId});q.f.checked(c,{type:'SET_FORM',cardId,formId:token.selectionId});
  }
 }else{
  c=harbor({...q.f,RunController,newProfile,current:true,...(moon?{gear:['moonstone']}:{})});
  const s=c.getState();s.eligibility.runOwnUnlocks.push('pack.clauseLink');c._state=s;
  q.f.assignSentence(c,zero?'I.':moon?'I see him running and you see him smiling.':
   'I give you a book and you give me a book and they give her a book and we give him a good book.');
 }
 const before=c.getState(),a=q.f.checked(c,{type:'SUBMIT'}).resolution;
 q.show(true,before);q.view.beginPresentation();
 await q.view.imagesReady;await document.fonts.ready;
 await q.audio.unlock();q.audio.configure({muted:scenario==='quiet',bgmVolume:0,volume:1});
 await q.audio.prepareBattle(before);
 await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
 const frames=[],marks=[],seen=[],sounds=[],bad=[],lunar=[];
 const now=performance.now(),ms=()=>Math.round(performance.now()-now);
 let phase,raf,peak=0;
 const meter=detailed&&q.audio.context.createAnalyser();
 if(meter){meter.fftSize=4096;q.audio.limiter.connect(meter);}
 const signal=new Float32Array(4096);
 const check=()=>{
  if(meter){
   meter.getFloatTimeDomainData(signal);
   for(const v of signal)peak=Math.max(peak,Math.abs(v));
  }
  if(phase){
   const el=document.querySelector('.score-overlay-number');
   if(!el)return bad.push('no number');
   const box=el.getBoundingClientRect();
   const visible=el.checkVisibility({opacityProperty:true,visibilityProperty:true})&&
    box.width>0&&box.height>0&&box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight;
   const label=document.querySelector('.score-overlay-label').textContent;
   const bits=document.querySelectorAll('.combat-impact-particle').length;
   if((scenario==='static'||scenario==='quiet'||zero)&&bits)bad.push('particles in quiet mode');
   if(scenario==='limited'&&bits>12)bad.push('particle budget');
   const text=el.textContent;
   frames.push({ms:ms(),phase,text,label,visible,x:Math.round(box.x),y:Math.round(box.y)});
  }
  raf=requestAnimationFrame(check);
 };
 const audio=new Proxy(q.audio,{get(t,k){
  const method=t[k];return typeof method!=='function'?method:(...args)=>{
   if(['playImpact','playRelease','playPowerCue'].includes(k))sounds.push({key:k,ms:ms()});
   return method.apply(t,args);
  };
 }});
 const view=q.p.createDOMPresentation(q.view.element,{audio});
 view.onError=e=>bad.push(e.message);
 const score=view.onScore;
 view.onScore=(e,ctx)=>{
  score(e,ctx);seen.push(e.eventId);
  if(e.sourceId==='rune.moonstone')lunar.push([e.highlightCardIds,document.querySelector('.score-overlay-label').textContent]);
 };
 for(const name of ['setPower','powerCue','charge','lunge','impact','recoil','finish']){
  const orig=view[name];
  view[name]=(...args)=>{
   phase=name==='finish'?null:name;
   marks.push([name,ms()]);
   return orig.apply(view,args);
  };
 }
 window.pulses=[];
 Object.defineProperty(navigator,'vibrate',{configurable:true,value:v=>{if(v)window.pulses.push({v,ms:ms()});return true}});
 if(detailed)raf=requestAnimationFrame(check);
 const t=performance.now();
 const run=await q.p.playAttack(a,view,{speed,liveAttack:true,effectsOff:scenario==='static',reducedMotion:scenario==='quiet',lowBudget:scenario==='limited'});
 const elapsed=Math.round(performance.now()-t);
 cancelAnimationFrame(raf);
 if(meter)q.audio.limiter.disconnect(meter);
 const done={type:'FINISH_PRESENTATION',attackId:a.attackId};
 q.f.checked(c,done);
 const end=c.getState();
 if(c.dispatch(done).ok||end.stats.attacks!==before.stats.attacks+1||end.stats.totalActualDamage-before.stats.totalActualDamage!==a.actualHpLoss)bad.push('settlement');
 if(JSON.stringify(seen)!==JSON.stringify(a.scoreTimeline.map(e=>e.eventId)))bad.push('event sequence');
 if(document.querySelector('.score-overlay,.combat-impact-stage,.combat-impact-scenery-layer,.attack-overlay'))bad.push('residual');
 if(starter&&scenario==='turn1')q.show(false,end);
 return {lunar,endStatus:end.status,status:run.status,elapsed,speed,scenario,steps:seen.length,power:a.finalPower,loss:a.actualHpLoss,
  overkill:a.overkill,marks,sounds,vibration:window.pulses,peak,frames,bad};
}
try{
 for(const [width,height] of plan){
  if(filter&&Number(filter)!==width)continue;
  const touch=width!==1920&&width!==1366,name=width+'x'+height;
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  if(clips||mode==='route')await installRecorder(page);
  await page.addInitScript(()=>localStorage.setItem('syntax-atlas.impact-vibration','on'));
  await page.goto(url,{timeout:60000});
  await page.locator('#player-name').click();
  await page.evaluate(mountCombatQA);
  await page.evaluate(async()=>{await q.audio.unlock();q.audio.configure({muted:false,bgmVolume:0,volume:1})});
  const rows=[];
  const route=mode==='route'?['turn1','turn2','moon','zero','limited','quiet']:null;
  const finishRoute=route?await record(page,out+'/starter.webm'):null;
  for(const speed of route?route.map(()=>2):!detailed?[2,2,2,2,2,2]:clips?[2]:[1,1.5,2,2]){
   const scenario=route?.[rows.length]??(!clips&&detailed&&rows.length===3?'static':'hit');
   const finish=clips?await record(page,out+'/'+name+'.webm',{width:Math.min(width,1280)}):null;
   const row=await page.evaluate(play,{speed,detailed,scenario});
   if(finish){await page.waitForTimeout(400);await finish()}
   if(scenario==='turn1')await page.waitForTimeout(480);
   if(scenario==='turn2'){await page.waitForTimeout(400);await finishRoute()}
   rows.push(row);
   await writeFile(out+'/'+name+'.json',JSON.stringify({browser:browser.version(),baseline,name,rows}));
   const {frames,marks,sounds,...show}=row;
   console.log(name,JSON.stringify({...show,frames:frames.length}));
   assert.equal(row.status,'FINISHED');
   if(scenario==='turn1')assert.deepEqual([row.power,row.loss,row.endStatus],[65,65,'BATTLE']);
   else if(scenario==='turn2')assert.deepEqual([row.power,row.loss,row.overkill,row.endStatus],[136,10,126,'REWARD']);
   else if(scenario==='moon'){
    assert.equal(row.lunar.length,2);assert.notDeepEqual(row.lunar[0][0],row.lunar[1][0]);
    for(const [i,[,label]] of row.lunar.entries()){
     assert.ok(label.includes((i+1)+'/2')&&label.includes('×1.3')&&label.includes(i?'smiling':'running'),label);
    }
   }else if(scenario==='zero')assert.deepEqual([row.power,row.loss],[0,0]);
   else assert.deepEqual([row.power,row.loss,row.overkill,row.steps],[5588,620,4968,33]);
   assert.deepEqual(row.bad,[]);
   assert.deepEqual(errors,[]);
   assert.equal(sounds.filter(s=>s.key==='playImpact').length,scenario==='zero'?0:1);
   assert.equal(marks.filter(m=>m[0]==='impact').length,1);
   if(detailed&&!baseline){
    if(scenario==='quiet')assert.equal(row.peak,0);
    else if(scenario!=='zero')assert.ok(peakSafe(row.peak));
    assert.ok(frames.length);
    assert.equal(row.vibration.length,['hit','moon','limited'].includes(scenario)?1:0);
    for(const f of frames){
     assert.ok(f.visible,JSON.stringify(f));
     assert.equal(f.label,'');
     assert.equal(f.text.replaceAll(',',''),String(row.power));
    }
   }
  }
  await page.close();
 }
}finally{await browser.close();await server.close()}
function peakSafe(peak){return peak>.001&&peak<1}
