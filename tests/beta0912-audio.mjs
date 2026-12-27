// Chromium's AudioContext and the production mixer. No system/mic capture.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({base:'/SyntaxAtlas/',logLevel:'error',server:{port:5392,strictPort:true,host:'127.0.0.1',hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch();
try{
 const p=await browser.newPage();
 await p.route('**/cue-check',route=>route.fulfill({contentType:'text/html',body:'<button>Audio</button>'}));
 await p.goto('http://127.0.0.1:5392/SyntaxAtlas/cue-check');
 const first=await p.evaluate(async()=>{
  const {AudioManager}=await import('/SyntaxAtlas/src/services/audio.js');
  const {leadMs}=await import('/SyntaxAtlas/src/services/cueBank.js');
  const a=window.manager=new AudioManager();
  window.ids=Object.keys(leadMs);
  document.querySelector('button').onclick=()=>window.ready=a.unlock();
  window.release=a.installLifecycle();
  return a.samples.buffers.size;
 });
 assert.equal(first,0);
 await p.locator('button').click();
 const result=await p.evaluate(async()=>{
  const a=window.manager;
  if(!await window.ready)throw Error('gesture unlock');
  let downloads=0;
  const original=a.fetchAudio;
  a.fetchAudio=(...args)=>{downloads++;return original(...args);};
  const all={};
  for(let i=0;i<ids.length;i+=8){
   const group=ids.slice(i,i+8);
   await Promise.all([a.prepareCues(group),a.prepareCues(group)]);
   for(const id of group){
    const buf=a.samples.buffers.get(id);
    if(!buf||buf.numberOfChannels!==2||!buf.duration)throw Error('bad sample '+id);
    all[id]=buf;
   }
  }
  const cached=a.samples.buffers.size;
  const checks=[];
  for(const type of ['mute','zero','pagehide','hidden','abort']){
   a.configure({muted:false,volume:1});
   if(!a.cue('prism',{delayMs:500,owner:'check'}))throw Error('cue unavailable');
   if(type==='mute')a.configure({muted:true});
   if(type==='zero')a.configure({volume:0});
   if(type==='pagehide')window.dispatchEvent(new Event('pagehide'));
   if(type==='abort')a.cancelCues('check');
   if(type==='hidden'){
    Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
   }
   a.configure({muted:false,volume:.65});
   checks.push(a.samples.voices.size);
  }
  a.samples.buffers.clear();
  for(const response of [()=>Promise.reject(new Error('offline')),()=>Promise.resolve(new Response('invalid audio'))]){
   a.fetchAudio=response;
   await a.prepareCues(['word_1']);
   a.beginAttack('miss');
   const fallback=a.playScoreCue({phase:'CARD_BASE',eventId:'x',before:0,after:10},{cueKind:'CARD',actualDurationMs:200,replaySessionId:'miss'});
   if(!fallback||!a.voices.size||a.samples.voices.size)throw Error('fallback missing');
   a.endAttack('miss');
  }
  a.fetchAudio=original;
  await a.prepareCues(['word_1']);
  if(a.voices.size||a.samples.voices.size||!a.samples.buffers.has('word_1'))throw Error('stale replay or no recovery');
  window.release();await a.context.close();
  // Exercise the same mixer at full user volume, including its output limiter.
  const ctx=new OfflineAudioContext(2,48000*5,48000);
  const live=new Proxy(ctx,{set:(obj,k,v)=>Reflect.set(obj,k,v,obj),get(obj,k){
   if(k==='state')return 'running';
   const value=Reflect.get(obj,k,obj);return typeof value==='function'?value.bind(obj):value;
  }});
  const b=new (a.constructor)({contextFactory:()=>live});
  if(!await b.unlock()||!b.limiter)throw Error('missing offline audio graph');
  b.configure({muted:false,volume:1});
  for(const [id,buf] of Object.entries(all))b.samples.buffers.set(id,buf);
  for(const [i,id] of ['strike','overkill','dissolve','crystal','veil_crack','core_remain'].entries())
   b.cue(id,{delayMs:200+(i===2?160:0),gain:i===1?.17:.44});
  for(const [i,id] of ['pack_fan','deal_1','deal_2','deal_3','face_1','face_2','face_3','rare_glint'].entries())
   b.cue(id,{delayMs:1800+[0,0,78,156,264,342,420,465][i]});
  for(const [i,id] of ['upgrade_draw','upgrade_lock','prism','max_wave'].entries())
   b.cue(id,{delayMs:2850+[0,610,610,730][i]});
  const output=await ctx.startRendering(),l=output.getChannelData(0),r=output.getChannelData(1);
  let peak=0,mono=0,clips=0;
  for(let i=0;i<l.length;i++){
   const v=Math.max(Math.abs(l[i]),Math.abs(r[i]));
   if(v>=1)clips++;peak=Math.max(peak,v);mono=Math.max(mono,Math.abs((l[i]+r[i])/2));
  }
  return {decoded:Object.keys(all).length,downloads,cached,checks,peakDB:20*Math.log10(peak),monoDB:20*Math.log10(mono),clips};
 });
 console.log(JSON.stringify(result));
 assert.equal(result.decoded,50);assert.equal(result.downloads,50);
 assert.ok(result.cached<=36);assert.deepEqual(result.checks,[0,0,0,0,0]);
 assert.equal(result.clips,0);assert.ok(result.peakDB<=-1&&result.monoDB>-45);
}finally{await browser.close();await server.close()}
