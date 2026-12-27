// Render the real 48 kHz stereo samples through the game's mixer. Hold a
// simulated landing past the prediction, then send a duplicate callback.
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const server=await createServer({base:'/',logLevel:'error',
 server:{host:'127.0.0.1',port:5393,strictPort:true,hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch();
try{
 const p=await browser.newPage();
 await p.route('**/timing',r=>r.fulfill({body:'<!doctype html><title>Local QA</title>',contentType:'text/html'}));
 await p.goto(server.resolvedUrls.local[0]+'timing');
 const results=await p.evaluate(async()=>{
  const {AudioManager}=await import('/src/services/audio.js');
  const rows=[];
  for(const [id,sourceId] of [['topaz','rune.svoo'],['diamond','rune.longSentence']]){
   for(const land of [true,false]){
    const ctx=new OfflineAudioContext(2,48000,48000);
    // Offline contexts only run after scheduling, unlike the live SFX bus.
    const graph=new Proxy(ctx,{set:(o,k,v)=>Reflect.set(o,k,v,o),get(o,k){
     if(k==='state')return 'running';
     const prop=Reflect.get(o,k,o);return typeof prop==='function'?prop.bind(o):prop;
    }});
    const audio=new AudioManager({contextFactory:()=>graph});
    if(!await audio.unlock())throw Error('mixer unavailable');
    audio.configure({volume:.45});
    await audio.prepareCues([id]);
    audio.beginAttack('replay');
    const e={eventId:id,sourceType:'RUNE',sourceId,before:10,after:20};
    const cue={replaySessionId:'replay',displayEventKey:id,arrivalAt:performance.now()+210};
    audio.primeRune(e,{cue,duration:210,delay:0});
    audio.primeRune(e,{cue,duration:210,delay:0});
    const paused=ctx.suspend(.352);
    const output=ctx.startRendering();
    await paused;
    if(!land)audio.endAttack('replay');
    const once=audio.playScoreCue(e,cue);
    const twice=audio.playScoreCue(e,cue);
    await ctx.resume();
    const result=await output;
    const rms=(from,to)=>{
     let sum=0;
     for(let ch=0;ch<2;ch++){
      const values=result.getChannelData(ch);
      for(let i=48*from;i<48*to;i++)sum+=values[i]**2;
     }
     return Math.sqrt(sum/(96*(to-from)));
    };
    rows.push({id,land,once,twice,flight:rms(55,208),gap:rms(230,335),arrival:rms(355,455)});
   }
  }
  return rows;
 });
 console.log(JSON.stringify(results));
 for(const row of results){
  assert.equal(row.once,row.land);
  assert.equal(row.twice,false);
  assert.ok(row.flight>1e-5);
  assert.equal(row.gap,0);
  if(row.land)assert.ok(row.arrival>1e-5);
  else assert.equal(row.arrival,0);
 }
}finally{await browser.close();await server.close()}
