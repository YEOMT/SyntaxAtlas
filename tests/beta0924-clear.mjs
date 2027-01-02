// Browser controller replay of legal commands. No external connections or fixture scores.
// Run after beta0921-cutover.mjs. Argument: school-7-1.json from the 0.9.23 command audit.
import {chromium,expect} from '@playwright/test';
import {createServer} from 'vite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const inputs=readFileSync(process.argv[2],'utf8');
const manual=process.argv.includes('--manual');
const retry=process.argv.includes('--retry');
if(retry)assert(manual);
const hosts={auth:process.env.FIREBASE_AUTH_EMULATOR_HOST,firestore:process.env.FIRESTORE_EMULATOR_HOST};
for(const host of Object.values(hosts))assert.match(host,/^(127\.0\.0\.1|localhost):\d+$/);
Object.assign(process.env,{VITE_HALL_FIRESTORE_ENABLED:'true',VITE_FIREBASE_PROJECT_ID:'demo-syntax-atlas',
 VITE_FIREBASE_APP_ID:'demo',VITE_FIREBASE_API_KEY:'demo',VITE_FIREBASE_AUTH_DOMAIN:'localhost'});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],browser=await chromium.launch();
try{
 const legacy=manual?await (await import('./helpers/hallUpgrade0924.js')).oldHall(hosts.firestore):null;
 const p=await browser.newPage({viewport:manual?{width:360,height:740}:{width:820,height:1180},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 p.setDefaultTimeout(45000);
 const requests=[],errors=[],writes=[],transforms=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(emulatorHosts=>{globalThis.__FIREBASE_DEFAULTS__={emulatorHosts};},hosts);
 await p.route('**/*',r=>{
  const req=r.request(),url=new URL(req.url());
  if(Object.values(hosts).includes(url.host)&&url.protocol==='http:'){
   requests.push(url.host);
   if(url.pathname.endsWith('/documents:commit')&&req.method()==='POST'){
    for(const w of req.postDataJSON().writes)if(w.update?.name.includes('/syntaxAtlasHallV2/board/entries/')){
     writes.push(w.update.fields);transforms.push(w.updateTransforms);
    }
   }
   return r.continue();
  }
  if(url.origin!==new URL(base).origin)return r.abort();
  if(legacy?.sources.has(url.pathname))return r.fulfill({contentType:'text/javascript',body:legacy.sources.get(url.pathname)});
  return r.continue();
 });
 await p.goto(base+'#lobby');await p.locator('#start-run').waitFor();
 await p.evaluate(async()=>{
  const {RunController}=await import('/src/game/runController.js');
  const {LocalStore,newProfile}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const {UnifiedHall}=await import('/src/services/unifiedHall.js');
  const {createUnifiedTransport}=await import('/src/services/unifiedTransport.js');
  const store=await new LocalStore({registry}).init();
  const profile={...newProfile('구름7'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true};
  await store.saveProfile(profile);
  window.play=async ({commands,manual})=>{
   if(navigator.onLine)throw Error('Expected offline');
   const c=new RunController({profile});
   const send=x=>{const result=c.dispatch(x);if(!result.ok)throw Error(x.type+': '+result.message);};
   send({type:'NEW_RUN',config:{starterDeckId:'traveler',seed:'school-7',difficulty:1,vocabularyMode:'BEGINNER'}});
   const hall=new UnifiedHall({store,transport:createUnifiedTransport()});
   const participate=await hall.begin(profile.playerId,c.getState(),{newProfile:true,nickname:profile.displayName});
   const steps=JSON.parse(commands.replaceAll('__RUN__',c.getState().runId));
   for(const step of steps)send(step);
   const final=c.getState();
   if(manual){
    await store.saveFinaleClear(c.getProfile(),final.finale.clearRecord);
    const slot=await store.saveRun(profile.playerId,3,final);
    sessionStorage.setItem('test-slot',JSON.stringify(slot));
   }
   await hall.capture(final,c.getProfile(),{participate:manual?false:participate});
   await hall.flush();
   const check=await store.getCompletedReturn();
   return [check?.run?.status,check?.run?.progress.battleNumber,check?.run?.clearKind,
    (await hall.getStatus({playerId:profile.playerId})).state,steps.filter(s=>s.type==='SUBMIT').length];
  };
 });
 await p.context().setOffline(true);
 const result=await p.evaluate(data=>window.play(data),{commands:inputs,manual});
 assert.deepEqual(result,['CONTENT_COMPLETE',50,'FINAL_CLEAR',manual?'LOCAL_ONLY':'PENDING',73]);
 assert.equal(requests.length,0);
 console.log('PASS offline school-7',result);
 // Allow emulator access again. Check the automatic upload before opening
 // a fresh document on the game's persisted completion pointer.
 if(retry)legacy.sources.clear(); // Upgrade app first, keep the old rules for the first attempt.
 else if(legacy)await legacy.update();
 await p.context().setOffline(false);
 if(!manual){
  await expect.poll(()=>writes.length,{timeout:60000}).toBe(1);
  assert.equal(writes[0].clearedBattles.integerValue,'50');
  assert.equal(writes[0].nickname.stringValue,'구름7');
 }
 await p.goto(base+'?resume#game');
 await p.locator('.finale-clear').waitFor();
 await expect(p.locator('.finale-registration-status')).toContainText(manual?'기기에 저장됨':'랭킹에 등록됐어요.');
 const rewards=p.locator('.starter-reveal[open]');
 await rewards.waitFor();
 const unlocked=[];
 for(let i=0;i<4&&await rewards.isVisible();i++){
  const ready=p.locator('.starter-reveal[open][data-step=ready]');
  await ready.waitFor();
  unlocked.push(await ready.getAttribute('data-deck'));
  await ready.locator('.starter-confirm').tap();
  await p.waitForFunction(id=>{
   const next=document.querySelector('.starter-reveal[open]');
   return !next||next.dataset.deck!==id;
  },unlocked.at(-1));
 }
 await rewards.waitFor({state:'detached'});
 console.log('PASS confirmed starter deck unlocks',unlocked);
 await p.locator('#replay-ending').tap();
 await p.locator('#skip-ending').tap();await p.locator('.finale-clear').waitFor();
 if(manual){
  assert.equal(writes.length,0);
  const readSlot=()=>p.evaluate(async()=>{
   const {LocalStore}=await import('/src/services/localStore.js');
   const {registry}=await import('/src/data/language/index.js');
   const store=await new LocalStore({registry}).init();
   const slot=JSON.parse(sessionStorage.getItem('test-slot'));
   const run=await store.loadRun(slot.playerId,3,slot); // includes an exact envelope check
   const row=await store.getDeviceRun(slot.playerId,run.runId);
   const result={power:run.finale.bestAttackSnapshot.finalPower,version:row.appVersion};
   store.db.close();return result;
  });
  const original=await readSlot();
  assert.equal(original.version,'0.90.23');
  await p.locator('#finale-hall-of-fame').tap();
  await p.locator('#hall-device').tap();
  const offer=p.getByRole('button',{name:'공용 랭킹에 등록',exact:true});
  await p.locator('.hall-local-best h3').waitFor();
  await expect(offer).toBeVisible();
  const choice=p.locator('.hall-publish');
  for(const [width,height] of [[1366,768],[820,1180],[844,390],[360,740]]){
   await p.setViewportSize({width,height});
   const press=loc=>width===1366?loc.click():loc.tap();
   await press(offer);
   await expect(choice).toContainText('구름7');
   const buttons=choice.getByRole('button');
   await expect(buttons).toHaveCount(2);
   for(const button of await buttons.all()){
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport({ratio:.95});
    assert(await button.evaluate(n=>n.getBoundingClientRect().height>=44&&n.scrollWidth<=n.clientWidth+1));
   }
   await press(choice.getByText('취소',{exact:true}));
   assert.equal(writes.length,0);
   console.log('PASS manual preview and cancel',width,height);
  }
  // In this isolated browser only, expire the replay pointer to exercise
  // fallback to slot 3. The original independent end receipts remain.
  await p.evaluate(async()=>{
   const {LocalStore}=await import('/src/services/localStore.js');
   const store=await new LocalStore().init();
   const {playerId}=JSON.parse(sessionStorage.getItem('test-slot'));
   await store._transaction('slots','readwrite',s=>s.delete('hall:completed:'+playerId));
   store.db.close();
  });
  await p.context().setOffline(true);
  await offer.tap();
  const confirm=choice.getByText('이 기록 공개',{exact:true});
  await expect(confirm).toBeVisible();
  if(process.env.SB_HALL_CAPTURE)await p.screenshot({path:process.env.SB_HALL_CAPTURE});
  await confirm.tap();
  await expect(choice).toContainText('연결되면 자동으로 등록돼요.');
  assert.equal(writes.length,0);
  await p.context().setOffline(false);
  if(retry){
   await expect(choice).toContainText('기록을 전송하지 못했어요.',{timeout:30000});
   assert.equal(writes.length,1);
   await p.locator('#hall-public').tap();
   await expect(p.locator('.hall-own')).toHaveCount(0);
   await legacy.update();
   await p.getByRole('button',{name:'전송 다시 시도',exact:true}).tap();
   await expect(p.locator('.hall-connection')).toContainText('랭킹에 등록됐어요.',{timeout:30000});
   assert.equal(writes.length,2);
   assert.deepEqual(writes[0],writes[1]);
   await p.locator('#hall-device').tap();
   console.log('PASS first attempt denied by old rules, same record accepted on explicit retry');
  }
  await expect(choice).toContainText('랭킹에 등록됐어요.',{timeout:30000});
  assert.equal(writes[0].bestDamage.integerValue,String(original.power));
  assert.equal(writes[0].nickname.stringValue,'구름7');
  assert.deepEqual(Object.keys(writes[0]).sort(),['alias','bestDamage','clearedBattles','difficulty','nickname','starterDeckId','tier']);
  assert.deepEqual(transforms[0],[{fieldPath:'acceptedAt',setToServerValue:'REQUEST_TIME'}]);
  await p.locator('#hall-public').tap();
  await expect(p.locator('.hall-own .hall-traveler')).toContainText('구름7');
  await expect(p.locator('.hall-own')).toHaveCount(1);
  await expect(p.locator('.hall-own .hall-sentence')).toHaveCount(0);
  await expect(p.locator('.hall-own .wins')).toContainText('완주');
  await expect(p.locator('.hall-own .level')).toHaveText('난이도 1');
  await p.goto(base+'?again#lobby');
  await p.locator('#open-hall-of-fame').tap();
  await expect(p.locator('.hall-own .hall-traveler')).toContainText('구름7');
  await p.locator('#hall-device').tap();
  await p.locator('.hall-local-best h3').waitFor();
  await expect(offer).toHaveCount(0);
  assert.deepEqual(await readSlot(),original);
  console.log('PASS 0.9.23 LOCAL_ONLY, cancel, manual consent offline, slot 3 preserved, restart',original);
 }
 assert.equal(writes.length,retry?2:1);
 assert.deepEqual(errors,[]);
 console.log('PASS one authenticated submission on return, restored result, replay, skip, no resubmit');
}finally{await browser.close();await server.close();}
