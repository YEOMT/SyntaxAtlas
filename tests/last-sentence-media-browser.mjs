/** Assigned music contexts + real media playback; not a campaign or physical listening. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const base=new URL(process.env.SB_BASE_URL??'http://127.0.0.1:5163/');
if(!base.pathname.endsWith('/'))base.pathname+='/';
const out=process.env.SB_MEDIA_OUT??'.local-validation/v020/media';
const originals=JSON.parse(await fs.readFile(new URL('./fixtures/last-sentence-assets.json',import.meta.url),'utf8'));
const report={scope:'Assigned presentation states, original media HTTP/hash/decode and real AudioContext playback clocks. No gameplay settlement or public Firebase.',status:'RUNNING',files:[],tracks:[],transitions:[],checks:[],errors:[],externalRequests:[],physicalListening:'NOT RUN',physicalDevices:'NOT RUN'};
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const context=await browser.newContext({viewport:{width:1366,height:768}}),page=await context.newPage();
page.setDefaultTimeout(20000);page.on('pageerror',error=>report.errors.push(error.message));
const shell=new URL(base);shell.searchParams.set('last-sentence-media-check','1');
// A test-only blank document imports the real manager, director and sound button.
// main.js is never loaded, so its route synchronization cannot interfere.
await context.route('**/*',async route=>{
 const url=new URL(route.request().url());
 if(url.origin!==base.origin){report.externalRequests.push(url.href);await route.abort();return;}
 if(url.href===shell.href){await route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><meta charset="utf-8"><title>Assigned media verification</title><body><main id="app"></main></body></html>'});return;}
 await route.continue();
});
const snapshot=()=>page.evaluate(()=>q.audio.bgmSnapshot());
const ready=key=>page.waitForFunction(key=>q.audio.currentBgm?.assetId===key&&q.audio.bgmStatus==='PLAYING',key);
const mark=()=>page.evaluate(()=>q.trace.length);
const traceAfter=index=>page.evaluate(index=>q.trace.slice(index),index);
function verifyTransition(label,trace,next){
 assert.ok(trace.some(row=>row.status==='FADING_OUT'),label+' fade-out');
 const gap=trace.find(row=>row.status==='SILENT_GAP');
 const start=trace.find(row=>row.status==='FADING_IN'&&row.sources.some(source=>source.assetId===next));
 assert.ok(gap&&start,label+' source-ended gap and replacement');
 const seconds=start.time-gap.time;assert.ok(seconds>=1-1e-6,label+' silent gap >= 1 audio second: '+seconds);
 assert.ok(trace.every(row=>row.sources.length<=1),label+' no overlapping BGM sources');
 report.transitions.push({label,next,silentSeconds:seconds,trace});
}
async function track(key){
 await ready(key);
 const decoded=await page.evaluate(()=>{
  const a=q.audio,voice=a.currentBgm,buffer=voice.source.buffer;
  let peak=0,sum=0,nonzero=0,samples=0;
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
   const data=buffer.getChannelData(ch);
   for(let i=0;i<data.length;i+=97){const value=Math.abs(data[i]);peak=Math.max(peak,value);sum+=value*value;samples++;if(value>1e-6)nonzero++;}
  }
  return {key:voice.assetId,url:voice.url,duration:buffer.duration,sampleRate:buffer.sampleRate,channels:buffer.numberOfChannels,length:buffer.length,peak,rms:Math.sqrt(sum/samples),sampledNonzero:nonzero,rate:voice.source.playbackRate.value,loop:voice.source.loop,gain:a.bgmBus.gain.value,snapshot:a.bgmSnapshot()};
 });
 assert.equal(decoded.key,key);assert.ok(decoded.duration>1);assert.ok(decoded.peak>1e-5&&decoded.sampledNonzero>0,key+' nonzero decoded PCM');
 assert.equal(decoded.rate,1);assert.equal(decoded.loop,true);assert.equal(decoded.gain,Math.fround(.8));assert.equal(decoded.snapshot.sources.length,1);
 report.tracks.push(decoded);return decoded.snapshot;
}
try{
 await page.goto(shell.href);
 await page.evaluate(async rootUrl=>{
  const {audio}=await import(new URL('src/services/audio.js',rootUrl));
  const {createMusicDirector,musicManifest}=await import(new URL('src/services/musicContext.js',rootUrl));
  const {soundButton,configureSoundControls}=await import(new URL('src/ui/soundControls.js',rootUrl));
  const root=document.querySelector('#app'),owner={},run={runId:'media.assigned',version:'0.14.0',config:{shopFlowPolicy:'BOSS_REWARD_FIRST_V1',qaFixture:true},status:'SHOP',progress:{stageId:'stage.final',roundIndex:0,battleNumber:48},shop:{stageId:'stage.final',closed:false},combat:null};
  let settings={sfxVolume:45,bgmVolume:100,muted:false};
  configureSoundControls(()=>settings,patch=>{settings={...settings,...patch};audio.configure({volume:settings.sfxVolume/100,bgmVolume:settings.bgmVolume/100,muted:settings.muted});});
  audio.configure({volume:.45,bgmVolume:1,muted:false});
  window.q={audio,musicManifest,run,owner,director:createMusicDirector(audio),trace:[],trustedSoundClicks:0};
  audio.subscribe(()=>q.trace.push({time:audio.context?.currentTime??0,status:audio.bgmStatus,requested:audio.bgm?.assetId??null,sources:audio.bgmSnapshot().sources}));
  const button=soundButton();button.addEventListener('click',event=>{if(event.isTrusted)q.trustedSoundClicks++;});root.append(button);
  q.director.sync('#game',run,owner);
 },base.href);
 assert.equal((await snapshot()).context,'locked');
 await page.locator('.sound-toggle').click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');
 assert.equal(await page.evaluate(()=>q.trustedSoundClicks),1);await ready('stage.10');
 report.checks.push({id:'trusted-unlock',status:'PASS',source:'actual soundButton click',snapshot:await snapshot()});

 report.files=await page.evaluate(async({originals,rootUrl})=>{
  const rows=[];
  for(const file of originals){
   const url=new URL(file.path,rootUrl),response=await fetch(url),bytes=await response.arrayBuffer(),magic=[...new Uint8Array(bytes,0,Math.min(8,bytes.byteLength))];
   const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
   const row={path:file.path,url:url.href,status:response.status,contentType:response.headers.get('content-type'),bytes:bytes.byteLength,sha256,magic};
   if(file.path.endsWith('.png')){const blob=URL.createObjectURL(new Blob([bytes],{type:'image/png'})),image=new Image();try{image.src=blob;await image.decode();row.size=[image.naturalWidth,image.naturalHeight];row.decode='PASS';}finally{URL.revokeObjectURL(blob);}}
   rows.push(row);
  }
  return rows;
 },{originals,rootUrl:base.href});
 assert.equal(report.files.length,7);
 for(const file of originals){const actual=report.files.find(row=>row.path===file.path);assert.equal(actual.status,200,file.path);assert.equal(actual.sha256,file.sha256,file.path);assert.equal(actual.bytes,file.bytes,file.path);assert.ok(!actual.contentType?.includes('text/html'),file.path+' not SPA fallback');if(file.path.endsWith('.png')){assert.deepEqual(actual.size,[1672,941]);assert.deepEqual(actual.magic,[137,80,78,71,13,10,26,10]);}else assert.deepEqual(actual.magic.slice(0,3),[73,68,51]);}
 report.checks.push({id:'seven-http-hash-image-decode',status:'PASS'});

 await page.evaluate(()=>{q.run.status='STAGE_INTRO';q.run.shop.closed=true;q.director.sync('#game',q.run,q.owner);});
 await page.waitForFunction(()=>q.audio.bgmSources.size===0&&!q.audio.bgmTransition);
 assert.equal((await snapshot()).requested,null);report.checks.push({id:'final-entry-silent-after-stage10',status:'PASS'});
 await page.evaluate(()=>{q.run.status='BATTLE';q.run.combat={enemyState:{id:'boss.final.surface'}};q.director.sync('#game',q.run,q.owner);});
 const first=await track('stage.final.48');
 await page.evaluate(()=>{for(let i=0;i<6;i++)q.director.sync('#game',structuredClone(q.run),q.owner);});
 assert.equal((await snapshot()).sources[0].startedAt,first.sources[0].startedAt);
 for(const [number,enemy]of [[49,'deep'],[50,'universal']]){
  const from=await mark();
  await page.evaluate(({number,enemy})=>{
   q.run.status='BETWEEN_BATTLES';q.director.sync('#game',q.run,q.owner);
   q.run.status='BATTLE';q.run.progress.roundIndex=number-48;q.run.progress.battleNumber=number;q.run.combat.enemyState.id='boss.final.'+enemy;q.director.sync('#game',q.run,q.owner);
  },{number,enemy});
  await track('stage.final.'+number);verifyTransition(`${number-1} → ${number} (fast preparation)`,await traceAfter(from),'stage.final.'+number);
 }
 const final=await snapshot();
 await page.evaluate(()=>{Object.assign(q.run,{status:'CONTENT_COMPLETE',clearKind:'FINAL_CLEAR'});q.run.progress.contentBoundary='FINAL50_CLEAR';q.director.beginEnding(q.run,q.owner);q.director.sync('#game',q.run,q.owner);});
 const fading=await snapshot();assert.equal(fading.requested,null);assert.equal(fading.sources[0].startedAt,final.sources[0].startedAt);
 await page.waitForFunction(()=>q.audio.bgmSources.size===0&&!q.audio.bgmTransition);
 assert.equal((await snapshot()).requested,null);report.checks.push({id:'ending-blackout-does-not-start-ending',status:'PASS',snapshot:await snapshot()});
 await page.evaluate(()=>q.director.endingTitle(q.run,q.owner));const ending=await track('ending');
 await page.evaluate(()=>{q.director.endingTitle(q.run,q.owner);q.director.endingResult(q.run,q.owner);q.director.sync('#game',q.run,q.owner);q.audio.configure({muted:true});});
 assert.equal((await snapshot()).gain,0);
 await page.evaluate(()=>q.audio.configure({muted:false}));const retained=await snapshot();
 assert.equal(retained.sources[0].startedAt,ending.sources[0].startedAt);assert.ok(retained.sources[0].position>=ending.sources[0].position);assert.equal(retained.gain,Math.fround(.8));
 report.checks.push({id:'title-result-menu-mute-same-source',status:'PASS',before:ending,after:retained});
 const from=await mark();await page.evaluate(()=>q.director.sync('#lobby',q.run,q.owner));await ready('lobby');verifyTransition('ending → lobby',await traceAfter(from),'lobby');
 assert.equal((await snapshot()).sources.length,1);
 const entireTrace=await page.evaluate(()=>q.trace);assert.ok(entireTrace.every(row=>row.sources.length<=1));report.trace=entireTrace;
 for(const row of report.files.filter(row=>row.path.endsWith('.mp3'))){const key=row.path.includes('/ending/')?'ending':'stage.final.'+row.path.match(/\/(\d+)_bgm/)[1],decoded=report.tracks.find(track=>track.key===key);assert.ok(decoded);row.decode='PASS';row.duration=decoded.duration;row.sampleRate=decoded.sampleRate;row.channels=decoded.channels;row.sampledPeak=decoded.peak;}
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.externalRequests,[]);report.status='PASS';
 console.log(JSON.stringify({status:report.status,files:report.files.length,tracks:report.tracks.map(({key,duration})=>({key,duration})),transitions:report.transitions.map(({label,silentSeconds})=>({label,silentSeconds})),physicalListening:report.physicalListening},null,2));
}catch(error){report.status='FAIL';report.failure=error.stack??String(error);throw error;}
finally{
 await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));
 await page.evaluate(()=>{q?.audio?.disposeClosedContext();}).catch(()=>{});await context.close();await browser.close();
}
