// Exercise the real editor, manual slot and quick resume in an isolated IndexedDB.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {start,send} from './helpers/starter096.js';

const c=start('traveler',{seed:'review-28'}),profile=c.getProfile();
Object.assign(profile.settings,{muted:true,effectsOff:true,speed:2});
send(c,'START_BATTLE');
const first=c.getState();
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROME});
try{
  const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const click=selector=>p.locator(selector).click();
  const named=name=>p.getByRole('button',{name,exact:true}).click();
  const current=()=>p.evaluate(()=>__SB_DEV__.getState());
  const connect=async()=>{
    const {LocalStore}=await import('/src/services/localStore.js');
    const {registry}=await import('/src/data/language/index.js');
    window.db=await new LocalStore({registry}).init();
    window.recent=()=>db.recentProgress(__SB_DEV__.getProfile().playerId);
  };
  await p.goto(base+'?debug=1');
  await p.locator('#start-run').waitFor();
  await p.evaluate(connect);
  await p.evaluate(async({profile,first})=>{
    await db.saveProfile(profile);
    await db.writeProgress(profile.playerId,null,first);
    db.db.close();
  },{profile,first});
  await p.reload();
  await click('#continue-run');
  await p.locator('#attack-submit').waitFor();
  await p.evaluate(connect);
  const generation=()=>p.evaluate(async()=>(await recent()).generation);
  const initial=await generation();
  await click('.hand-cards [data-card-id="starter.12"] .card-body');
  await click('.combat-sentence .form-button');
  await click('dialog[open] [data-form-id="form.be.was"]');
  await click('.combat-sentence .card-body');
  await click('.hand-cards [data-card-id="starter.10"] .card-body');
  await click('#clear-sentence');
  await click('#undo-edit');
  const edited=await current();
  assert.equal(edited.combat.sentenceSlots[0].cardInstanceId,'starter.10');
  assert.deepEqual(edited.combat.returnedForms,[{cardInstanceId:'starter.12',selection:{formId:'form.be.was'}}]);
  await named('저장');
  await named('슬롯 1 저장');
  await p.getByText('슬롯 1에 저장했습니다.',{exact:true}).waitFor();
  assert.equal(await generation(),initial);
  await p.reload();
  await click('#load-run');
  await named('슬롯 1 불러오기');
  await p.locator('.combat-sentence .word-card').waitFor();
  assert.deepEqual(await current(),edited);
  await p.evaluate(connect);
  await click('#clear-sentence');
  assert.equal(await generation(),initial);
  console.log('PASS edits leave recent progress alone, manual slot retains tray and returned forms');

  await click('.hand-cards [data-card-id="starter.12"] .card-select');
  await click('#discard-selected');
  await p.waitForFunction(async()=>(await recent()).run.stats.exchanges===1);
  const exchanged=await current();
  assert.equal(exchanged.combat.turnIndex,1);
  assert.deepEqual((await p.evaluate(()=>recent())).run,exchanged);
  const afterExchange=await generation();
  console.log('PASS spending a discard persists the actual new hand in the same turn');

  // Hold a real checkpoint before it reaches IndexedDB. The next turn must still work.
  const holdNextWrite=()=>p.evaluate(()=>{
    const proto=Object.getPrototypeOf(db),write=proto.writeProgress;
    proto.writeProgress=async function(...args){
      proto.writeProgress=write;
      try{
        await new Promise(resolve=>{window.releaseWrite=resolve;});
        return await write.apply(this,args);
      }finally{window.releaseWrite=null;}
    };
  });
  await holdNextWrite();
  await click('.prepare-button');
  await p.waitForFunction(()=>!!window.releaseWrite);
  await click('.prepare-button:enabled');
  await p.waitForFunction(()=>__SB_DEV__.getState().combat.turnIndex===3);
  assert.equal(await generation(),afterExchange);
  await p.evaluate(()=>releaseWrite());
  await p.waitForFunction(async()=>(await recent()).run.combat.turnIndex===3);
  const committed=await current();
  assert.deepEqual((await p.evaluate(()=>recent())).run,committed);
  await p.reload();
  await click('#continue-run');
  await p.locator('#attack-submit').waitFor();
  assert.deepEqual(await current(),committed);
  console.log('PASS turn proceeds during delayed write and quick resume opens latest committed turn');

  await p.evaluate(connect);
  const beforeTimeout=await generation();
  await holdNextWrite();
  await click('.prepare-button');
  await p.waitForFunction(()=>!!window.releaseWrite);
  await p.locator('#toast').filter({hasText:'최근 진행 저장 실패'}).waitFor({timeout:12000});
  assert.equal(await generation(),beforeTimeout);
  assert.equal((await current()).combat.turnIndex,4);
  await click('.prepare-button:enabled');
  await p.waitForFunction(async()=>(await recent()).run.combat.turnIndex===5);
  const latest=await generation();
  await p.evaluate(()=>releaseWrite());
  await p.waitForFunction(()=>!window.releaseWrite);
  assert.equal(await generation(),latest);
  assert.deepEqual((await p.evaluate(()=>recent())).run,await current());
  assert.deepEqual(errors,[]);
  console.log('PASS timeout preserves prior save, next turn recovers, late write cannot roll back');
}finally{await browser.close();await server.close();}
