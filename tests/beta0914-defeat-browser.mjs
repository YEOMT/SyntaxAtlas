// Local IndexedDB only. Reach the final turn through the actual command sequence.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {start,send} from './helpers/starter096.js';

const c=start('traveler',{seed:'review-28'}),profile=c.getProfile();
Object.assign(profile.settings,{muted:true,effectsOff:true,speed:2});
send(c,'START_BATTLE');
const first=c.getState();
for(let i=0;i<5;i++)send(c,'PREPARE');
const last=c.getState();
send(c,'PREPARE',{confirmed:true});
const lost=c.getState();
// Save with a word already on the tray. Editing after manual load would
// intentionally make this the new automatic checkpoint before the defeat.
send(c,'RESUME_RUN',{state:last});
send(c,'ADD_CARD',{cardId:last.combat.handIds[0]});
const ready=c.getState();
assert.equal(lost.status,'DEFEAT');
const other=start('traveler',{seed:'review-28'});
send(other,'START_BATTLE');
const retry=other.getState();
assert.notEqual(retry.runId,last.runId);

const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROME});
async function setup(){
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await page.goto(base);
 await page.locator('#start-run').waitFor();
 return page;
}
async function connect(){
 const {LocalStore}=await import('/src/services/localStore.js');
 const {registry}=await import('/src/data/language/index.js');
 window.openStore=()=>new LocalStore({registry}).init();
 window.db=await openStore();
}
try{
 for(const mode of ['pass','attack','edit']){
  const attack=mode!=='pass';
  const p=await setup();
  await p.evaluate(connect);
  await p.evaluate(async({profile,first,last,retry,attack})=>{
   const id=profile.playerId;
   await db.saveProfile(profile);
   await db.saveRun(id,1,last,null);
   await db.saveRun(id,2,first);
   await db.saveRun(id,3,retry);
   await db.saveRun('other-player',1,first);
   await db.writeProgress(id,null,attack?retry:last);
   db.db.close();
  },{profile,first,last:mode==='attack'?ready:last,retry,attack});
  await p.reload();
  if(attack){
   await p.locator('#load-run').tap();
   await p.getByRole('button',{name:'슬롯 1 불러오기'}).tap();
   if(mode==='edit')await p.locator('.hand-cards .word-card[data-card-id="'+last.combat.handIds[0]+'"] .card-body').tap();
   await p.locator('.combat-sentence .word-card').first().waitFor();
   await p.locator('#attack-submit').tap();
  }else{
   await p.locator('#continue-run').tap();
   await p.locator('.prepare-button').tap();
   await p.locator('dialog[open]').getByRole('button',{name:'턴 넘기기',exact:true}).tap();
  }
  await p.locator('.defeat-summary').waitFor();
  await p.evaluate(connect);
  await p.waitForFunction(async id=>(await db.deviceSnapshot(id)).rows.length===1,profile.playerId);
  const result=await p.evaluate(async({id,last})=>{
   const raw=slot=>db._transaction('slots','readonly',s=>s.get(id+':'+slot));
   const empty=!(await raw(1))&&!(await raw(2));
   const recent=await db.recentProgress(id);
   const tab=await openStore();
   const blocked=async op=>op.then(()=>false,()=>true);
   const stale=await Promise.all([blocked(tab.saveRun(id,1,last)),blocked(tab.saveRun(id,2,last,null)),
    blocked(tab.writeProgress(id,recent,last)),blocked(tab.loadRun(id,1))]);
   const stats=await db.deviceSnapshot(id);
   const record=stats.rows[0].candidate;
   const owner=await db.getProfile(id);
   tab.db.close();
   return {empty,recent:recent.run?.runId??null,stale,closed:recent.closed,record:record.runId,
    other:(await db.loadRun('other-player',1)).runId,retry:(await db.loadRun(id,3)).runId,
    decks:owner.unlockedStarterDeckIds};
  },{id:profile.playerId,last});
  assert.deepEqual(result,{empty:true,recent:mode==='attack'?retry.runId:null,stale:[true,true,true,true],
   closed:mode!=='attack',record:last.runId,other:last.runId,retry:retry.runId,decks:profile.unlockedStarterDeckIds});
  await p.reload();
  await p.locator('#load-run').tap();
  await p.locator('[aria-label="슬롯 3 불러오기"]:enabled').waitFor();
  for(const slot of [1,2,3]){
   const enabled=await p.getByRole('button',{name:'슬롯 '+slot+' 불러오기'}).isEnabled();
   assert.equal(enabled,slot===3);
  }
  console.log('PASS',mode,'history, unrelated saves, stale writes, reload');
  await p.close();
 }
 const page=await setup();
 await page.evaluate(connect);
 const checks=await page.evaluate(async({profile,first,last,lost,retry})=>{
  const {HallOfFameService}=await import('/src/services/hallOfFame.js');
  const id=profile.playerId;
  await db.saveProfile(profile);
  await db.saveRun(id,1,first);
  const oldSlot=(await db.listSlots(id))[0];
  const put=row=>db._transaction('slots','readwrite',s=>s.put(row));
  const marker=await db.writeProgress(id,null,last);
  await db.writeProgress(id,marker,last,{closed:true});
  const retained=(await db.loadRun(id,1)).runId===first.runId;
  // Older builds persisted a terminal device receipt but left the slot intact.
  const hall=new HallOfFameService({store:db});
  await hall.capture(lost,profile,{participate:false});
  const [receipt]=(await db.deviceSnapshot(id)).rows;
  await put({...receipt,candidate:{...receipt.candidate,clearedBattles:50}});
  const victoryKept=(await db.loadRun(id,1)).runId===first.runId;
  await put({...receipt,candidate:{...receipt.candidate,clearedBattles:-1}});
  const malformedKept=(await db.loadRun(id,1)).runId===first.runId;
  await put(receipt);
  const cleaned=(await db.listSlots(id))[0].empty;
  // A pre-upgrade tab knows neither the marker nor the new save guard.
  await put(oldSlot);
  const staleCleaned=(await db.listSlots(id))[0].empty;
  await db.saveRun(id,1,retry,null);
  await db.retireDefeat(id,lost);
  const preserved=(await db.loadRun(id,1)).runId===retry.runId;
  const ordinary=await db.retireDefeat(id,retry).then(()=>false,()=>true);
  db.db.close();
  return {retained,victoryKept,malformedKept,cleaned,staleCleaned,preserved,ordinary};
 },{profile,first,last,lost,retry});
 assert.deepEqual(checks,{retained:true,victoryKept:true,malformedKept:true,cleaned:true,staleCleaned:true,preserved:true,ordinary:true});
 console.log('PASS legacy loss, closed/cleared/malformed records, stale slot reuse and idempotent cleanup');
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
