// P09: restore real checkpoints, present the second build during each
// screen, compare the complete persisted run before and after staging it.
import {build} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {extname,resolve,join} from 'node:path';

const [a,b,out,kit='../beta0921-spec/reference/flow16']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const pack=async dir=>JSON.parse(await readFile(resolve(dir,'offline-manifest.json')));
const A=await pack(a),B=await pack(b),route='/SyntaxAtlas/';
assert.notEqual(A.buildId,B.buildId);
const report={active:A.buildId,prepared:B.buildId,checks:[],errors:[],status:'FAIL'};
let live=a;
const types={'.html':'text/html;charset=UTF-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.mp3':'audio/mpeg','.svg':'image/svg+xml',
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
async function prepare({commands,goal}){
 const store=await new LocalStore({registry}).init();
 const profile={...newProfile('UpdateGate'),difficulty2Unlocked:true,firstRuneIntroSeen:true,
  storyClearCount:1,highestCompletedStage:10,finalClearIds:['qa:FINAL50_CLEAR'],
  unlockedStarterDeckIds:STARTER_DECKS.map(d=>d.id),guidedTutorialCompletedVersion:GUIDED_VERSION};
 const c=new RunController({profile});
 function send(cmd){const r=c.dispatch(cmd);if(!r.ok)throw Error(cmd.type+' '+r.message);}
 send({type:'NEW_RUN',config:{starterDeckId:'traveler',difficulty:1,seed:'school-7',vocabularyMode:'BEGINNER'}});
 for(const cmd of JSON.parse(commands.replaceAll('__RUN__',c.getState().runId))){
  send(cmd);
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
const entry=resolve('tests','gate-driver.js').replaceAll('\\','/');
const source=[
 "import {STARTER_DECKS} from '../src/data/starterDecks.js'",
 "import {registry} from '../src/data/language/index.js'",
 "import {RunController} from '../src/game/runController.js'",
 "import {GUIDED_VERSION} from '../src/game/guidedTutorial.js'",
 "import {LocalStore,newProfile} from '../src/services/localStore.js'",
 "import {rememberTraveler} from '../src/services/recentTraveler.js'",
 'window.prepare='+prepare.toString(),'window.readRun='+readRun.toString()
].join(';\n');
const bundle=await build({configFile:false,logLevel:'error',base:route,publicDir:false,
 plugins:[{name:'gate-entry',resolveId(id){if(id.endsWith('gate-driver.js'))return entry;},load(id){if(id===entry)return source;}}],
 build:{target:'es2022',write:false,lib:{entry,name:'gateCheck',formats:['iife']}}});
const content=[bundle].flat().flatMap(x=>x.output).find(x=>x.isEntry).code;
const commands=await readFile(join(kit,'school-7-1.json'),'utf8');
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port+route;
const browser=await chromium.launch();
try{
 for(const [goal,screen] of [['BATTLE','.hand-section'],['REWARD','.reward-backdrop'],['SHOP','.shop-page']]){
  live=a;
  const ctx=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  const p=await ctx.newPage();
  p.setDefaultTimeout(50000);
  p.on('pageerror',e=>report.errors.push(e.message));
  await p.goto(base+'#lobby');
  await p.getByTestId('offline-open').tap();
  await p.locator('[data-testid=offline-status][data-state=idle]').waitFor();
  await p.addScriptTag({content});
  const id=await p.evaluate(x=>window.prepare(x),{commands,goal});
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
  await p.waitForFunction(id=>window.readyUpdate===id,B.buildId);
  assert.equal(await p.locator('html').getAttribute('data-build-id'),A.buildId);
  assert.equal(await p.evaluate(()=>performance.timeOrigin),time);
  assert.match(p.url(),/#game$/);
  assert.ok(await p.locator(screen).isVisible());
  const after=await p.evaluate(id=>window.readRun(id),id);
  assert.deepEqual(after,before);
  await p.screenshot({path:join(out,goal+'.jpg')});
  report.checks.push({goal,revision:before.revision,unchangedRun:true,forcedNavigation:false});
  console.log('PASS',goal,before.revision);
  await ctx.close();
 }
 assert.deepEqual(report.errors,[]);
 report.status='PASS';
}finally{
 await writeFile(join(out,'gates.json'),JSON.stringify(report,null,2)+'\n');
 await browser.close();server.close();server.closeAllConnections();
}
