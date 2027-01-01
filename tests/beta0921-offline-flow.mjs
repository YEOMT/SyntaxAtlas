// Browser-only integration. Build a separate in-memory driver from the same
// checkout, without changing dist or installing dispatch hooks in the game.
// The packaged app handles installation, cold launch, recovery and ending.
// Offline turns use the public controller and local persistence APIs.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {extname,join,resolve} from 'node:path';
import {createServer} from 'node:http';
import {build} from 'vite';
import {chromium} from 'playwright';

const [dist='dist',kit='../beta0921-spec/reference/flow16',out='../beta0921-out/flow-browser']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const inventory=JSON.parse(await readFile(join(dist,'offline-manifest.json')));
const report={passed:false,errors:[],routes:[],build:inventory.buildId};
const route='/SyntaxAtlas/',types={'.html':'text/html;charset=UTF-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp',
 '.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json','.webmanifest':'application/manifest+json','.mp3':'audio/mpeg','.wav':'audio/wav'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  assert.ok(path.startsWith(route));
  const file=path.slice(route.length)||'index.html';
  const body=await readFile(resolve(dist,file));
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':body.length});
  res.end(body);
 }catch{res.writeHead(404);res.end();}
});

// Serialized alongside the imported modules in the local test bundle.
async function runOffline(d,script){
 function check(value,message){if(!value)throw Error(message);}
 check(!navigator.onLine,'expected offline context');
 const store=await new LocalStore({registry}).init();
 const owner={...newProfile('Offline '+d),difficulty2Unlocked:true,firstRuneIntroSeen:true,
  storyClearCount:1,highestCompletedStage:10,finalClearIds:['qa:FINAL50_CLEAR'],
  unlockedStarterDeckIds:STARTER_DECKS.map(d=>d.id),guidedTutorialCompletedVersion:GUIDED_VERSION};
 await store.saveProfile(owner);
 // Mirror the actual profile selection made on NEW_RUN. With more than
 // one local profile, the app must never guess a student's identity.
 check(rememberTraveler(owner.playerId),'could not remember selected traveler');
 let c=new RunController({profile:owner});
 function send(cmd){
  const result=c.dispatch(cmd);
  check(result.ok,cmd.type+' '+result.message);
  return result;
 }
 send({type:'NEW_RUN',config:{starterDeckId:'traveler',difficulty:d,seed:'school-7',vocabularyMode:'BEGINNER'}});
 const commands=JSON.parse(script.replaceAll('__RUN__',c.getState().runId));
 const route={difficulty:d,commands:commands.length,battles:[],rewards:[],shops:[],restores:0,attacks:0,duplicates:0,art:0};
 const roundTrip=async s=>{
  const player=owner.playerId;
  await store.saveProfile(c.getProfile());
  await store.saveRun(player,1,s);
  c=new RunController({profile:await store.getProfile(player)});
  send({type:'RESUME_RUN',state:await store.loadRun(player,1)});
  check(JSON.stringify(c.getState())===JSON.stringify(s),'checkpoint differs '+s.progress.battleNumber+' '+s.status);
  route.restores++;
 };
 let won=false,last=0;
 for(const [index,cmd] of commands.entries()){
  const {type}=cmd;
  const result=send(cmd);
  if(type==='SUBMIT'){
   route.attacks++;
   won=result.resolution.killed;
   continue;
  }
  if(!['ENTER_STAGE','START_BATTLE','NEXT_STAGE','NEXT_BATTLE','LEAVE_SHOP','FINISH_PRESENTATION',
       'CHOOSE_REWARD','SKIP_REWARD','CHOOSE_STAGE4_CONNECTOR','CHOOSE_STAGE8_WORD'].includes(type))continue;
  const s=c.getState(),n=s.progress.battleNumber;
  if(s.status==='BATTLE'&&n!==last){
   check(n===last+1,'skipped battle '+n);
   last=n;route.battles.push(n);
   if(n>=48)await roundTrip(s);
   const art=monsterAssetFor(s.combat.enemyState.enemyId,s.combat.enemyState.bossMechanic);
   check(art?.idle,'missing idle for battle '+n);
   const image=new Image();
   image.src=sceneAssetUrl(art.idle);
   await image.decode();
   check(image.naturalHeight>0,'image '+n);
   image.src='';route.art++;
   if(n%10===0)console.log('Offline progress D'+d,n,index,route.restores);
  }
  if(type==='FINISH_PRESENTATION'&&won&&n<=47){
   check(s.status==='REWARD'&&s.reward.battleNumber===n,'reward '+n);
   route.rewards.push(n);
   if(s.combat.enemyState.kind==='REGIONAL_BOSS')await roundTrip(s);
  }
  if(['CHOOSE_REWARD','SKIP_REWARD','LEAVE_SHOP'].includes(type)){
   check(!c.dispatch(cmd).ok&&JSON.stringify(c.getState())===JSON.stringify(s),'duplicate command');
   route.duplicates++;
   if(s.status==='SHOP'){route.shops.push(last);await roundTrip(s);}
   if(type==='LEAVE_SHOP')await roundTrip(s);
  }
 }
 const state=c.getState(),profile=c.getProfile();
 check(state.progress.contentBoundary==='FINAL50_CLEAR','incomplete');
 await store.saveFinaleClear(profile,state.finale.clearRecord);
 await new HallOfFameService({store}).capture(state,profile,{participate:false});
 const record=await store.getCompletedReturn();
 check(record.run.runId===state.runId,'missing completed return');
 check((await store.listFinaleClears(owner.playerId)).length===1,'missing ledger');
 check((await store.getLatestCompletedRun(owner.playerId)).runId===state.runId,'missing archive');
 check(!navigator.onLine,'lost offline mode');
 store.db.close();
 return {...route,deviceSaved:true,final:state.progress.contentBoundary};
}

const entry=resolve('tests','offline-validation-only.js').replaceAll('\\','/');
const source=`
 import {STARTER_DECKS} from '../src/data/starterDecks.js';
 import {registry} from '../src/data/language/index.js';
 import {RunController} from '../src/game/runController.js';
 import {GUIDED_VERSION} from '../src/game/guidedTutorial.js';
 import {LocalStore,newProfile} from '../src/services/localStore.js';
 import {rememberTraveler} from '../src/services/recentTraveler.js';
 import {HallOfFameService} from '../src/services/hallOfFame.js';
 import {sceneAssetUrl,monsterAssetFor} from '../src/services/sceneAssets.js';
 window.runOffline=${runOffline.toString()};
`;
const bundle=await build({configFile:false,logLevel:'error',base:route,publicDir:false,
 define:{__ATLAS_KEEP_PNG__:JSON.stringify(inventory.files.filter(f=>f.url.endsWith('.png')).map(f=>f.url))},
 plugins:[{name:'flow-entry',resolveId(id){if(id.endsWith('offline-validation-only.js'))return entry;},load(id){if(id.endsWith('offline-validation-only.js'))return source;}}],
 build:{target:'es2022',write:false,lib:{entry,name:'offlineRoute',formats:['iife']}}});
const script=[bundle].flat().flatMap(x=>x.output).find(x=>x.isEntry).code;
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port+route;
const browser=await chromium.launch();
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 ctx.setDefaultTimeout(45000);
 ctx.on('page',p=>{
  p.on('console',m=>{if(m.text().startsWith('Offline progress'))console.log(m.text());});
  p.on('pageerror',e=>report.errors.push(e.message));
 });
 const p=await ctx.newPage();
 await p.goto(base+'#lobby');
 await p.getByTestId('offline-open').tap();
 await p.getByTestId('offline-download').tap();
 await p.locator('[data-testid=offline-status][data-state=ready]').waitFor({timeout:240000});
 await p.close();
 await ctx.setOffline(true);
 server.close();
 console.log('Offline pack ready',report.build);
 async function open(scene){
  const page=await ctx.newPage();
  const r=await page.goto(base+scene,{timeout:120000});
  assert.ok(r.fromServiceWorker());
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  return page;
 }
 for(const d of [1,2]){
  const page=await open('#lobby');
  await page.locator('#start-run').waitFor();
  await page.addScriptTag({content:script});
  const commands=await readFile(join(kit,'school-7-'+d+'.json'),'utf8');
  const result=await page.evaluate(([d,commands])=>window.runOffline(d,commands),[d,commands]);
  report.routes.push(result);
  assert.equal(result.battles.length,50);
  assert.equal(result.rewards.length,47);
  assert.deepEqual(result.shops,[3,12,22,32,42,47]);
  assert.equal(result.restores,25);
  assert.equal(result.duplicates,53);
  await page.close();
  // No driver installed on this page. The shipped bundle restores the IDB
  // completion, then the actual replay control opens the ending.
  const game=await open('#game');
  await game.locator('#replay-ending').waitFor();
  const confirms=game.locator('.starter-confirm');
  // A device can still discover earlier unlocks on first profile restore.
  await game.waitForTimeout(500);
  for(let k=0;k<5&&await confirms.isVisible();k++){
   await game.locator('[data-step="ready"] .starter-confirm,[data-step="summary"] .starter-confirm').tap();
   await game.waitForTimeout(500);
  }
  await confirms.waitFor({state:'hidden'});
  assert.match(await game.locator('.finale-local-status').innerText(),/자동 저장/);
  assert.equal(await game.locator('.finale-player').innerText(),'Offline '+d);
  await game.screenshot({path:join(out,'complete-'+d+'.jpg')});
  await game.locator('#replay-ending').tap();
  await game.locator('.ending-overlay[open]').waitFor();
  await game.waitForFunction(()=>Array.from(document.querySelectorAll('.ending-parade-background')).some(e=>
   e.style.backgroundImage.includes('assets/stages/')),null,{timeout:120000});
  await game.screenshot({path:join(out,'ending-'+d+'.jpg')});
  await game.mouse.move(15,20);
  if(d===1){
   await game.locator('#ending-speed').tap();
   await game.waitForFunction(()=>document.querySelector('.ending-homecoming')?.style.backgroundImage.includes('ending'),
    null,{timeout:300000});
   result.ending='offline-parade-2x-credits-homecoming';
  }else{
   await game.locator('#skip-ending').tap();
   result.ending='offline-parade-skip-return';
  }
  await game.locator('.ending-overlay').waitFor({state:'detached'});
  await game.locator('#replay-ending').waitFor();
  console.log('PASS',d,result.attacks,result.restores,result.ending);
  await game.close();
 }
 assert.deepEqual(report.errors,[]);
 report.passed=true;
}finally{
 server.close();
 await browser.close();
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
}
