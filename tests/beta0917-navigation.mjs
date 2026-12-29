// Local-only, real hashes, native IndexedDB and dispatched first-boss commands.
// Run from the checkout with: node tests/beta0917-navigation.mjs
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {chromium,expect} from '@playwright/test';
import {createServer} from 'vite';
import {send,start} from './helpers/starter096.js';

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const out=process.argv[3]??'.local-validation/beta0917/nav-extra';
await mkdir(out,{recursive:true});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
const browser=await chromium.launch();
const boss=start('traveler',{seed:'pilot15',vocabularyMode:'FREE'});
const cmds=await readFile(new URL('fixtures/first-boss-pilot15.json',import.meta.url),'utf8');
for(const cmd of JSON.parse(cmds.replaceAll('__RUN__',boss.getState().runId)))send(boss,cmd.type,cmd);

async function local(c,width,height,touch=true){
 const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await page.goto(base+'?debug=1',{timeout:90000});
 const loc=s=>page.locator(s),act=node=>touch?node.tap():node.click();
 const named=name=>page.getByRole('button',{name,exact:true}),dialog=loc('dialog[open]');
 await loc('#start-run').waitFor();
 await page.evaluate(async({state,profile})=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init();
  await db.saveProfile({...profile,settings:{...profile.settings,muted:true,speed:2}});
  await db.writeProgress(profile.playerId,null,state);
  db.db.close();
 },{state:c.getState(),profile:c.getProfile()});
 const resume=async()=>{
  await page.reload();
  await act(loc('#continue-run'));
  await page.waitForFunction(()=>location.hash==='#game'&&__SB_DEV__.getState());
  await page.evaluate(async()=>{
   const {LocalStore}=await import('/src/services/localStore.js');
   const {registry}=await import('/src/data/language/index.js');
   window.db=await new LocalStore({registry}).init();
  });
 };
 await resume();
 const read=()=>page.evaluate(async()=>{
  const run=__SB_DEV__.getState(),profile=__SB_DEV__.getProfile();
  const checkpoint=await db.recentProgress(profile.playerId);
  return {run,generation:checkpoint.generation,checkpoint:checkpoint.run};
 });
 const back=async()=>{
  await page.goBack({waitUntil:'commit'});
  await page.waitForFunction(()=>location.hash==='#game');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await expect(loc('#start-run')).toHaveCount(0);
 };
 const shot=name=>page.screenshot({path:out+'/'+name+'-'+width+'.jpg',quality:86});
 return {page,loc,act,named,dialog,read,resume,back,shot};
}

async function battle(width,height,touch){
 const c=start('traveler',{seed:'record-917-10'});
 const {page,loc,act,named,dialog,read,back,shot}=await local(c,width,height,touch);
 await loc('#start-battle').waitFor();
 const intro=await read();
 await back();
 assert.deepEqual(await read(),intro);
 await act(loc('#start-battle'));
 await act(loc('#first-battle-start'));
 await loc('#attack-submit').waitFor();
 await page.waitForFunction(async()=>(await db.recentProgress(__SB_DEV__.getProfile().playerId))?.run?.status==='BATTLE');
 const initial=await read(),length=await page.evaluate(()=>history.length);
 const run=initial.run.combat.handIds.find(id=>initial.run.cardInstances[id].cardDefId==='card.run');
 assert.ok(run);
 const card=loc('.hand-cards [data-card-id="'+run+'"] .card-body');
 if(touch){
  const client=await page.context().newCDPSession(page),rect=await card.boundingBox();
  const x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+rect.height/2);
  const contact=(type,step)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:step==null?[]:[{x,y:y-step}]});
  await contact('touchStart',0);
  for(let n=1;n<=4;n++)await contact('touchMove',n*16);
  await loc('.drag-ghost').waitFor();
  await back();
  await contact('touchEnd');
  await expect(loc('.drag-ghost')).toHaveCount(0);
  await expect(loc('dialog[open] .battle-menu')).toHaveCount(1);
  await back();
  assert.deepEqual(await read(),initial);
 }
 const discard=loc('#discard-selected');
 await act(discard);
 await act(card);
 await expect(discard).toHaveText('1장 버리기');
 await back();
 await expect(discard).toHaveText('카드 버리기');
 await expect(dialog).toHaveCount(0);
 assert.deepEqual(await read(),initial);
 await act(card);
 await loc('.combat-sentence .word-card').waitFor();
 const edit=await read();
 const menu=loc('dialog[open] .battle-menu');
 for(let i=0;i<2;i++){
  await back();await menu.waitFor();
  if(i===0)await shot('pause');
  await back();await expect(dialog).toHaveCount(0);
 }
 assert.equal(await page.evaluate(()=>history.length),length);
 assert.deepEqual(await read(),edit);
 await back();await menu.waitFor();
 await act(menu.getByRole('button',{name:'사전'}));
 await loc('.dictionary-toolbar input').fill('run');
 await back();
 await expect(loc('.dictionary-toolbar')).toHaveCount(0);
 await expect(menu.getByRole('button',{name:'사전'})).toBeFocused();
 await act(menu.getByRole('button',{name:'도감'}));
 await expect(dialog.locator('h2').first()).toHaveText('문장 도감');
 await back();
 await expect(menu.getByRole('button',{name:'도감'})).toBeFocused();
 await back();
 await expect(dialog).toHaveCount(0);
 await back();await act(menu.getByRole('button',{name:'로비'}));
 await expect(dialog).toContainText('로비로 돌아가기');
 await back();
 await expect(dialog).toHaveCount(0);
 assert.deepEqual(await read(),edit);
 await act(loc('#attack-submit'));
 await loc('.presentation-locked').waitFor();
 await back();
 await expect(dialog).toHaveCount(0);
 await loc('.game-shell:not(.presentation-locked)').waitFor();
 const attack=await read();
 assert.equal(attack.run.stats.history.length,1);
 assert.equal(attack.run.stats.history[0].finalPower,65);
 await back();await menu.waitFor();await act(menu.getByRole('button',{name:'로비'}));
 if(await dialog.count())await act(named('로비로'));
 // With a resumable run the compact lobby opens on Continue, with new-run settings folded.
 await loc('#continue-run').waitFor();
 await expect(loc('#continue-run')).toBeEnabled();
 await page.goForward({waitUntil:'commit'});
 await expect(loc('#continue-run')).toBeVisible();
 await expect(loc('#start-run')).toBeHidden();
 await expect(loc('#attack-submit')).toHaveCount(0);
 assert.notEqual(await page.evaluate(()=>location.hash),'#game');
 await page.close();
 console.log('PASS',width,'entry, discard, edit, repeated Back, dictionary, records, cancel lobby, attack once, exit and Forward');
}

async function reward(){
 const {page,loc,act,named,dialog,read,resume,back,shot}=await local(boss,390,844);
 const rune=loc('dialog[open] [data-rune-id="rune.pinkDiamond"] button');
 await rune.waitFor();
 const prior=await read();
 await back();
 await expect(dialog).toHaveCount(0);
 await act(named('보상 다시 열기'));
 await rune.waitFor();
 assert.deepEqual(await read(),prior);
 await act(dialog.getByRole('button',{name:'사전'}));
 await loc('.dictionary-toolbar input').fill('go');
 await back();
 await rune.waitFor();
 assert.deepEqual(await read(),prior);
 await shot('reward-reopened');
 await act(rune);
 await loc('#leave-shop').waitFor();
 await page.waitForFunction(async()=>(await db.recentProgress(__SB_DEV__.getProfile().playerId))?.run?.status==='SHOP');
 const shop=await read();
 assert.equal(shop.run.economy.gold,prior.run.economy.gold);
 assert.equal(Object.values(shop.run.runes.instances).filter(r=>r.runeId==='rune.pinkDiamond').length,1);
 await back();assert.deepEqual(await read(),shop);
 await act(named('룬 강화 대상 선택'));
 const choice=loc('.rune-upgrade-option[data-rune-id="rune.pinkDiamond"] button');
 await act(choice);
 await loc('#confirm-rune-upgrade').waitFor();
 await back();
 await expect(choice).toBeFocused();
 await back();
 await expect(dialog).toHaveCount(0);
 await act(named('제거 대상 선택'));
 const item=loc('.service-picker [data-target-id]').first();
 await act(item);
 await act(loc('#confirm-card-service'));
 await loc('.confirm-removal').waitFor();
 await back();
 await expect(item).toBeFocused();
 await expect(item).toHaveAttribute('aria-pressed','true');
 await back();
 await expect(dialog).toHaveCount(0);
 assert.deepEqual(await read(),shop);
 await shot('shop');
 await act(named('연마 대상 선택'));
 await act(item);
 // Only the first automatic storage write fails. The service itself commits
 // normally; neither Back nor the retry may run the transaction again.
 await page.evaluate(()=>{
  const proto=Object.getPrototypeOf(db),write=proto.writeProgress;
  proto.writeProgress=async function(){
   proto.writeProgress=write;
   await new Promise(resolve=>{window.releaseWrite=resolve;});
   throw Error('QA-autosave');
  };
 });
 await act(loc('#confirm-card-service'));
 await page.waitForFunction(()=>!!window.releaseWrite);
 const polish=await read();
 assert.equal(polish.run.shop.services.POLISH.used,true);
 assert.equal(polish.run.economy.gold,shop.run.economy.gold-shop.run.shop.services.POLISH.price);
 assert.deepEqual(polish.checkpoint,shop.checkpoint);
 assert.equal(polish.generation,shop.generation);
 await back();assert.deepEqual(await read(),polish);
 await page.evaluate(()=>releaseWrite());
 await page.getByText(/QA-autosave/).waitFor();
 await back();assert.deepEqual(await read(),polish);
 await act(named('룬 강화 대상 선택'));
 await act(loc('.rune-upgrade-option button').first());
 await act(loc('#confirm-rune-upgrade'));
 await page.waitForFunction(async()=>(await db.recentProgress(__SB_DEV__.getProfile().playerId))?.run?.shop?.services?.POLISH?.used);
 const paid=await read();
 const key=shop.run.runes.orderedInstanceIds[0];
 assert.equal(paid.run.runes.instances[key].level,shop.run.runes.instances[key].level+1);
 assert.equal(paid.run.economy.gold,polish.run.economy.gold-10);
 assert.deepEqual(paid.checkpoint,paid.run);
 assert.deepEqual(paid.run.cardInstances,polish.run.cardInstances);
 await back();assert.deepEqual(await read(),paid);
 const length=await page.evaluate(()=>history.length);
 await resume();
 await loc('#leave-shop').waitFor();
 const reclaimed=await read();
 // Explicit Continue claims a new generation; Back alone must not.
 assert.notEqual(reclaimed.generation,paid.generation);
 assert.deepEqual(reclaimed.run,paid.run);
 assert.deepEqual(reclaimed.checkpoint,paid.checkpoint);
 assert.equal(await page.evaluate(()=>history.length),length);
 await back();assert.deepEqual(await read(),reclaimed);
 await page.close();
 console.log('PASS first boss offer reopen, grant once, shop cancel/focus, interrupted polish save, catch-up with upgrade and reload');
}

async function defeat(){
 const c=start('traveler',{seed:'review-28'});
 send(c,'START_BATTLE');
 while(c.getState().combat.turnsRemaining>1)send(c,'PREPARE');
 const {page,loc,act}=await local(c,1024,768);
 await act(loc('.prepare-button'));
 const confirm=loc('dialog[open]').getByRole('button',{name:'턴 넘기기',exact:true});
 await confirm.waitFor();
 await act(confirm);
 await loc('.defeat-summary').waitFor();
 await page.goBack({waitUntil:'commit'});
 await loc('#start-run').waitFor();
 await page.goForward({waitUntil:'commit'});
 await expect(loc('#start-run')).toBeVisible();
 await expect(loc('#attack-submit')).toHaveCount(0);
 assert.notEqual(await page.evaluate(()=>location.hash),'#game');
 assert.notEqual(await page.evaluate(()=>__SB_DEV__.getState()?.status),'BATTLE');
 await page.close();
 console.log('PASS tablet defeat, Back and Forward never revive a battle');
}

// Optional archived QA input is a command stream; no test inventory or
// synthetic health is injected. Compare against the uninterrupted controller.
async function heavyHit(file){
 const c=start('traveler',{seed:'school-7',difficulty:1});
 const inputs=JSON.parse((await readFile(file,'utf8')).replaceAll('__RUN__',c.getState().runId));
 for(const command of inputs){
  if(command.type==='SUBMIT'&&c.getState().progress.battleNumber===17)break;
  send(c,command.type,command);
 }
 const {page,loc,act,dialog,read,back}=await local(c,844,390);
 const {resolution:r}=send(c,'SUBMIT');
 assert.ok(r.killed&&r.finalPower>=3000);
 send(c,'FINISH_PRESENTATION',{attackId:r.attackId});
 await act(loc('#attack-submit'));
 await loc('.presentation-locked').waitFor();
 await back();
 await expect(dialog).toHaveCount(0);
 await loc('.reward-access').waitFor({state:'attached',timeout:30000});
 await page.waitForFunction(async()=>__SB_DEV__.getState().status==='REWARD'&&(await db.recentProgress(__SB_DEV__.getProfile().playerId))?.run?.status==='REWARD',null,{timeout:30000});
 const {run,checkpoint}=await read(),expected=c.getState();
 assert.equal(run.stats.attacks,expected.stats.attacks);
 assert.equal(run.stats.history.filter(h=>h.attackId===r.attackId).length,1);
 assert.equal(run.stats.lastAttack.finalPower,r.finalPower);
 assert.equal(run.stats.lastAttack.actualHpLoss,r.actualHpLoss);
 assert.deepEqual(run.reward,expected.reward);
 assert.deepEqual(run.rng,expected.rng);
 assert.deepEqual(run.economy,expected.economy);
 assert.deepEqual(checkpoint,run);
 await page.close();
 console.log('PASS #17 Back during attack, power',r.finalPower,'loss',r.actualHpLoss,'reward and RNG unchanged');
}

try{
 await reward();
 await battle(390,844,true);
 await battle(844,390,true);
 await battle(1440,900,false);
 await defeat();
 if(process.argv[2])await heavyHit(process.argv[2]);
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
