// Render synthetic, already committed receipt profiles on the real stage.
// The screenshot pauses WAAPI at the same recoil instant in each build.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const [root='.',out='.local-validation/beta0913/impact']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const server=await createServer({root,base:'/',logLevel:'error',server:{host:'127.0.0.1',port:5357,strictPort:true,watch:null,hmr:false}});
await server.listen();
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const url=server.resolvedUrls.local[0];
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await p.goto(url,{timeout:180000});
 await p.locator('#player-name').click({timeout:90000});
 await p.evaluate(mountCombatQA);
 await p.evaluate(async()=>{
  const {impactProfile}=await import('/src/engine/impactProfile.js');
  const {createCombatImpact}=await import('/src/ui/combatImpact.js');
  q.audio.configure({muted:true});
  q.reset();q.show();
  await q.view.imagesReady;
  await document.fonts.ready;
  q.paint=({power,loss,receipt={},settings={}})=>{
   q.testImpact?.cleanup();
   const profile=impactProfile({finalPower:power,enemyHpBefore:loss,enemyHpAfter:0,
    actualHpLoss:loss,killed:!!loss,overkill:power-loss,...receipt},settings);
   const fx=q.testImpact=createCombatImpact(q.view.element,profile,settings);
   fx.impact();fx.recoil(profile.settle);
   const stage=document.querySelector('.combat-impact-stage');
   for(const a of stage?.getAnimations({subtree:true})??[]){
    a.pause();a.currentTime=profile.settle*.18+68;
   }
   const count=s=>stage?.querySelectorAll('.combat-impact-'+s).length??0;
   return {debris:count('debris'),fissures:count('fissure'),waves:count('wave'),particles:count('particle'),rays:count('streak'),extra:count('streak[data-surplus]'),
    shield:count('shield'),transition:stage?.dataset.transition,profile};
  };
 });
 const paint=config=>p.evaluate(opts=>q.paint(opts),config);
 const rays=[];
 for(const power of [75,177735]){
  const row=await paint({power,loss:75});
  rays.push(row.rays);
  await p.locator('.enemy-area').screenshot({path:out+'/'+power+'.png',timeout:20000});
  console.log({power,rays:row.rays,particles:row.particles});
 }
 let cases=0;
 for(const [width,height,settings] of [[1366,768,{}],[390,844,{mobile:true}],[568,320,{mobile:true,shortLandscape:true}],
  [1366,768,{lowBudget:true}],[390,844,{mobile:true,reducedMotion:true}],[1366,768,{effectsOff:true}]]){
  await p.setViewportSize({width,height});
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const quiet=settings.effectsOff||settings.reducedMotion;
  for(const [receipt,loss,kind] of [
   [{preventedDamage:1000,overkill:0},0,'protected'],
   [{overkill:0,enemyHpBefore:1001,enemyHpAfter:1,killed:false},1000,'hit'],
   [{zeroReason:'INCOMPLETE_SENTENCE'},0,'grammar'],
   ...['FINALE_SURFACE','FINALE_DEEP'].map(id=>[{bossStateBefore:{id}},75,'kill'])]){
   const row=await paint({power:kind==='grammar'?0:1000,loss,settings,receipt});
   assert.equal(row.extra,0);
   if(!loss)assert.equal(row.particles+row.debris+row.fissures+row.waves+row.profile.vibrationMs+row.profile.shake+row.profile.hitStop,0);
   assert.equal(row.profile.kind,kind);
   if(kind==='protected')assert.equal(row.shield,1);
   if(kind==='kill')assert.equal(row.transition,'phase');
   cases++;
  }
  for(const loss of [99,100,299,300,599,600,999,1000,1999,2000,2999,3000,4999,5000,9999,10000])for(const power of [loss,177735]){
   const {profile,particles,extra,debris,fissures,waves}=await paint({power,loss,settings});
   const index=[100,300,600,1000,2000,3000,5000,10000].filter(v=>v<=power).length;
   assert.equal(profile.bodyTier,index);
   const limit=settings.shortLandscape||settings.lowBudget?12:settings.mobile?24:48;
   assert.equal(particles,quiet?0:Math.min(limit,[4,8,12,18,24,36,40,48,48][index]));
   assert.ok(profile.shake<=(quiet?0:settings.shortLandscape?2:settings.mobile?4:8));
   assert.equal(profile.vibrationMs,quiet?0:[0,0,8,12,16,20,24,30,40][index]);
   assert.equal(debris,power>=3000?Math.floor(particles/4):0);
   assert.equal(fissures,quiet||settings.lowBudget||power<5000?0:1);
   assert.equal(waves,quiet||power<300?0:power<5000?1:2);
   if(quiet)assert.equal(extra,0);
   cases++;
  }
 }
 await p.evaluate(()=>q.testImpact.cleanup());
 assert.equal(await p.locator('.combat-impact-stage').count(),0);
 assert.deepEqual(errors,[]);
 console.log('QA18/19',cases,'profile checks');
 assert.deepEqual(rays,[0,7]);
}finally{await browser.close();await server.close()}
