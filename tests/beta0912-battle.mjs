// Assigned hands, real SUBMIT / FINISH_PRESENTATION. No score or clock injection.
// Run once per checkout with the same --root and --name labels for all 18 cells.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
import {mkdir,appendFile,writeFile} from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
import {installRecorder,record} from './helpers/record912.mjs';
const arg=(flag,fallback)=>process.argv.includes(flag)?process.argv[process.argv.indexOf(flag)+1]:fallback;
const root=arg('--root','.'),name=arg('--name','after'),film=process.argv.includes('--film');
const port=Number(arg('--port',5361)),server=await createServer({root,base:'/',logLevel:'error',server:{port,strictPort:true,host:'127.0.0.1',hmr:false,watch:null}});
await server.listen();
const out=arg('--out','.local-validation/beta0912/'+name);
await mkdir(out,{recursive:true});
const scenes=arg('--scenes','harbor,long,partial,zero,ice,boss').split(','),speeds=arg('--speeds',film?'1':'1,1.5,2').split(',').map(Number);
const loops=Number(arg('--loops',film?1:9)),file=out+'/'+arg('--log','battle.jsonl');
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 if(film)await installRecorder(p);
 await p.goto('http://127.0.0.1:'+port+'/',{timeout:180000});
 await p.locator('#player-name').click({timeout:90000});
 await p.evaluate(mountCombatQA);
 await p.evaluate(async()=>{
  const {harbor}=await import('/tests/helpers/harbor095.js');
  const {RunController}=await import('/src/game/runController.js');
  const {newProfile}=await import('/src/services/localStore.js');
  const {renderCombat}=await import('/src/ui/combat.js');
  const {renderReward}=await import('/src/ui/progression.js');
  const {AudioManager}=await import('/src/services/audio.js');
  const {assignSentence,assignPiles,checked}=q.f;
  q.audio.configure({muted:true});const audio=q.probe=new AudioManager();
  if(!await audio.unlock())throw Error('Audio locked');
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  q.prepare912=async(scene,speed)=>{
   q.stopReward?.();q.stopReward=null;
   document.querySelectorAll('dialog').forEach(d=>d.close());q.view?.cleanup();
   audio.configure({muted:false,volume:scene==='long'?.6:1,bgmVolume:0});
   let c;
   if(scene==='long'){
    q.reset();c=q.c;
    const s=c.getState(),keys=['svoo','polished','longSentence','clauseLink'];
    s.runes={slotLimit:4,orderedInstanceIds:keys,instances:Object.fromEntries(keys.map(id=>[id,{instanceId:id,runeId:'rune.'+id,level:3}]))};
    c._state=s;
    const ids=assignSentence(c,'I give you a book and you give me a book and they give her a book and we give him a good book.');
    const state=c.getState();state.eligibility.runOwnUnlocks.push('pack.svoo','pack.clauseLink');
    for(const id of ids)state.cardInstances[id].polishLevel=3;
    c._state=state;
   }else if(['ice','boss'].includes(scene)){
    q.reset();c=q.c;const s=c.getState();
    s.progress={battleNumber:27,stageId:'stage.06',roundIndex:4,contentBoundary:null};
    s.eligibility.runOwnUnlocks.push('pack.comparison');c._beginBattle(s);c._state=s;
    const useFrost=text=>{
     assignSentence(c,text);
     const m=c.getState(),avail=m.combat.temporaryCardIds.filter(id=>m.combat.temporaryCardMeta[id].crystalBearing&&!m.combat.shatteredTemporaryIds.includes(id));
     for(const slot of m.combat.sentenceSlots){
      const i=avail.findIndex(id=>m.cardInstances[id].cardDefId===m.cardInstances[slot.cardInstanceId].cardDefId);
      if(i>=0)slot.cardInstanceId=avail.splice(i,1)[0];
     }
     assignPiles(c,{sentence:m.combat.sentenceSlots});
    };
    if(scene==='boss'){
     const needed=s.combat.enemyState.bossMechanic.crystalsRemaining-2;
     useFrost(needed===3?'I am twice as happy as you.':needed===2?'I am as happy as you.':'I am too happy.');
     const prior=checked(c,{type:'SUBMIT'}).resolution;
     checked(c,{type:'FINISH_PRESENTATION',attackId:prior.attackId});
    }
    useFrost(scene==='boss'?'I am more beautiful than you.':'I am as happy as you.');
    const m=c.getState();
    m.combat.enemyState.hp=scene==='ice'?1:20;c._state=m;
   }else c=harbor({RunController,newProfile,...q.f,current:true,...(scene==='harbor'?{}:{stage:1,gear:[],sentence:scene==='zero'?'A a a.':'She run.'})});
   const state=c.getState();
   q.view=renderCombat(q.root,state,{command:cmd=>{if(cmd.type==='SUBMIT')q.pending=run(cmd);}});
   await audio.prepareBattle?.(state);await q.view.imagesReady;
   await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));
   await document.fonts.ready;await frame();await frame();
   q.pending=null;
   async function run(cmd){
    const t0=performance.now(),now=()=>+(performance.now()-t0).toFixed(2);
    const r=checked(c,cmd).resolution,calc=now();
    const sig=JSON.stringify(c.getState());
    if(c.dispatch({type:'SUBMIT'}).ok)throw Error('duplicate submission');
    q.view.cleanup();q.view=renderCombat(q.root,state,{locked:true});q.view.beginPresentation();
    const root=q.view.element,v=q.p.createDOMPresentation(root,{audio}),events=[],sounds=[],fail=[],tasks=[];
    const observer=new PerformanceObserver(list=>{for(const t of list.getEntries())tasks.push([Math.round(t.startTime-t0),Math.round(t.duration)]);});
    observer.observe({entryTypes:['longtask']});
    v.onError=e=>fail.push(e.message);
    const wrap=(obj,key,fn)=>{const f=obj[key];obj[key]=(...args)=>fn(()=>f.apply(obj,args),...args);return ()=>obj[key]=f};
    const restore=wrap(audio,'playScoreCue',(f,e,cue)=>{const at=now(),before=new Set(audio.voices);const done=f();
     const voice=[...audio.voices].find(x=>!before.has(x));
     const sample=[...(audio.samples?.voices??[])].find(x=>x.key==='SCORE:'+(cue.displayEventKey??e.eventId));
     sounds.push({index:r.scoreTimeline.findIndex(x=>x.eventId===e.eventId),at,id:sample?.id,target:sample?.anchor!=null?now()+(sample.anchor-audio.context.currentTime)*1000:voice?now()+(voice.start-audio.context.currentTime)*1000:null});return done;});
    let impact,hp;
    wrap(v,'onScore',(f,e)=>{const row={source:e.sourceId,phase:e.phase,at:now(),after:e.after,rune:e.sourceType==='RUNE'};
     events.push(row);f();requestAnimationFrame(()=>{
      row.frame=now();
      // full_lock lands at the crest of the visible stitch, not the start
      // of the numeric increment. Sample the actual animation clock.
      if(e.sourceId==='COMPLETE_SENTENCE'){
       const line=document.querySelector('.completion-stitch')?.getAnimations()[0];
       if(line?.currentTime!=null){
        const peak=line.effect.getTiming().duration*line.effect.getKeyframes()[1].computedOffset;
        row.lockFrame=now()+peak-line.currentTime;
       }
      }
     });});
    wrap(v,'impact',(f)=>{if(impact!=null)throw Error('second contact');impact=now();f();hp=now()});
    wrap(v,'begin',(f)=>{f();q.lastProbe={r,v};});
    const start=now();const result=await q.p.playAttack(r,v,{speed});const end=now();
    restore();observer.disconnect();
    if(sig!==JSON.stringify(c.getState()))throw Error('presentation changed run');
    const finish={type:'FINISH_PRESENTATION',attackId:r.attackId};
    checked(c,finish);const ready=now(),after=c.getState();
    if(c.dispatch(finish).ok||JSON.stringify(c.getState())!==JSON.stringify(after))throw Error('duplicate settlement');
    const residual=document.querySelectorAll('.sentence-spark,.completion-stitch,.combat-impact-stage,.rune-fx-node,.attack-overlay,.score-overlay,.combo-particle').length;
    const voices=audio.voices.size+(audio.samples?.voices.size??0);
    let reward,interactive;
    if(after.status==='REWARD'){
     q.view.cleanup();
     q.stopReward=renderReward(q.root,after,{command:()=>{},fresh:true,settings:{speed},audio});
     reward=now();await frame();
     const button=[...document.querySelectorAll('dialog .reward-choice button:not(:disabled),dialog #skip-reward:not(:disabled)')].find(n=>n.offsetWidth>0&&n.offsetHeight>0);
     if(button)interactive=now();
    }
    return {scene,speed,calc,start,end,ready,impact,hp,reward,interactive,plan:result.plannedDuration,
     status:result.status,why:result.reason,events,sounds,fail,tasks,residual,voices,
     grade:r.analysis.credit.grade,power:r.finalPower,loss:r.actualHpLoss,over:r.overkill,kill:!!r.killed,prevent:r.preventedDamage,
     broken:r.frostCrystalResult?.brokenCrystalCount,initial:r.enemyHpBefore,final:r.enemyHpAfter};
   }
  };
 });
 console.log(browser.version(),name);
 if(!film)await writeFile(file,'');
 for(const scene of scenes)for(const speed of speeds){
  for(let round=1;round<=loops;round++){
   await p.evaluate(([scene,speed])=>q.prepare912(scene,speed),[scene,speed]);
   const stop=film&&await record(p,out+'/'+scene+'.webm',{width:1120});
   await p.locator('#attack-submit').click({timeout:12000});
   const row=await p.evaluate(()=>q.pending);
   assert(row);
   if(film){await p.waitForTimeout(720);await stop();await writeFile(out+'/'+scene+'.json',JSON.stringify(row));}
   else await appendFile(file,JSON.stringify({name,round,...row})+'\n');
   console.log(scene,speed,round,row.ready,row.grade,row.power,row.loss,row.broken,row.status,row.fail,row.residual,row.voices);
   assert.deepEqual(errors,[]);assert.deepEqual(row.fail,[]);assert.equal(row.status,'FINISHED');
   assert.equal(row.residual+row.voices,0);
   if(scene==='harbor')assert.deepEqual([row.power,row.loss,row.over],[798,620,178]);
   if(scene==='long')assert.deepEqual([row.power,row.loss],[177735,75]);
   if(scene==='partial')assert.ok(row.grade==='MINOR'&&row.loss>0);
   if(scene==='zero')assert.equal(row.power,0);
   if(scene==='ice')assert.ok(row.broken===2&&row.loss===0&&row.prevent>0);
   if(scene==='boss')assert.ok(row.broken===2&&row.kill);
  }
 }
}finally{await browser.close();await server.close()}
