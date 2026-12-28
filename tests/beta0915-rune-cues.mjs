// Replay genuine harbor submissions with assigned copies and levels.
// Measure the SFX bus separately from BGM. No controller or score injection.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const browser=await chromium.launch(),errors=[];
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 const base=server.resolvedUrls.local[0];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await page.goto(base,{timeout:90000});
 await page.locator('#player-name').click();
 await page.evaluate(mountCombatQA);
 const results=await page.evaluate(async()=>{
  const {attack}=await import('/tests/helpers/attack098.js');
  const {renderCombat}=await import('/src/ui/combat.js');
  const {AudioManager}=await import('/src/services/audio.js');
  const {runeFxProfile}=await import('/src/ui/runeFxProfiles.js');
  q.audio.configure({muted:true});
  const audio=new AudioManager(),results=[];
  if(!await audio.unlock())throw Error('Locked audio');
  audio.configure({muted:false,bgmVolume:0,volume:1});
  const meter=audio.context.createAnalyser(),data=new Float32Array(meter.fftSize);
  audio.master.connect(meter);
  const play=audio.playScoreCue.bind(audio);
  for(const [text,runes,expected,speed] of [
    ['Carefully watching allows her a chance.',['gerund','adverbs','svoo'],['gerund','adverbs','svoo'],1],
    ['She is slowly making a game.',['gerund','adverbs','progressive'],['adverbs','progressive'],2],
    ['Reading allows us a chance.',['svoc','svoo','gerund'],['svoo','gerund'],2],
    ['The teachers allowed the children time.',['gerund','svoc'],[],1]
  ]){
   let state;
   const r=attack(1,7,text,{runes,inspectEdit:c=>{state=c.getState()}});
   q.view?.cleanup();
   q.view=renderCombat(q.root,state,{locked:true});
   await q.view.imagesReady;await audio.prepareBattle(state);
   q.view.beginPresentation();
   const v=q.p.createDOMPresentation(q.view.element,{audio}),log=[],sounds=[];
   const onScore=v.onScore;
   v.onError=e=>{throw e};
   v.onScore=(e,...rest)=>{log.push([e.eventId,e.after]);onScore(e,...rest)};
   audio.playScoreCue=(e,cue)=>{
    const ok=play(e,cue);
    if(e.sourceType==='RUNE'){
     if(!ok||!cue.runeProfile||JSON.stringify(cue.runeProfile)!==JSON.stringify(runeFxProfile(e.sourceId,e)))
      throw Error('Incorrect rune cue '+e.sourceId);
     const row={id:e.sourceId.slice(5),peak:0,at:performance.now()};
     sounds.push(row);
    }
    return ok;
   };
   const meterTimer=setInterval(()=>{
    const row=sounds.at(-1);
    if(!row||performance.now()-row.at>135)return;
    meter.getFloatTimeDomainData(data);
    for(const s of data)row.peak=Math.max(row.peak,Math.abs(s));
   },10);
   const result=await q.p.playAttack(r,v,{speed});
   clearInterval(meterTimer);
   results.push({text,expected,sounds,status:result.status,log,events:r.scoreTimeline.map(e=>[e.eventId,e.after])});
  }
  q.view.cleanup();
  return results;
 });
 for(const row of results){
  console.log(row.text,row.sounds);
  assert.equal(row.status,'FINISHED');
  assert.deepEqual(row.log,row.events);
  assert.deepEqual(row.sounds.map(s=>s.id),row.expected);
  assert.ok(row.sounds.every(s=>s.peak>0));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
