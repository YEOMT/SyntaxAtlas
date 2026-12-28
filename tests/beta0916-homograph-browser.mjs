// Compare the two visible "found" choices, not a text fixture's implicit form.
// First-battle hand, rune order and levels assigned as in QA/focus/check.mjs.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const out='.local-validation/beta0916/homograph';
// The pack uses a legacy adjective. Also exercise a sentence made
// entirely from vocabulary still available in new expeditions.
const cases=[
 {text:'I have found working with children interesting',words:['i','have','find','work','with','child','interesting'],
  forms:[[3,'form.work.ing'],[5,'form.child.plural']],legacy:true},
 {text:'I have found reading books useful',words:['i','have','find','read','book','useful'],
  forms:[[3,'form.read.ing'],[4,'form.book.plural']],legacy:false}
];
await mkdir(out,{recursive:true});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
let browser;
try{
 browser=await chromium.launch();
 for(const [width,height,touch] of [[1366,768,false],[390,844,true]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base,{timeout:180000});
  await page.locator('#start-run').waitFor({timeout:90000});
  await page.evaluate(mountCombatQA);
  await page.evaluate(async()=>{
   const {RunController}=await import('/src/game/runController.js');
   const {newProfile}=await import('/src/services/localStore.js');
   const {GUIDED_VERSION}=await import('/src/game/guidedTutorial.js');
   const {submissionRegistry}=await import('/src/data/language/index.js');
   await document.fonts.ready;
   const {vocabularySupplyAllowed,hasVocabulary019}=await import('/src/data/vocabularyPolicy.js');
   q.assign=({difficulty,words,legacy})=>{
    q.c=new RunController({profile:{...newProfile('UI QA'),guidedTutorialCompletedVersion:GUIDED_VERSION,
     firstRuneIntroSeen:true,storyClearCount:1,difficulty2Unlocked:true,finalClearIds:['qa.final']}});
    q.f.checked(q.c,{type:'NEW_RUN',config:{seed:'qa-activity-916',difficulty,vocabularyMode:'FREE',starterDeckId:'traveler'}});
    q.f.checked(q.c,{type:'START_BATTLE'});
    const state=q.c.getState(),{handIds,drawIds}=state.combat;
    if(state.config.difficulty!==difficulty)throw Error('Difficulty mismatch');
    const order=difficulty===1?['gerund','svoo','svoc']:['svoc','svoo','gerund'];
    state.runes.orderedInstanceIds=order.map(id=>{
     const instanceId='qa.'+id;
     state.runes.instances[instanceId]={instanceId,runeId:'rune.'+id,level:1};
     return instanceId;
    });
    const registry=submissionRegistry(state);
    if(!hasVocabulary019(state))throw Error('Missing current vocabulary policy');
    const excluded=words.filter(w=>!vocabularySupplyAllowed('card.'+w,state));
    if(excluded.join(',')!==(legacy?'interesting':''))throw Error('Supply mismatch');
    const ids=[...handIds,...drawIds].slice(0,words.length);
    for(const [i,id] of ids.entries()){
     const def=registry.cardById['card.'+words[i]];
     if(!def?.runtimeReady)throw Error('Missing playable card '+words[i]);
     state.cardInstances[id].cardDefId=def.id;
    }
    q.c._state=state;q.f.assignPiles(q.c,{hand:ids});
    q.resolution=null;q.show();
   };
  });
  const press=l=>touch?l.tap():l.click();
  const board=page.locator('.combat-sentence .word-card');
  const choice=id=>page.locator('dialog[open] [data-form-id="'+id+'"]');
  for(const scenario of cases)for(const difficulty of [1,2])for(const kind of ['past','pp']){
   await page.evaluate(options=>q.assign(options),{difficulty,...scenario});
   const form='form.find.'+kind;
   for(let i=0;i<scenario.words.length;i++){
    await press(page.locator('.hand-cards>.word-card:not([hidden]) .card-body').first());
    await board.nth(i).waitFor();
   }
   for(const [index,id] of [[2,form],...scenario.forms]){
    await press(board.nth(index).locator('.form-button'));
    if(index===2){
     const labels=await Promise.all(['past','pp'].map(t=>choice('form.find.'+t).innerText()));
     assert.match(labels[0],/found\s+과거/);
     assert.doesNotMatch(labels[0],/분사/);
     assert.match(labels[1],/found\s+과거분사/);
     if(scenario.legacy&&kind==='past'&&difficulty===1)await page.screenshot({path:out+'/'+width+'-choices.png'});
    }
    await press(choice(id));
    await page.waitForFunction(([i,expected])=>q.c.getState().combat.sentenceSlots[i].selection?.formId===expected,[index,id]);
   }
   assert.deepEqual(await page.evaluate(()=>q.c.getState().combat.sentenceSlots[2].selection),{formId:form,fixedTense:true});
   await press(page.locator('#attack-submit'));
   await page.waitForFunction(()=>q.resolution&&!q.presenting);
   const result=await page.evaluate(()=>{
    const r=q.resolution,t=r.sentenceSnapshot.orderedTokens;
    return {sentence:t.map(x=>x.surface).join(' '),form:t[2].selectionId,fixed:t[2].fixedTense,
     grade:r.credit.grade,power:r.finalPower,frame:r.analysis.mainFrameId,
     issues:r.analysis.issues.map(i=>[i.code,i.cardIds.map(id=>t.findIndex(x=>x.cardInstanceId===id))]),
     runes:r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId)};
   });
   console.log(width,difficulty,JSON.stringify(result));
   assert.equal(result.sentence,scenario.text);
   assert.equal(result.form,form);
   assert.equal(result.fixed,true);
   assert.equal(result.grade,kind==='past'?'MINOR':'FULL');
   assert.deepEqual(result.issues,kind==='past'?[['AUXILIARY_FORM_REQUIRED',[2]]]:[]);
   assert.equal(result.frame,'frame.svoc');
   assert.ok(result.power>0);
   assert.deepEqual(result.runes,difficulty===1?['rune.gerund','rune.svoc']:['rune.svoc','rune.gerund']);
   assert.deepEqual(errors,[]);
  }
  await page.close();
 }
 console.log('PASS',browser.version());
}finally{
 await browser?.close();
 await server.close();
}
