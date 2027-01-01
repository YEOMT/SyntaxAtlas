// P09: restore real checkpoints, present the second build during each
// screen, compare the complete persisted run before and after staging it.
import {build} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {extname,resolve,join} from 'node:path';

const [a,b,out,kit='../beta0921-spec/reference/flow16']=process.argv.slice(2);
const full=process.argv.includes('--full');
const sourceRoot=process.argv.find(x=>x.startsWith('--source='))?.slice(9)??'.';
await mkdir(out,{recursive:true});
const pack=async dir=>JSON.parse(await readFile(resolve(dir,'offline-manifest.json')));
const A=await pack(a),B=await pack(b),route='/SyntaxAtlas/';
assert.notEqual(A.buildId,B.buildId);
const report={active:A.buildId,prepared:B.buildId,checks:[],errors:[],status:'FAIL'};
let live=a;
const types={'.html':'text/html;charset=UTF-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.svg':'image/svg+xml',
 '.wav':'audio/wav','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  assert.ok(path.startsWith(route));
  const file=path.slice(route.length)||'index.html';
  assert.ok(file==='offline-manifest.json'||file==='sw.js'||[...A.files,...B.files].some(f=>f.url===file));
  const body=await readFile(resolve(live,file));
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  res.end(body);
 }catch{res.writeHead(404);res.end();}
});
async function prepare({commands,goal,boss,full}){
 const store=await new LocalStore({registry}).init();
 const profile={...newProfile('UpdateGate'),difficulty2Unlocked:true,firstRuneIntroSeen:true,
  storyClearCount:1,highestCompletedStage:10,finalClearIds:['qa:FINAL50_CLEAR'],
  unlockedStarterDeckIds:STARTER_DECKS.map(d=>d.id),guidedTutorialCompletedVersion:GUIDED_VERSION};
 const c=new RunController({profile});
 if(full){
  const prior=new RunController({profile});
  const dispatch=cmd=>{const r=prior.dispatch(cmd);if(!r.ok)throw Error(cmd.type+' '+r.message);};
  dispatch({type:'NEW_RUN',config:{starterDeckId:'traveler',difficulty:1,seed:'local-record',vocabularyMode:'BEGINNER'}});
  dispatch({type:'START_BATTLE'});
  for(let i=0;i<6;i++)dispatch({type:'PREPARE',confirmed:true});
  if(prior.getState().status!=='DEFEAT')throw Error('expected defeat');
  await new HallOfFameService({store}).capture(prior.getState(),profile,{participate:false});
 }
 function send(cmd){const r=c.dispatch(cmd);if(!r.ok)throw Error(cmd.type+' '+r.message);}
 send({type:'NEW_RUN',config:{starterDeckId:'traveler',difficulty:1,seed:'school-7',vocabularyMode:'BEGINNER'}});
 for(const cmd of JSON.parse(commands.replaceAll('__RUN__',c.getState().runId))){
  if(boss){
   // Preserve the real cards and selected forms immediately before the kill.
   if(cmd.type!=='SUBMIT'||c.getState().progress.battleNumber!==3){send(cmd);continue;}
  }else send(cmd);
  const s=c.getState();
  if(s.status!==goal)continue;
  await store.saveProfile(c.getProfile());
  await store.writeProgress(profile.playerId,null,s);
  rememberTraveler(profile.playerId);
  store.db.close();
  return profile.playerId;
 }
 throw Error('checkpoint not found');
}
async function readRun(id){
 const store=await new LocalStore({registry}).init();
 const data=await store.recentProgress(id);
 store.db.close();
 return data.run;
}
async function localBest(){
 const store=await new LocalStore({registry}).init();
 const {best}=await store.getHallState();
 store.db.close();
 return best;
}
// Make genuine old-policy progress with the source that shipped A.
const entry=resolve(sourceRoot,'tests','gate-driver.js').replaceAll('\\','/');
const source=[
 "import {STARTER_DECKS} from '../src/data/starterDecks.js'",
 "import {registry} from '../src/data/language/index.js'",
 "import {RunController} from '../src/game/runController.js'",
 "import {GUIDED_VERSION} from '../src/game/guidedTutorial.js'",
 "import {LocalStore,newProfile} from '../src/services/localStore.js'",
 "import {HallOfFameService} from '../src/services/hallOfFame.js'",
 "import {rememberTraveler} from '../src/services/recentTraveler.js'",
 'window.prepare='+prepare.toString(),'window.readRun='+readRun.toString(),'window.localBest='+localBest.toString()
].join(';\n');
const bundle=await build({configFile:false,logLevel:'error',base:route,publicDir:false,
 plugins:[{name:'gate-entry',resolveId(id){if(id.endsWith('gate-driver.js'))return entry;},load(id){if(id===entry)return source;}}],
 build:{target:'es2022',write:false,lib:{entry,name:'gateCheck',formats:['iife']}}});
const content=[bundle].flat().flatMap(x=>x.output).find(x=>x.isEntry).code;
const commands=await readFile(join(kit,'school-7-1.json'),'utf8');
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port+route;
const browser=await chromium.launch();
report.chromium=browser.version();
async function returnToLobby(p,goal){
 // The reward presentation keeps an inert battle backdrop.
 if(goal==='BATTLE'&&await p.locator('.mobile-battle-menu').isVisible())await p.locator('.mobile-battle-menu').tap();
 const controls=goal==='REWARD'?p.locator('.reward-access'):p;
 await controls.getByRole('button',{name:'로비',exact:true}).tap();
 // A restored, unedited checkpoint leaves directly. Dirty progress
 // presents a confirmation instead. In both cases require a real lobby.
 const confirm=p.getByRole('button',{name:'로비로',exact:true});
 const lobby=p.locator('#app > main.lobby');
 await confirm.or(lobby).waitFor();
 if(await confirm.isVisible())await confirm.tap();
 await lobby.waitFor();
}
try{
 const routes=process.argv.includes('--first-boss')?[0,1,2,3].map(i=>['BATTLE','.hand-section',i]):
  [['BATTLE','.hand-section'],['REWARD','.reward-backdrop'],['SHOP','.shop-page']];
 for(const [goal,screen,choice] of routes){
  console.log('Starting',goal,choice??'');
  live=a;
  const ctx=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  const p=await ctx.newPage();
  p.setDefaultTimeout(50000);
  p.on('pageerror',e=>report.errors.push(e.message));
  await p.goto(base+'#lobby');
  await p.getByTestId('offline-open').tap();
  await p.locator('[data-testid=offline-status][data-state=idle]').waitFor();
  if(full){
   await p.getByTestId('offline-download').tap();
   await p.locator('[data-testid=offline-status][data-state=ready]').waitFor({timeout:480000});
  }
  await p.addScriptTag({content});
  const id=await p.evaluate(x=>window.prepare(x),{commands,goal,boss:choice!==undefined,full});
  const priorBest=await p.evaluate(()=>window.localBest());
  if(full)assert.equal(Object.keys(priorBest).length,1);
  await p.reload();
  await p.locator('#continue-run').tap();
  await p.locator(screen).waitFor().catch(async error=>{
   await p.screenshot({path:join(out,goal+'-failure.jpg')});
   throw error;
  });
  if(goal==='REWARD')await p.locator('dialog[open] .reward-choice').first().waitFor();
  await p.addScriptTag({content});
  const before=await p.evaluate(id=>window.readRun(id),id);
  assert.equal(before.status,goal);
  const time=await p.evaluate(()=>{
   navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data?.atlas==='status'&&e.data.state==='update-ready')window.readyUpdate=e.data.next;
   });
   return performance.timeOrigin;
  });
  await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);
  live=b;await ctx.setOffline(false);
  await p.waitForFunction(id=>window.readyUpdate===id,B.buildId,{timeout:full?480000:50000});
  assert.equal(await p.locator('html').getAttribute('data-build-id'),A.buildId);
  assert.equal(await p.evaluate(()=>performance.timeOrigin),time);
  assert.match(p.url(),/#game$/);
  assert.ok(await p.locator(screen).isVisible());
  const after=await p.evaluate(id=>window.readRun(id),id);
  assert.deepEqual(after,before);
  if(choice!==undefined){
   assert.equal(before.progress.battleNumber,3);
   await p.locator('#attack-submit').tap();
   const offers=p.locator('dialog[open] .reward-choice[data-rune-id]');
   await offers.first().waitFor();
   await p.locator('dialog[open] .mixed-rewards:not([data-opening])').waitFor();
   assert.equal(await offers.count(),3);
   const rune=choice===3?null:await offers.nth(choice).getAttribute('data-rune-id');
   await (choice===3?p.locator('#skip-reward'):offers.nth(choice).locator('button.primary')).tap();
   await p.locator('.shop-page').waitFor().catch(async error=>{
    await p.screenshot({path:join(out,'offer-'+choice+'-failure.jpg')});
    throw error;
   });
   await p.waitForFunction(async id=>(await window.readRun(id))?.status==='SHOP',id);
   const shop=await p.evaluate(id=>window.readRun(id),id);
   assert.equal(shop.progress.battleNumber,4);
   assert.equal(shop.runes.orderedInstanceIds.length,before.runes.orderedInstanceIds.length+Number(!!rune));
   assert.equal(shop.settlementIds.length,before.settlementIds.length+1);
   assert.equal(shop.stats.lastAttack.accepted,true);
   assert.equal(await p.evaluate(()=>performance.timeOrigin),time);
   assert.equal(await p.locator('html').getAttribute('data-build-id'),A.buildId);
   await p.screenshot({path:join(out,'shop-'+choice+'.jpg')});
   await returnToLobby(p,'SHOP');
   await p.waitForFunction(build=>document.documentElement.dataset.buildId===build,B.buildId);
   await p.locator('#continue-run').tap();
   await p.locator('.shop-page').waitFor();
   await p.addScriptTag({content});
   assert.deepEqual(await p.evaluate(id=>window.readRun(id),id),shop);
   report.checks.push({choice,rune,finalPower:shop.stats.lastAttack.finalPower,shopRevision:shop.revision,
    preservedAfterUpdate:true,duplicateSettlement:false});
   console.log('PASS first boss',choice,rune);
   await ctx.close();
   continue;
  }
  await p.screenshot({path:join(out,goal+'.jpg')});
  if(full){
   if(goal==='REWARD')await p.keyboard.press('Escape');
   await returnToLobby(p,goal);
   await p.waitForFunction(build=>document.documentElement.dataset.buildId===build,B.buildId);
   await p.locator('#continue-run').tap();
   await p.locator(screen).waitFor();
   await p.addScriptTag({content});
   assert.deepEqual(await p.evaluate(id=>window.readRun(id),id),before);
   assert.deepEqual(await p.evaluate(()=>window.localBest()),priorBest);
  }
  report.checks.push({goal,revision:before.revision,unchangedRun:true,forcedNavigation:false,resumedOnB:full,
   ...(full?{unchangedLocalBest:true,unchangedAfterUpdate:true}:{})});
  console.log('PASS',goal,before.revision);
  await ctx.close();
 }
 assert.deepEqual(report.errors,[]);
 report.status='PASS';
}catch(error){
 for(const context of browser.contexts())for(const page of context.pages()){
  await page.screenshot({path:join(out,'gate-failure.jpg')}).catch(()=>{});
 }
 throw error;
}finally{
 await writeFile(join(out,'gates.json'),JSON.stringify(report,null,2)+'\n');
 await browser.close();server.close();server.closeAllConnections();
}
