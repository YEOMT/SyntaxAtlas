/** Two real new runs in an isolated Chromium store. No campaign or live ranking. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({base:'/',cacheDir:'.local-validation/progress919/defeat-vite',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
let browser,p;
try{
 await server.listen();
 const base=server.resolvedUrls.local[0];
 browser=await chromium.launch();
 p=await browser.newPage({viewport:{width:667,height:375},hasTouch:true,isMobile:true,reducedMotion:'reduce',serviceWorkers:'block'});
 p.setDefaultTimeout(30000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await p.goto(base+'?debug=1#lobby',{timeout:240000});await p.locator('#start-run').waitFor();
 const owner=await p.evaluate(async()=>{
  const {RunController}=await import('/src/game/runController.js');
  const {LocalStore,newProfile}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init();
  const profile={...newProfile('재도전'),guidedTutorialCompletedVersion:'0.2.1'};
  await db.saveProfile(profile);
  const id=profile.playerId;
  const start=seed=>{
   const c=new RunController({profile});
   for(const cmd of [{type:'NEW_RUN',config:{seed}},{type:'START_BATTLE'}]){
    const r=c.dispatch(cmd);if(!r.ok)throw Error(r.message);
   }
   return c.getState();
  };
  const run=start('retry919'),other=start('other919');
  await db.saveRun(id,1,run);await db.saveRun(id,2,other);await db.writeProgress(id,null,run);
  db.db.close();return {id,lost:run.runId,kept:other.runId,turns:run.combat.turnsRemaining};
 });
 await p.reload({timeout:180000});
 await p.getByRole('combobox',{name:'로컬 프로필 선택'}).selectOption(owner.id);
 const tap=s=>p.locator(s).tap();
 await tap('#continue-run');
 for(let n=owner.turns;n>1;n--){
  await tap('.prepare-button');
  await p.waitForFunction(n=>window.__SB_DEV__.getState().combat.turnsRemaining===n-1,n);
 }
 await tap('.prepare-button');await tap('dialog[open] .dialog-footer .primary');
 await p.locator('.defeat-summary').waitFor();
 assert.ok(await p.locator('.defeat-tip').innerText());
 await p.waitForFunction(async({id,kept})=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init();
  try{
   const [recent,slots]=await Promise.all([db.recentProgress(id),db.listSlots(id)]);
   return recent?.closed&&!recent.run&&slots[0].empty&&slots[1].run?.runId===kept;
  }finally{db.db.close();}
 },owner,{polling:250});
 await p.getByRole('button',{name:'같은 시드로 다시 시작',exact:true}).tap();
 await p.locator('#start-battle').waitFor();
 const next=await p.evaluate(()=>window.__SB_DEV__.getState());
 assert.equal(next.config.seed,'retry919');assert.notEqual(next.runId,owner.lost);
 assert.equal(next.progress.battleNumber,1);assert.deepEqual(errors,[]);
 console.log('PASS defeat, retired progress & matching slot, retained other slot, same seed in new run');
}catch(e){
 console.error(e);if(p)console.error((await p.locator('body').innerText()).slice(0,700));process.exitCode=1;
}finally{await browser?.close();await server.close();}
