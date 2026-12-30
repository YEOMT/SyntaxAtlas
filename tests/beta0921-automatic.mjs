// A real new expedition through the lobby with an isolated, synthetic public server.
// Only the tutorial-completed local profile is pre-created.
import {chromium,expect} from '@playwright/test';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0];
const browser=await chromium.launch({timeout:180000});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
 p.setDefaultTimeout(60000);
 const errors=[],sent=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.exposeFunction('mockWrite',score=>{sent.push(score);});
 await p.route('**/*',r=>{
  const url=new URL(r.request().url());
  if(url.origin!==new URL(base).origin)return r.abort();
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
 const id=await p.evaluate(async()=>{
  const {LocalStore,newProfile}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init();
  const profile={...newProfile('PRIVATE_TEST'),guidedTutorialCompletedVersion:'0.2.1'};
  await db.saveProfile(profile);db.db.close();
  return profile.playerId;
 });
 await p.reload({timeout:180000});
 await p.getByRole('combobox',{name:'로컬 프로필 선택'}).selectOption(id);
 await expect(p.getByRole('combobox',{name:'로컬 프로필 선택'}).locator('option:checked')).toContainText('PRIVATE_TEST');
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
 await p.waitForFunction(async()=>!!(await window.inspectProgress()).saved?.run?.combat);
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
 await p.context().setOffline(true);
 for(let left=state.saved.run.combat.turnsRemaining;left>1;left--){
  await l('.prepare-button').tap();
  await p.waitForFunction(async n=>(await window.inspectProgress()).saved?.run?.combat?.turnsRemaining===n-1,left);
 }
 await l('.prepare-button').tap();await l('dialog[open] .dialog-footer .primary').tap();
 await l('.defeat-summary').waitFor();
 await p.waitForFunction(async()=>{
  const {saved,local}=await window.inspectProgress();
  return saved?.closed&&!saved.run&&local?.status==='PENDING';
 });
 assert.equal(sent.length,0);
 await p.context().setOffline(false);
 await p.waitForFunction(async()=> (await window.inspectProgress()).local.status==='REGISTERED');
 await p.reload({timeout:180000});await l('#start-run').waitFor();
 assert.equal(sent.length,1);
 assert.deepEqual(Object.keys(sent[0]).sort(),['alias','bestDamage','clearedBattles','difficulty','starterDeckId']);
 assert.equal(sent[0].clearedBattles,0);
 assert.doesNotMatch(JSON.stringify(sent),/PRIVATE/);
 assert.deepEqual(errors,[]);
 console.log('PASS new run, reload + resume, offline loss, auto progress retired, durable queue, one anonymous submission on return and no resubmit at boot');
}finally{await browser.close();await server.close();}
