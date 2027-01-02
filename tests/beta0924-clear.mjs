// Browser controller replay of legal commands. No external connections or fixture scores.
// Run after beta0921-cutover.mjs. Argument: school-7-1.json from the 0.9.23 command audit.
import {chromium,expect} from '@playwright/test';
import {createServer} from 'vite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const inputs=readFileSync(process.argv[2],'utf8');
const hosts={auth:process.env.FIREBASE_AUTH_EMULATOR_HOST,firestore:process.env.FIRESTORE_EMULATOR_HOST};
for(const host of Object.values(hosts))assert.match(host,/^(127\.0\.0\.1|localhost):\d+$/);
Object.assign(process.env,{VITE_HALL_FIRESTORE_ENABLED:'true',VITE_FIREBASE_PROJECT_ID:'demo-syntax-atlas',
 VITE_FIREBASE_APP_ID:'demo',VITE_FIREBASE_API_KEY:'demo',VITE_FIREBASE_AUTH_DOMAIN:'localhost'});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 p.setDefaultTimeout(45000);
 const requests=[],errors=[],writes=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(emulatorHosts=>{globalThis.__FIREBASE_DEFAULTS__={emulatorHosts};},hosts);
 await p.route('**/*',r=>{
  const req=r.request(),url=new URL(req.url());
  if(Object.values(hosts).includes(url.host)&&url.protocol==='http:'){
   requests.push(url.host);
   if(url.pathname.endsWith('/documents:commit')&&req.method()==='POST'){
    for(const w of req.postDataJSON().writes)if(w.update?.name.includes('/syntaxAtlasHallV2/board/entries/'))writes.push(w.update.fields);
   }
   return r.continue();
  }
  return url.origin===new URL(base).origin?r.continue():r.abort();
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
  window.play=async commands=>{
   if(navigator.onLine)throw Error('Expected offline');
   const c=new RunController({profile});
   const send=x=>{const result=c.dispatch(x);if(!result.ok)throw Error(x.type+': '+result.message);};
   send({type:'NEW_RUN',config:{starterDeckId:'traveler',seed:'school-7',difficulty:1,vocabularyMode:'BEGINNER'}});
   const hall=new UnifiedHall({store,transport:createUnifiedTransport()});
   const participate=await hall.begin(profile.playerId,c.getState(),{newProfile:true,nickname:profile.displayName});
   const steps=JSON.parse(commands.replaceAll('__RUN__',c.getState().runId));
   for(const step of steps)send(step);
   const final=c.getState();
   await hall.capture(final,c.getProfile(),{participate});
   await hall.flush();
   const check=await store.getCompletedReturn();
   return [check?.run?.status,check?.run?.progress.battleNumber,check?.run?.clearKind,
    (await hall.getStatus({playerId:profile.playerId})).state,steps.filter(s=>s.type==='SUBMIT').length];
  };
 });
 await p.context().setOffline(true);
 const result=await p.evaluate(inputs=>window.play(inputs),inputs);
 assert.deepEqual(result,['CONTENT_COMPLETE',50,'FINAL_CLEAR','PENDING',73]);
 assert.equal(requests.length,0);
 console.log('PASS offline school-7',result);
 // Allow emulator access again. Check the automatic upload before opening
 // a fresh document on the game's persisted completion pointer.
 await p.context().setOffline(false);
 await expect.poll(()=>writes.length,{timeout:60000}).toBe(1);
 assert.equal(writes[0].clearedBattles.integerValue,'50');
 assert.equal(writes[0].nickname.stringValue,'구름7');
 await p.goto(base+'?resume#game');
 await p.locator('.finale-clear').waitFor();
 await expect(p.locator('.finale-registration-status')).toContainText('랭킹에 등록됐어요.');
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
 assert.equal(writes.length,1);
 assert.deepEqual(errors,[]);
 console.log('PASS one authenticated submission on return, restored result, replay, skip, no resubmit');
}finally{await browser.close();await server.close();}
