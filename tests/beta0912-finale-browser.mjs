// Final blows from a controller-generated campaign, resumed and submitted in
// the browser. No editing of HP, score, inventory, boss state or turn counts.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
import {installRecorder,record} from './helpers/record912.mjs';
const [root,label,dir,out,...scenes]=process.argv.slice(2);
const port=label==='before'?5383:5384;
await mkdir(out,{recursive:true});
const server=await createServer({root,base:'/',logLevel:'error',server:{port,strictPort:true,host:'127.0.0.1',hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await installRecorder(p);
 await p.goto('http://127.0.0.1:'+port+'/',{timeout:180000});
 await p.locator('#player-name').click({timeout:90000});
 await p.evaluate(mountCombatQA);
 await p.evaluate(async()=>{
   const {RunController}=await import('/src/game/runController.js');
   const {renderCombat}=await import('/src/ui/combat.js');
   const {AudioManager}=await import('/src/services/audio.js');
   const {bossFeedback}=await import('/src/ui/bossFeedback.js');
   q.audio.configure({muted:true});
   const audio=new AudioManager();
   if(!await audio.unlock())throw Error('Could not unlock audio');
   audio.configure({muted:false,volume:1,bgmVolume:0});
   const frame=()=>new Promise(r=>requestAnimationFrame(r));
   q.prepareFinal=async ({state,profile},speed)=>{
     q.view?.cleanup();
     q.promise=null;
     const c=new RunController({profile});
     q.f.checked(c,{type:'RESUME_RUN',state});
     const current=c.getState();
     q.view=renderCombat(q.root,current,{command:cmd=>{if(cmd.type==='SUBMIT')q.promise=attack(cmd)}});
     await audio.prepareBattle?.(current);
     await q.view.imagesReady;
     await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));
     await document.fonts.ready;
     await frame();await frame();
     async function attack(cmd){
       const {resolution:r}=q.f.checked(c,cmd);
       const source=JSON.stringify(c.getState());
       q.view.cleanup();
       q.view=renderCombat(q.root,current,{locked:true});
       q.view.beginPresentation();
       const root=q.view.element;
       const v=q.p.createDOMPresentation(root,{audio}),fail=[],sounds=new Set(),parts=new Set();
       const sample=()=>{
         for(const s of audio.samples?.voices??[])sounds.add(s.id);
         for(const el of document.querySelectorAll('.combat-impact-stage,.boss-arena-fx,.monster-art-motion'))
           parts.add(el.className+(el.dataset.transition?':'+el.dataset.transition:''));
       };
       v.onError=e=>fail.push(e.message);
       const impact=v.impact;
       let contact=0,total=0;
       v.impact=(...args)=>{contact++;impact(...args);sample()};
       const score=v.onScore;
       v.onScore=(...args)=>{total++;score(...args)};
       const timer=setInterval(sample,22);
       const result=await q.p.playAttack(r,v,{speed});
       clearInterval(timer);
       if(source!==JSON.stringify(c.getState()))throw Error('Animation mutated state');
       const finish={type:'FINISH_PRESENTATION',attackId:r.attackId};
       q.f.checked(c,finish);
       const end=c.getState();
       if(c.dispatch(finish).ok||JSON.stringify(c.getState())!==JSON.stringify(end))throw Error('Second settlement');
       return {n:end.progress.battleNumber,turn:current.combat.turnIndex,status:result.status,fail,contact,total,events:r.scoreTimeline.length,
         kill:r.killed,power:r.finalPower,loss:r.actualHpLoss,next:end.status,receipts:end.finale?.phaseClearReceipts?.length,
         clear:!!end.finale?.clearRecord,feedback:bossFeedback(r)?.label,sounds:[...sounds],parts:[...parts]};
     }
   };
 });
 const files=(await readdir(dir)).filter(f=>f.startsWith('traveler1-submit-')).sort();
 const rows=[];
 const check=scenes.length>0;
 for(const file of files){
  const data=JSON.parse(await readFile(dir+'/'+file,'utf8'));
  const {n,killed,power,loss}=data.expected;
  if(check?!scenes.includes(String(n)):n<48||!killed)continue;
  await p.evaluate(([data,speed])=>q.prepareFinal(data,speed),[data,check?2:1]);
  const stop=!check&&await record(p,out+'/'+label+'-'+n+'.webm',{width:896,quality:80});
  await p.locator('#attack-submit').click({timeout:30000});
  const row=await p.evaluate(()=>q.promise);
  if(stop){await p.waitForTimeout(400);await stop()}
  rows.push(row);
  console.log(JSON.stringify(row));
  await writeFile(out+'/'+label+(check?'-mechanics':'')+'.json',JSON.stringify(rows,null,2)+'\n');
  assert.deepEqual(errors,[]);
  assert.deepEqual(row.fail,[]);
  assert.deepEqual([row.status,row.n,row.kill,row.power,row.loss,row.contact,row.total],['FINISHED',n,killed,power,loss,1,row.events]);
  if(n>=48&&killed){
    assert.deepEqual([row.next,row.receipts,row.clear],[n===50?'CONTENT_COMPLETE':'BETWEEN_BATTLES',n-47,n===50]);
    if(label==='after')assert.equal(row.parts.some(s=>s.endsWith(':phase')),n!==50);
  }
 }
 if(!check)assert.deepEqual(rows.map(r=>r.n),[48,49,50]);
 else for(const s of scenes)assert.ok(rows.some(r=>r.n===Number(s)));
}finally{await browser.close();await server.close()}
