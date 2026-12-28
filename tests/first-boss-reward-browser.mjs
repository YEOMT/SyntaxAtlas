// Local IndexedDB, actual command sequences, no assigned inventory or HP.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {start,send} from './helpers/starter096.js';

const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROME});
async function exercise(deck,seed,runeId,touch){
  const c=start(deck,{seed,vocabularyMode:'FREE'});
  const stream=readFileSync(new URL('fixtures/first-boss-'+seed+'.json',import.meta.url),'utf8');
  const cmds=JSON.parse(stream.replaceAll('__RUN__',c.getState().runId));
  for(const cmd of cmds)send(c,cmd.type,cmd);
  const state=c.getState(),profile=c.getProfile();
  assert.equal(state.status,'REWARD');
  assert.equal(state.progress.battleNumber,3);
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1895,height:974},
    hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  const act=node=>touch?node.tap():node.click();
  const named=name=>page.getByRole('button',{name,exact:true});
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base+'?debug=1');
  await page.locator('#start-run').waitFor();
  await page.evaluate(async({profile,state,touch})=>{
    const {LocalStore}=await import('/src/services/localStore.js');
    const {registry}=await import('/src/data/language/index.js');
    const store=await new LocalStore({registry}).init();
    await store.saveProfile(profile);
    if(touch)await store.writeProgress(profile.playerId,null,state);
    else await store.saveRun(profile.playerId,1,state);
    store.db.close();
  },{profile,state,touch});
  await page.reload();
  if(touch)await act(page.locator('#continue-run'));
  else{
    await act(page.locator('#load-run'));
    await act(named('슬롯 1 불러오기'));
  }
  const button=page.locator('dialog[open] [data-rune-id="'+runeId+'"] button');
  await button.waitFor();
  const current=()=>page.evaluate(()=>window.__SB_DEV__.getState());
  assert.deepEqual((await current()).reward,state.reward);
  if(touch){
    // Reading the presentation rectangle must not require DOMRect.toJSON.
    await page.evaluate(()=>{DOMRectReadOnly.prototype.toJSON=undefined;});
  }else{
    // Isolate a single transaction failure. Keep the dialog open and allow a retry.
    await page.evaluate(async()=>{
      const {RunController}=await import('/src/game/runController.js');
      const dispatch=RunController.prototype.dispatch;
      RunController.prototype.dispatch=function(cmd){
        if(cmd.type!=='CHOOSE_REWARD')return dispatch.call(this,cmd);
        RunController.prototype.dispatch=dispatch;
        return {ok:false,message:'QA',analysis:{status:'ENGINE_ERROR'}};
      };
    });
    await act(button);
    await page.locator('dialog[open] .reward-error[role=alert]').waitFor();
    assert.deepEqual((await current()).reward,state.reward);
  }
  await act(button);
  await page.locator('#leave-shop').waitFor();
  const shop=await current();
  assert.equal(shop.status,'SHOP');
  assert.equal(shop.economy.gold,state.economy.gold);
  assert.equal(Object.values(shop.runes.instances).filter(r=>r.runeId===runeId).length,1);
  await act(page.locator('#leave-shop'));
  await act(named('다음 지역으로'));
  await act(named('입장하기'));
  await page.waitForFunction(()=>window.__SB_DEV__.getState().status==='BATTLE'||document.querySelector('#first-battle-start'));
  if(await page.locator('#first-battle-start').count())await act(page.locator('#first-battle-start'));
  await page.locator('#attack-submit').waitFor();
  const next=await current();
  assert.equal(next.status,'BATTLE');
  assert.equal(next.progress.battleNumber,4);
  assert.equal(next.progress.stageId,'stage.02');
  await page.close();
  console.log('PASS',deck,seed,runeId,touch?'touch/continue':'desktop/load/retry','→ shop → harbor');
}
try{
  await exercise('herald','class251968','rune.relative',false);
  await exercise('traveler','pilot15','rune.pinkDiamond',true);
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
