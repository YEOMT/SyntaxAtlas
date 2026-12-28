// Play the unedited historical save produced by beta0915-mixed-runes.mjs.
// Uses isolated storage and actual buttons, form selections, turns and reward.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from 'playwright';

const dir=process.argv[2]??'.local-validation/rune0915/mixed';
const {state,profile}=JSON.parse(await readFile(dir+'/runs/old.json','utf8'));
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultNavigationTimeout(90000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await p.goto(base+'?debug=1');
 await p.locator('#start-run').waitFor();
 await p.evaluate(async({profile,state})=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const store=await new LocalStore({registry}).init();
  await store.saveProfile(profile);
  await store.saveRun(profile.playerId,1,state);
  store.db.close();
 },{profile,state});
 await p.reload();
 const current=()=>p.evaluate(()=>window.__SB_DEV__.getState());
 const shot=async name=>{
  await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:dir+'/'+name+'.png'});
 };
 await p.locator('#load-run').click();
 await p.getByRole('button',{name:'슬롯 1 불러오기',exact:true}).click();
 const attack=p.locator('#attack-submit');
 await attack.waitFor();
 const restored=await current();
 assert.deepEqual(restored.stats.history,state.stats.history);
 console.log('Loaded',restored.progress.battleNumber,restored.stats.history.map(x=>x.finalPower));
 const play=async (id,form)=>{
  const selector='[data-card-id="starter.'+id+'"]';
  await p.locator('.hand-cards '+selector+' .card-body').click();
  const card=p.locator('.combat-sentence '+selector);
  await card.waitFor();
  if(form){
   await card.locator('.form-button').click();
   await p.locator('dialog[open] [data-form-id="form.'+form+'"]').click();
   assert.equal(await card.getAttribute('data-form'),'form.'+form);
  }
 };
 await play('09');await play('13','have.past');await play('02','book.plural');
 await shot('submit');
 await attack.click();
 await p.waitForFunction(()=>window.__SB_DEV__.getState()?.stats.history.length===4&&
  window.__SB_DEV__.getState().combat.phase==='EDIT',null,{timeout:45000});
 const mixed=await current(),receipt=mixed.stats.lastAttack;
 assert.deepEqual(mixed.stats.history.slice(1),state.stats.history);
 assert.equal(receipt.finalPower,195);
 assert.deepEqual(receipt.scoreTimeline.filter(e=>e.sourceType==='RUNE').map(e=>[e.before,e.after]),[[126,156]]);
 assert.equal(mixed.combat.enemyState.hp,97);
 console.log('Mixed history',mixed.stats.history.map(x=>x.finalPower));
 await p.getByRole('button',{name:'기록',exact:true}).first().click();
 const first=p.locator('dialog[open] details.dictionary-entry').first();
 await first.locator('summary').first().click();
 assert.match(await first.innerText(),/화석/);
 await shot('history');
 await p.reload();
 await p.locator('#continue-run').click();
 await attack.waitFor();
 assert.deepEqual((await current()).stats.history,mixed.stats.history);
 await play('24');await play('01');await play('15','see.past');await play('03','game.plural');
 await attack.click();
 await p.waitForFunction(()=>window.__SB_DEV__.getState()?.status==='REWARD',null,{timeout:45000});
 const won=await current();
 assert.deepEqual(won.stats.history.slice(1),mixed.stats.history);
 assert.equal(won.progress.battleNumber,3);
 assert.equal(won.combat.enemyState.hp,0);
 assert.ok(won.reward.offerId);
 assert.deepEqual(errors,[]);
 console.log('Resumed mixed autosave to reward',won.stats.lastAttack.finalPower);
}finally{await browser.close();await server.close()}
