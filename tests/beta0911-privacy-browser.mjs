/** Isolated Chromium profile and local IndexedDB. No Firebase/network transport. */
import {chromium,expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {SHOP_BEFORE_ENTRY_POLICY} from '../src/game/shopFlow.js';
import {cleanupTemporaryCards} from '../src/game/temporaryCards.js';
import {RunController} from '../src/game/runController.js';
import {bossReward,checked} from './helpers/shop-flow-state.js';
import {assignSentence} from './helpers/waterways-state.js';
import {newProfile} from '../src/services/localStore.js';

const out=process.env.SB_REVIEW_DIR??'.local-validation/beta0911/privacy';
await mkdir(out,{recursive:true});
const server=await createServer({base:'/',logLevel:'error',server:{watch:null,host:'127.0.0.1',port:5321,hmr:false,strictPort:true}});
await server.listen();
const base='http://127.0.0.1:5321/';
const errors=[];
let browser;
async function setup(id,options={}){
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(20000);
 page.setDefaultNavigationTimeout(60000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin!==new URL(base).origin)return route.abort();
  if(url.pathname==='/src/services/firestoreHallTransport.js')return route.fulfill({
   contentType:'text/javascript',
   body:`export function createFirestoreHallTransport(){
    window.calls={auth:0,cut:0,submit:0};
    return {configured:true,getUid:async()=>{calls.auth++;return 'offline-test'},
     readCut:async()=>{calls.cut++;if(window.hold)await new Promise(r=>window.release=r);return null},
     submit:async()=>{calls.submit++;return {status:'REGISTERED'}}};
   }`
  });
  return route.continue();
 });
 await page.goto(base+(id==='P18'?'?debug=1':'')+'#lobby',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#start-run');
 await page.evaluate(async ({id,privateRun=false,current=true,damage,fixture})=>{
   const {LocalStore,newProfile}=await import('/src/services/localStore.js');
   const {registry}=await import('/src/data/language/index.js');
   const {RunController}=await import('/src/game/runController.js');
   const {HallOfFameService}=await import('/src/services/hallOfFame.js');
   const store=await new LocalStore({registry}).init();
   const hall=new HallOfFameService({store});
   const profile=newProfile(id),{playerId}=profile;
   profile.guidedTutorialCompletedVersion='0.2.1';
   Object.assign(profile.settings,{muted:true,effectsOff:true,speed:2});
   await store.saveProfile(profile);
   await hall.setParticipation(playerId,!privateRun);
   const c=new RunController({profile});
   for(const cmd of [{type:'NEW_RUN',playerId,config:{seed:'school-7'},profile},{type:'START_BATTLE'}]){
     const r=c.dispatch(cmd);if(!r.ok)throw Error(r.message);
   }
   const state=fixture??c.getState();
   const manual=await store.saveRun(playerId,1,state,null,{localOnly:privateRun});
   const recent=await store.writeProgress(playerId,null,state,{localOnly:privateRun});
   if(damage==='corrupt'){
     recent.revision++;
     await store._transaction('slots','readwrite',s=>s.put(recent));
   }
   await hall.setParticipation(playerId,current);
   store.db.close();
 },{id,...options});
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForSelector(options.damage==='corrupt'?'#retry-progress':'#continue-run:enabled');
 await page.evaluate(async()=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const {HallOfFameService}=await import('/src/services/hallOfFame.js');
  const store=await new LocalStore({registry}).init();
  const [profile]=await store.listProfiles(),{playerId}=profile;
  const hall=new HallOfFameService({store});
  window.qa={store,hall,profile,playerId,manual:()=>store.loadRun(playerId,1),recent:()=>store.recentProgress(playerId)};
 });
 return page;
}
async function enter(page,manual){
 if(manual){
   await page.locator('#load-run').tap();
   await page.getByRole('button',{name:'슬롯 1 불러오기'}).tap();
 }else await page.locator('#continue-run').tap();
 await page.locator('.prepare-button').waitFor();
}
async function end(page){
 for(let i=0;i<6;i++)await page.locator('.prepare-button').tap();
 await page.locator('dialog[open]').getByRole('button',{name:'턴 넘기기',exact:true}).tap();
 await page.waitForFunction(async()=> (await qa.store.deviceSnapshot(qa.playerId)).rows.length>0);
}
async function privacy(id,options){
 const page=await setup(id,options);
 try{
   await enter(page,options.manual);
   await end(page);
   if(options.publicRun)await page.waitForFunction(()=>calls.submit===1);
   const actual=await page.evaluate(async()=>{
    const s=await qa.store.getHallState();
    return {device:(await qa.store.deviceSnapshot(qa.playerId)).rows.length,
      pending:Object.keys(s.pending).length,...calls};
   });
   assert.equal(actual.device,1);
   assert.equal(actual.submit,options.publicRun?1:0);
   if(!options.publicRun){assert.equal(actual.pending,0);assert.equal(actual.auth,0);}
   console.log(id,options.manual?'manual':'recent',actual);
 }catch(error){console.log(id,(await page.locator('body').innerText()).slice(-420),errors);throw error;}
 finally{await page.close();}
}
async function matrix(page){
 const rows=await page.evaluate(async()=>{
  const {RunController}=await import('/src/game/runController.js');
  const {newProfile}=await import('/src/services/localStore.js');
  const {HallOfFameService}=await import('/src/services/hallOfFame.js');
  const {store}=qa;
  const rows=[];
  for(const [id,manual,privateRun=false,current=true,damage] of [
   ['S01',true,true],['S02',false,true],['S03',true,true,false],['S04',true],['S05',false],
   ['S06',true,false,false],['S06',false,false,false],['S07',true,false,true,'legacy'],
   ['S08',true,false,true,'string'],['S08',false,false,true,'conflict'],['S09',true,true],
   ['S10',true],['S11',false],['S13',true],['S14',true]
  ]){
   let submits=0;
   const transport={configured:true,getUid:async()=>'offline-test',readCut:async()=>{
    if(id==='S11'){
      await hall.setParticipation(playerId,false);
      await hall.setParticipation(playerId,true);
    }
    return null;
   },submit:async()=>{submits++;return {status:'REGISTERED'};}};
   const hall=new HallOfFameService({store,transport}),profile=newProfile(id),{playerId}=profile;
   profile.guidedTutorialCompletedVersion='0.2.1';
   await store.saveProfile(profile);
   await hall.setParticipation(playerId,!privateRun);
   const c=new RunController({profile});
   const dispatch=command=>{const r=c.dispatch(command);if(!r.ok)throw Error(r.message)};
   dispatch({type:'NEW_RUN',playerId,config:{seed:'privacy-'+id},profile});dispatch({type:'START_BATTLE'});
   const state=c.getState();
   let row=manual?await store.saveRun(playerId,1,state,null,{localOnly:privateRun}):await store.writeProgress(playerId,null,state,{localOnly:privateRun});
   if(damage){
    if(damage==='legacy'){delete row.localOnly;delete row.consent;}
    if(damage==='conflict')row.consent.playerId='other';
    if(damage==='string')row.localOnly='false';
    await store._transaction('slots','readwrite',s=>s.put(row));
   }
   if(id==='S09'){
    const loaded=await store.loadRun(playerId,1);
    await store.writeProgress(playerId,null,loaded,{localOnly:store.privateRun(playerId,loaded)});
    const changed=await store.recentProgress(playerId);
    await store.saveRun(playerId,1,changed.run,row,{localOnly:changed.localOnly});
   }
   await hall.setParticipation(playerId,current);
   const slot=manual?null:await store.recentProgress(playerId);
   const run=manual?await store.loadRun(playerId,1):slot.run;
   const restricted=manual?store.privateRun(playerId,run):(await store.writeProgress(playerId,slot,run,{claim:true})).localOnly;
   dispatch({type:'RESUME_RUN',state:run});
   for(let t=0;t<6;t++)dispatch({type:'PREPARE',confirmed:true});
   const ended=c.getState();
   if(ended.status!=='DEFEAT')throw Error('end');
   const opts={participate:!restricted};
   if(id==='S14')await hall.capture({...ended,runId:'previous-'+ended.runId},profile,{participate:false});
   if(id==='S10')await hall.capture(ended,profile,{participate:false});
   await Promise.all([hall.capture(ended,profile,{...opts,restored:id==='S10'}),
    id==='S13'&&hall.capture(ended,profile,opts)]);
   const pending=async()=>Object.values((await store.getHallState()).pending).filter(r=>r.playerId===playerId).length;
   const initial=await pending();
   if(id==='S06')await hall.setParticipation(playerId,true);
   if(id==='S09'){
    const offline=new HallOfFameService({store,transport:{...transport,getUid:async()=>{throw Error('offline')}}});
    await offline.flush();
   }
   await hall.flush();await hall.flush();
   const device=(await store.deviceSnapshot(playerId)).rows.filter(row=>row.candidate.runId===ended.runId).length;
   rows.push({id,manual,device,initial,submits,pending:await pending()});
  }
  return rows;
 });
 console.table(rows);
 for(const {id,device,initial,submits,pending} of rows){
  assert.equal(device,1,id);
  assert.equal(initial,Number(['S04','S05','S11','S13'].includes(id)),id);
  assert.equal(submits,Number(['S04','S05','S13'].includes(id)),id);
  assert.equal(pending,0,id);
 }
}
async function lobby(){
 const page=await setup('P14');
 try{
  const tap=s=>page.locator(s).tap();
  const read=()=>page.evaluate(async()=>({recent:await qa.recent(),manual:await qa.manual()}));
  const original=await read();
  for(const [width,height] of [[390,844],[360,800],[844,390],[768,1024],[1024,768],[1366,768],[1920,1080]]){
   await page.setViewportSize({width,height});
   await page.evaluate(async()=>{await document.fonts.ready;});
   await page.waitForTimeout(300);
   const button=page.locator('#continue-run');
   await expect(button).toBeInViewport();
   const layout=await button.evaluate(b=>[b.clientWidth,b.clientHeight,b.scrollHeight,b.getBoundingClientRect().bottom]);
   console.log(width,height,layout);
   assert.ok(layout[2]<=layout[1]+1);
   await page.screenshot({path:out+'/continue-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  const confirm=page.locator('dialog[open]').getByRole('button',{name:'새 원정 시작',exact:true});
  // 0.9.19 shows the matching owner's checkpoint before replacement settings.
  await tap('#new-run-settings');
  assert.deepEqual(await read(),original);
  await tap('#start-run');
  await page.locator('dialog[open]').getByRole('button',{name:'취소',exact:true}).tap();
  assert.deepEqual(await read(),original);
  await page.evaluate(()=>{
   const proto=Object.getPrototypeOf(qa.store),write=proto.writeProgress;
   proto.writeProgress=async function(){proto.writeProgress=write;throw Error('write-failure')};
  });
  await tap('#start-run');await confirm.tap();
  await expect(page.locator('body')).toContainText('write-failure');
  assert.deepEqual(await read(),original);
  await tap('#new-run-settings');
  await tap('#start-run');await confirm.tap();
  await page.waitForFunction(()=>location.hash==='#game');
  const next=await read();
  assert.notEqual(next.recent.runId,original.recent.runId);
  assert.deepEqual(next.manual,original.manual);
  assert.equal(next.recent.localOnly,false);
  console.log('P14 Cancel, write failure, replacement');
  await matrix(page);
 }catch(error){console.log((await page.locator('body').innerText()).slice(-420),errors);throw error;}
 finally{await page.close();}
}
async function lookup(){
 const page=await setup('P15',{damage:'corrupt'});
 try{
  await expect(page.locator('#continue-run')).toBeHidden();
  await expect(page.locator('#load-run')).toBeEnabled();
  await expect(page.locator('#start-run')).toBeDisabled();
  await page.evaluate(async()=>{
   const {newProfile}=await import('/src/services/localStore.js');
   const other=newProfile('other');await qa.store.saveProfile(other);
   const row=(await qa.store._transaction('slots','readonly',s=>s.getAll())).find(r=>r.generation);
   row.revision--;
   await qa.store._transaction('slots','readwrite',s=>s.put(row));
  });
  await page.locator('#retry-progress').tap();
  await expect(page.locator('#continue-run')).toBeEnabled();
  await page.reload({waitUntil:'domcontentloaded'});
  const select=page.getByLabel('로컬 프로필 선택');
  await select.selectOption({label:'P15'});
  await expect(page.locator('#continue-run')).toBeEnabled();
  await page.evaluate(async()=>{
   const {LocalStore}=await import('/src/services/localStore.js');
   const original=LocalStore.prototype.writeProgress;
   LocalStore.prototype.writeProgress=async function(...args){
    LocalStore.prototype.writeProgress=original;
    await new Promise(r=>window.release=r);
    return original.apply(this,args);
   };
  });
  await page.locator('#continue-run').tap();
  await page.waitForFunction(()=>!!window.release);
  await select.selectOption({label:'other'});
  await expect(page.locator('#continue-run')).toBeHidden();
  await page.evaluate(()=>release());
  await page.waitForTimeout(400);
  assert.equal(new URL(page.url()).hash,'#lobby');
  await expect(page.locator('#continue-run')).toBeHidden();
  await expect(page.locator('#start-run')).toBeEnabled();
  console.log('P15 corrupt, retry, stale profile / S12');
 }finally{await page.close();}
}
async function checkpoints(){
 const c=bossReward(3,RunController);
 const reward=c.getState();
 reward.config.shopFlowPolicy=SHOP_BEFORE_ENTRY_POLICY;
 assert.ok(c.restoreRun(reward).ok);
 checked(c,{type:'SKIP_REWARD',offerId:reward.reward.offerId});
 const shop=c.getState();assert.equal(shop.status,'SHOP');
 const journey=bossReward(1,RunController);
 checked(journey,{type:'SKIP_REWARD',offerId:journey.getState().reward.offerId});
 checked(journey,{type:'NEXT_STAGE'});
 checked(journey,{type:'ENTER_STAGE'});
 if(journey.getState().status==='SHOP')checked(journey,{type:'LEAVE_SHOP',shopId:journey.getState().shop.shopId});
 const boss=journey.getState();
 cleanupTemporaryCards(boss);
 boss.progress.roundIndex=3;boss.progress.battleNumber=7;boss.combat=null;
 journey._beginBattle(boss);
 assert.equal(boss.combat.enemyState.bossMechanic.id,'SVOO_VEIL');
 const editor=new RunController({profile:{...newProfile('Forms'),guidedTutorialCompletedVersion:'0.2.1'}});
 checked(editor,{type:'NEW_RUN',config:{seed:'forms0911'}});
 checked(editor,{type:'START_BATTLE'});
 const formIds=['form.be.were','form.be.was','form.like.preposition','form.like.auto','form.she.object'];
 const ids=assignSentence(editor,'Be be like like her.');
 ids.forEach((cardId,i)=>checked(editor,{type:'SET_FORM',cardId,formId:formIds[i]}));
 checked(editor,{type:'CLEAR_SENTENCE'});
 checked(editor,{type:'ADD_CARD',cardId:ids[1]});
 const forms=editor.getState();
 assert.equal(forms.combat.returnedForms.length,4);
 const page=await setup('P18',{fixture:reward});
 try{
  for(const state of [reward,shop,boss,forms]){
    if(state!==reward){
      await page.evaluate(async state=>{
       const {LocalStore}=await import('/src/services/localStore.js');
       const {registry}=await import('/src/data/language/index.js');
       const db=await new LocalStore({registry}).init();
       const [{playerId}]=await db.listProfiles();
       try{
         if(state.combat?.returnedForms){
           await db.saveRun(playerId,2,state);
           state=await db.loadRun(playerId,2);
         }
         await db.writeProgress(playerId,await db.recentProgress(playerId),state);
       }finally{db.db.close();}
      },state);
      await page.reload({waitUntil:'domcontentloaded'});
    }
    await page.locator('#continue-run').tap();
    await page.waitForFunction(()=>location.hash==='#game');
    await page.waitForTimeout(200);
    const after=await page.evaluate(async()=>{
      const {LocalStore}=await import('/src/services/localStore.js');
      const {registry}=await import('/src/data/language/index.js');
      const db=await new LocalStore({registry}).init();
      const [{playerId}]=await db.listProfiles();
      try{return (await db.recentProgress(playerId)).run;}finally{db.db.close();}
    });
    assert.deepEqual(after,JSON.parse(JSON.stringify(state)));
    assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(__SB_DEV__.getState()))),after);
    console.log(state===forms?'P13':'P18',state.status);
    if(state!==forms)await page.evaluate(()=>{location.hash='#lobby'});
  }
 }finally{await page.close();}
}
try{
 browser=await chromium.launch();
 if(!process.argv.includes('--checkpoints')){
  await lobby();
  await lookup();
 }
 await checkpoints();
 if(!process.argv.includes('--lobby'))
 for(const [id,options] of [
  ['S01',{privateRun:true,manual:true}],
  ['S04',{manual:true,publicRun:true}]
 ])await privacy(id,options);
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close();}
