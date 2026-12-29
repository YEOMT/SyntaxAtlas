// Run beta0917-expedition.mjs first for the actual clear state.
// The word forms and equipment below are assigned for UI testing only.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
import {start,send} from './helpers/starter096.js';

const dir=process.argv[2]??'.local-validation/beta0917';
const clear=JSON.parse(await readFile(dir+'/clear1.json','utf8'));
const losing=start('traveler',{seed:'record-917-10'});
send(losing,'START_BATTLE');
const s=losing.getState();
const run=s.combat.handIds.find(id=>s.cardInstances[id].cardDefId==='card.run');
send(losing,'ADD_CARD',{cardId:run});
send(losing,'FINISH_PRESENTATION',{attackId:send(losing,'SUBMIT').resolution.attackId});
while(losing.getState().status==='BATTLE')send(losing,'PREPARE',{confirmed:true});
const defeat=losing.getState();
assert.equal(defeat.status,'DEFEAT');
assert.equal(defeat.stats.totalPower,65);
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
let browser;
try{
 browser=await chromium.launch();
 for(const [width,height,touch] of [[1280,720,false],[768,1024,true],[1024,768,true],[375,667,true],[390,844,true],[844,390,true]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const press=l=>touch?l.tap():l.click();
  await page.goto(base,{timeout:120000});
  await page.locator('#start-run').waitFor({timeout:90000});
  await page.evaluate(mountCombatQA);
  await page.evaluate(async()=>{
   const {RunController}=await import('/src/game/runController.js');
   const {newProfile}=await import('/src/services/localStore.js');
   const {GUIDED_VERSION}=await import('/src/game/guidedTutorial.js');
   await document.fonts.ready;
   q.assign=()=>{
    q.c=new RunController({profile:{...newProfile('UI QA'),guidedTutorialCompletedVersion:GUIDED_VERSION,firstRuneIntroSeen:true}});
    q.f.checked(q.c,{type:'NEW_RUN',config:{seed:'form-choice-917',vocabularyMode:'FREE'}});
    q.f.checked(q.c,{type:'START_BATTLE'});
    const state=q.c.getState(),{handIds,drawIds}=state.combat;
    state.runes.orderedInstanceIds=['moon','time'];
    state.runes.instances={moon:{instanceId:'moon',runeId:'rune.moonstone',level:2},
     time:{instanceId:'time',runeId:'rune.presentPerfect',level:1}};
    const words=['i','have','read','a','book'];
    const ids=[...handIds,...drawIds].slice(0,words.length);
    words.forEach((word,i)=>state.cardInstances[ids[i]].cardDefId='card.'+word);
    q.c._state=state;q.f.assignPiles(q.c,{hand:ids});
    q.resolution=null;q.show();
   };
   q.assign();
  });
  const modal=page.locator('dialog[open].rune-reader');
  await press(page.locator('.rune-slot .rune-info').first());
  await modal.waitFor({timeout:6000});
  assert.match(await modal.innerText(),/×1.50.*×1.15.*×1.90/s);
  assert.match(await modal.innerText(),/×1.70.*×1.20.*×2.35/s);
  assert.match(await modal.innerText(),/동명사/);
  await page.screenshot({path:dir+'/detail-'+width+'.jpg',quality:83});
  await press(modal.locator('.rune-backward'));
  await page.waitForFunction(()=>q.c.getState().runes.orderedInstanceIds[0]==='time');
  await page.keyboard.press('Escape');
  await modal.waitFor({state:'hidden'});
  const board=page.locator('.combat-sentence .word-card');
  const choice=kind=>page.locator('dialog[open] [data-form-id="form.read.'+kind+'"]');
  for(const kind of ['past','pp']){
   if(kind==='pp')await page.evaluate(()=>q.assign());
   for(let i=0;i<5;i++){
    await press(page.locator('.hand-cards>.word-card:not([hidden]) .card-body').first());
    await board.nth(i).waitFor();
   }
   await press(board.nth(2).locator('.form-button'));
   assert.match(await choice('past').innerText(),/read\s+과거/);
   assert.match(await choice('pp').innerText(),/read\s+과거분사/);
   await press(choice(kind));
   await page.waitForFunction(k=>q.c.getState().combat.sentenceSlots[2].selection.formId==='form.read.'+k,kind);
   await press(page.locator('#attack-submit'));
   await page.waitForFunction(()=>q.resolution&&!q.presenting);
   const result=await page.evaluate(()=>{
    const r=q.resolution;
    return [r.credit.grade,r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),
      r.analysis.issues.map(i=>i.code),r.finalPower===q.c.getState().stats.totalPower];
   });
   assert.deepEqual(result,kind==='past'?['MINOR',[],['AUXILIARY_FORM_REQUIRED'],true]:['FULL',['rune.presentPerfect'],[],true]);
  }
  for(const state of [defeat,clear]){
   const won=state===clear;
   await page.evaluate(async({state,won})=>{
    q.view.cleanup();
    const render=won?(await import('/src/ui/finale.js')).renderFinalClear:(await import('/src/ui/progression.js')).renderResult;
    render(q.root,state,{onLobby(){},onNew(){},onReplayEnding(){}});
   },{state,won});
   const metric=page.locator(won?'.finale-run-summary':'.record-grid');
   await metric.waitFor();
   const text=await metric.innerText();
   assert.match(text,/누적 위력/);
   assert.ok(text.replaceAll(',','').includes(String(state.stats.totalPower)),text);
   const power=page.locator(won?'.finale-best-power':'.record-grid');
   assert.ok((await power.innerText()).replaceAll(',','').includes(String(state.stats.bestAttack)));
   assert.ok(await metric.evaluate(m=>m.scrollWidth<=m.clientWidth+1&&m.getBoundingClientRect().right<=innerWidth+1));
   await page.locator('#app>.scene-backdrop-full[data-ready="true"]').waitFor({state:'attached'});
   await page.evaluate(()=>Promise.all([...document.querySelectorAll('.result-page,.result-page *,#app>.scene-backdrop-full')]
    .flatMap(n=>n.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished))));
   await page.screenshot({path:dir+'/'+state.status+'-'+width+'.jpg',quality:80});
  }
  console.log('PASS',browser.version(),width,height,touch);
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{
 await browser?.close();
 await server.close();
}
