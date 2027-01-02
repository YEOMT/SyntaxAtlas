// A real new expedition through the lobby with an isolated, synthetic public server.
// Only the tutorial-completed local profile is pre-created.
import {chromium,expect} from '@playwright/test';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
// Optional end-to-end mode after beta0921-cutover (empty, active demo board).
const integration=process.argv.includes('--emulator');
const upgrade=process.argv.includes('--upgrade');
if(upgrade)assert(integration);
const hosts={auth:process.env.FIREBASE_AUTH_EMULATOR_HOST,firestore:process.env.FIRESTORE_EMULATOR_HOST};
if(integration){
 for(const host of Object.values(hosts))assert.match(host,/^(127\.0\.0\.1|localhost):\d+$/);
 Object.assign(process.env,{VITE_HALL_FIRESTORE_ENABLED:'true',VITE_FIREBASE_PROJECT_ID:'demo-syntax-atlas',
  VITE_FIREBASE_APP_ID:'demo',VITE_FIREBASE_API_KEY:'demo',VITE_FIREBASE_AUTH_DOMAIN:'localhost'});
}
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0];
const browser=await chromium.launch({timeout:180000});
let legacy;
try{
 if(upgrade)legacy=await (await import('./helpers/hallUpgrade0924.js')).oldHall(hosts.firestore);
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
 p.setDefaultTimeout(60000);
 const errors=[],sent=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));
 if(integration){
  await p.addInitScript(emulatorHosts=>{globalThis.__FIREBASE_DEFAULTS__={emulatorHosts};},hosts);
 }else await p.exposeFunction('mockWrite',score=>{sent.push(score);});
 await p.route('**/*',r=>{
  const url=new URL(r.request().url());
  if(integration && Object.values(hosts).includes(url.host) && url.protocol==='http:'){
   requests.push(url.host);
   if(url.pathname.endsWith('/documents:commit') && r.request().method()==='POST'){
    for(const {update} of r.request().postDataJSON().writes){
     if(update?.name.includes('/syntaxAtlasHallV2/board/entries/'))sent.push(update.fields);
    }
   }
   return r.continue();
  }
  if(url.origin!==new URL(base).origin)return r.abort();
  if(legacy?.sources.has(url.pathname))return r.fulfill({contentType:'text/javascript',body:legacy.sources.get(url.pathname)});
  if(integration)return r.continue();
  if(url.pathname.endsWith('/src/services/unifiedTransport.js'))return r.fulfill({contentType:'text/javascript',body:`
   export const createUnifiedTransport=()=>({configured:true,
    identity:async ({alias,rowKey})=>({alias,rowKey,uid:'PRIVATE_UID'}),
    submit:async (row,{allowed})=>{
     if(!await allowed())throw Error('unexpected submission');
     await window.mockWrite(row);return 'REGISTERED';
    }});
  `});
  return r.continue();
 });
 await p.goto(base+'#lobby',{timeout:180000});
 const l=s=>p.locator(s);
 await l('#start-run').waitFor();
 const id=await p.evaluate(async upgrade=>{
  const {LocalStore,newProfile}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init();
  const profile={...newProfile(upgrade?'바다별7':'PRIVATE_TEST'),guidedTutorialCompletedVersion:'0.2.1'};
  await db.saveProfile(profile);db.db.close();
  return profile.playerId;
 },upgrade);
 await p.reload({timeout:180000});
 await p.getByRole('combobox',{name:'로컬 프로필 선택'}).selectOption(id);
 await expect(p.getByRole('combobox',{name:'로컬 프로필 선택'}).locator('option:checked')).toContainText(upgrade?'바다별7':'PRIVATE_TEST');
 if(upgrade){
  // Confirm in settings first. Opening the online board would bring up
  // Firebase's demo-only footer on top of the first battle controls.
  if(await l('.lobby-settings').isVisible())await l('.lobby-settings').tap();
  else{await l('.lobby-menu').tap();await p.getByRole('button',{name:'설정',exact:true}).last().tap();}
  await expect(l('.edit-public-name input')).toHaveValue('바다별7');
  await p.getByRole('button',{name:'공개 이름 저장'}).tap();
  await p.getByText('새 기록에 사용할 이름을 저장했어요.').waitFor();
  await p.keyboard.press('Escape');
 }
 await l('#start-run').tap();await l('#start-battle').tap();await l('#first-battle-start').tap();
 await l('.prepare-button').waitFor();
 const attachProgress=()=>p.evaluate(async id=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init();
  window.inspectProgress=async()=>{
   const saved=await db.recentProgress(id),local=(await db.getHallState()).public21?.profiles[JSON.stringify(id)];
   return {saved,local};
  };
 },id);
 await attachProgress();
 // Await the resolved IndexedDB predicate, not a truthy Promise object.
 const inspectUntil=(fn,arg)=>expect.poll(()=>p.evaluate(fn,arg),{timeout:60000}).toBe(true);
 await inspectUntil(async()=>!!(await window.inspectProgress()).saved?.run?.combat);
 const state=await p.evaluate(()=>window.inspectProgress());
 assert.equal(state.saved.localOnly,false);
 assert.equal(Object.keys(state.local.starts).length,1);
 // Leave without the game's exit flow and claim the checkpoint in a fresh document.
 await p.reload({timeout:180000});
 await l('#continue-run').tap();await l('.prepare-button').waitFor();
 await attachProgress();
 const restored=await p.evaluate(()=>window.inspectProgress());
 assert.equal(restored.saved.runId,state.saved.runId);
 assert.equal(restored.saved.localOnly,false);
 assert.equal(sent.length,0);
 assert.equal(requests.length,0);
 await p.context().setOffline(true);
 for(let left=state.saved.run.combat.turnsRemaining;left>1;left--){
  await l('.prepare-button').tap();
  await inspectUntil(async n=>(await window.inspectProgress()).saved?.run?.combat?.turnsRemaining===n-1,left);
 }
 await l('.prepare-button').tap();await l('dialog[open] .dialog-footer .primary').tap();
 await l('.defeat-summary').waitFor();
 await inspectUntil(async()=>{
  const {saved,local}=await window.inspectProgress();
  return saved?.closed&&!saved.run&&local?.status==='PENDING';
 });
 assert.equal(sent.length,0);
 assert.equal(requests.length,0);
 await p.context().setOffline(false);
 if(upgrade){
  await inspectUntil(async()=> (await window.inspectProgress()).local.status==='REJECTED');
  const prior=(await p.evaluate(()=>window.inspectProgress())).local;
  assert.equal(prior.pending.score.nickname,'바다별7');
  assert.equal(prior.pending.rejectedCode,undefined);
  assert.equal(sent.length,1);
  console.log('PASS 0.9.23 refused by old V2');
  await legacy.update();
  await p.reload();await attachProgress();
 }
 await inspectUntil(async()=> (await window.inspectProgress()).local.status==='REGISTERED');
 await p.reload({timeout:180000});await l('#start-run').waitFor();
 assert.equal(sent.length,upgrade?2:1);
 if(upgrade){
  assert.deepEqual(sent[0],sent[1]);
  await l('#open-hall-of-fame').tap();
  await expect(l('.hall-entry.hall-own')).toContainText('바다별7');
  await expect(l('.hall-connection')).toHaveText('랭킹에 등록됐어요.');
  assert.equal(sent.length,2);
  console.log('PASS 0.9.24 IndexedDB recovered on restart, no second write');
 }else if(integration){
  assert.deepEqual(Object.keys(sent[0]).sort(),['alias','bestDamage','clearedBattles','difficulty','starterDeckId','tier']);
  assert.equal(sent[0].clearedBattles.integerValue,'0');
  assert.equal(new URL(p.url()).hash,'#game');
  await l('#open-hall-of-fame').tap();
  await p.getByRole('button',{name:'자동 별칭 유지'}).tap();
  await l('.hall-entry.hall-own').waitFor();
  await expect(l('.hall-entry')).toHaveCount(1);
  await expect(l('.hall-entry')).toContainText(sent[0].alias.stringValue);
  assert.equal(sent.length,1);
  await p.keyboard.press('Escape');
  if(await l('.lobby-settings').isVisible())await l('.lobby-settings').tap();
  else{await l('.lobby-menu').tap();await p.getByRole('button',{name:'설정',exact:true}).last().tap();}
  await l('.edit-public-name input').fill('파란새7');
  await p.getByRole('button',{name:'공개 이름 저장'}).tap();
  await expect.poll(()=>sent.length,{timeout:20000}).toBe(2);
  assert.deepEqual(Object.keys(sent[1]),['nickname']);
  await p.keyboard.press('Escape');
  await l('#open-hall-of-fame').tap();
  await expect(l('.hall-entry.hall-own')).toContainText('파란새7',{timeout:15000});
  assert.equal(sent.length,2);
 }else{
  assert.deepEqual(Object.keys(sent[0]).sort(),['alias','bestDamage','clearedBattles','difficulty','starterDeckId']);
  assert.equal(sent[0].clearedBattles,0);
 }
 assert.doesNotMatch(JSON.stringify(sent),/PRIVATE/);
 assert.deepEqual(errors,[]);
 console.log('PASS new run, reload + resume, offline loss, auto progress retired, durable queue, one anonymous submission on return and no resubmit at boot');
}finally{await browser.close();await server.close();if(legacy?.sources.size)await legacy.update();}
