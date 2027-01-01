// Independent of the external kit. Run with production builds only (Firestore disabled).
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,mkdtemp,writeFile} from 'node:fs/promises';
import {extname,resolve,join} from 'node:path';

const root='../beta0921-out/offline';
const [a=root+'/dist-A',b=root+'/dist-B',path=root+'/evidence',old=root+'/legacy']=process.argv.slice(2);
const out=resolve(path);
await mkdir(out,{recursive:true});
const profile=await mkdtemp(join(out,'browser-'));
const pack=async dir=>JSON.parse(await readFile(resolve(dir,'offline-manifest.json')));
const A=await pack(a),B=await pack(b),route='/SyntaxAtlas/';
assert.notEqual(A.buildId,B.buildId);
let live=old,network=true,slow=false,ctx,p,cdp;
const report={builds:[A.buildId,B.buildId],results:[],errors:[],status:'FAIL'},requests=[];
const note=(name,details={})=>{report.results.push({name,...details});console.log('PASS',name,details);};
const types={'.html':'text/html;charset=UTF-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.svg':'image/svg+xml',
 '.wav':'audio/wav','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(!path.startsWith(route)||!network)throw Error();
  const file=path.slice(route.length)||'index.html';
  const body=await readFile(resolve(live,file));
  if(slow&&/\.(png|webp)$/.test(file))await new Promise(done=>setTimeout(done,120));
  if(!network)throw Error();
  requests.push({file,size:body.length});
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':body.length});
  res.end(body);
 }catch{res.writeHead(503);res.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port,base=origin+route;
const profileName='QA-pack';
const status=()=>p.getByTestId('offline-status');
const act=name=>p.getByTestId('offline-'+name).tap();
const state=(v,limit=120000)=>expect(status()).toHaveAttribute('data-state',v,{timeout:limit});
const open=async()=>{
 if(!await status().count())await act('open');
 await status().waitFor();
};
const close=async()=>{await p.keyboard.press('Escape');await status().waitFor({state:'detached'});};
const containsRecord=()=>expect(p.locator('select[aria-label="로컬 프로필 선택"]')).toContainText(profileName);
const sc=async name=>p.screenshot({path:join(out,name+'.jpg'),quality:83});
async function launch(blocked=false,record=false){
 ctx=await chromium.launchPersistentContext(profile,{timeout:240000,viewport:{width:768,height:1024},hasTouch:true,isMobile:true,
  recordVideo:record?{dir:out,size:{width:504,height:672}}:undefined,
  args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--proxy-server=http://127.0.0.1:1','--proxy-bypass-list=127.0.0.1']});
 ctx.setDefaultTimeout(90000);
 await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 p=ctx.pages()[0]??await ctx.newPage();
 p.on('pageerror',e=>report.errors.push(e.message));
 cdp=await ctx.newCDPSession(p);
 await cdp.send('Network.enable');
 await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
 await ctx.setOffline(blocked);
}
async function lobby(){
 const r=await p.goto(base+'?qr=1#lobby',{waitUntil:'domcontentloaded'});
 await p.locator('#start-run').waitFor({state:'attached'});
 return r;
}
const checkBuild=async id=>{
 await expect(p.locator('html')).toHaveAttribute('data-build-id',id,{timeout:90000});
 await p.locator('#start-run').waitFor({state:'attached'});
};
const quota=quotaSize=>cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize});
const measure=async()=>{
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 try{
  const names=['combat','monsters/01_idle','monsters/01_hit'].map(stem=>{
   const base='assets/stages/stage-01/'+stem;
   return (live===a?A:live===b?B:null)?.files.some(f=>f.url===base+'.webp')?base+'.webp':base+'.png';
  });
  return await p.evaluate(async files=>{
   const times=[];
   for(const file of files){
    const img=new Image(),start=performance.now();
    img.src=file;
    await img.decode();
    times.push([file,Math.round(performance.now()-start),img.naturalWidth,img.naturalHeight]);
   }
   return {decodeMs:times,pageHeap:performance.memory?.usedJSHeapSize||null};
  },names);
 }finally{await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});}
};
const readyKeys=()=>p.evaluate(async()=> (await (await caches.open('syntaxatlas:/SyntaxAtlas/:verified-v1')).keys()).map(r=>r.url.split('/').pop()));
const restart=async(offline,record=false)=>{
 await ctx.close();
 network=!offline;
 await launch(offline,record);
 const response=await lobby();
 if(offline)assert.ok(response.fromServiceWorker());
 await containsRecord();
};
async function upgrade(){
 await launch();
 await lobby();
 assert.equal(await p.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())),false);
 const before=await measure();
 await p.locator('#player-name').fill(profileName);
 await p.locator('#start-run').tap();
 await p.locator('#start-battle').waitFor();
 await p.evaluate(async()=>{
  localStorage.setItem('other-app','keep');
  await (await caches.open('another-project')).put('/OtherGame/value',new Response('safe'));
 });
 await p.close();
 await ctx.close();
 live=a;
 await launch();
 // iOS standalone flag only. This is not a device installation.
 await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
 await lobby();
 await p.getByRole('button',{name:'나중에',exact:true}).tap();
 note('standalone flag offer and postpone');
 await containsRecord();
 await open();await state('idle');
 const reqMedia=requests.filter(x=>/\.(png|webp)$/.test(x.file)).length;
 assert.ok(reqMedia<40);
 await sc('initial');
 note('legacy online launch and preserved profile, no automatic full pack',{before,reqMedia});
 await quota(15000000);
 await act('download');await state('error');
 await expect(status()).toContainText('저장 공간');
 await sc('quota');note('quota rejected');
 await quota(2000000000);
 slow=true;
 await act('download');await state('loading');
 await p.setViewportSize({width:1024,height:768});
 await p.waitForFunction(async()=> (await (await caches.open('syntaxatlas:/SyntaxAtlas/:verified-v1')).keys()).length>15);
 await act('pause');await state('paused');
 const partial=await readyKeys();assert.ok(partial.length>10&&partial.length<A.files.length);
 await sc('paused');
 await restart(false);await open();await state('paused');
 assert.equal((await readyKeys()).length,partial.length);
 note('rotate, pause, close Chromium, relaunch and resume',{verified:partial.length});
 const from=requests.length;
 await act('download');await state('loading');
 const during=await measure();
 slow=false;
 // Closing settings must not cancel an active transfer.
 await close();await open();
 await state('ready');
 const received=requests.slice(from).filter(r=>!['sw.js','offline-manifest.json'].includes(r.file));
 assert.equal(received.filter(r=>partial.includes(A.files.find(f=>f.url===r.file)?.sha256)).length,0);
 const usage=await p.evaluate(async()=> (await navigator.storage.estimate()).usage);
 await sc('ready');
 note('full pack and continued interaction',{received:received.length,bytes:received.reduce((s,r)=>s+r.size,0),usage,during});
 const seen=requests.length;
 await restart(true);await open();await state('ready');
 const sound=await p.evaluate(async()=>{
  const u='assets/lobby/bgm.mp3';
  const partial=await fetch(u,{headers:{Range:'bytes=12-27'}});
  const total=await (await fetch(u)).arrayBuffer();
  const sample=await partial.arrayBuffer();
  const audio=new AudioContext();await audio.resume();
  const peaks=[],seconds=[];
  for(const [i,buffer] of [total,await (await fetch('assets/sfx/beta0912/compress.wav')).arrayBuffer()].entries()){
   const src=audio.createBufferSource(),meter=audio.createAnalyser();
   src.buffer=await audio.decodeAudioData(buffer.slice(0));src.loop=true;
   src.connect(meter);meter.connect(audio.destination);src.start(0,src.buffer.duration/2);
   const begin=audio.currentTime,limit=performance.now()+30000;
   const signal=new Float32Array(meter.fftSize);
   let peak=0;
   while(performance.now()<limit&&audio.currentTime-begin<1.8){
    await new Promise(resolve=>setTimeout(resolve,40));
    meter.getFloatTimeDomainData(signal);
    peak=signal.reduce((v,n)=>Math.max(v,Math.abs(n)),peak);
   }
   peaks.push(peak);seconds.push(audio.currentTime-begin);src.stop();
   if(!i){await audio.suspend();await audio.resume();}
  }
  await audio.close();
  return {status:partial.status,range:partial.headers.get('Content-Range'),length:sample.byteLength,
   complete:total.byteLength,same:new Uint8Array(sample).every((b,i)=>new Uint8Array(total)[i+12]===b),peaks,seconds};
 });
 console.log('audio meters',sound);assert.equal(sound.status,206);assert.equal(sound.length,16);assert.ok(sound.complete>100000&&sound.same&&sound.peaks.every(n=>n>0)&&sound.seconds.every(n=>n>=1.8));
 assert.equal(requests.length,seen);
 note('offline Chromium process restart, Range, suspend and audio output',sound);
 const lost=A.files.find(f=>/\/01_hit\.(png|webp)$/.test(f.url));
 await close();
 assert.ok(await p.evaluate(async h=>(await caches.open('syntaxatlas:/SyntaxAtlas/:verified-v1')).delete('.files/'+h),lost.sha256));
 await open();await state('lost');
 network=true;await ctx.setOffline(false);
 await act('download');await state('ready');
 note('missing content detected and repaired');
 const first=performance.now();
 await ctx.setOffline(true);
 await p.waitForFunction(()=>!navigator.onLine);
 const start=requests.length;
 live=b;
 await ctx.setOffline(false);
 await state('update-ready');
 await checkBuild(A.buildId);
 assert.equal(await status().getAttribute('data-next-build'),B.buildId);
 const changed=requests.slice(start).filter(r=>!['sw.js','offline-manifest.json'].includes(r.file));
 assert.ok(changed.length>0);
 assert.equal(changed.filter(r=>/\.(?:png|woff2|mp3|wav)$/.test(r.file)).length,0);
 for(const r of changed.filter(r=>r.file.endsWith('.webp'))){
  const candidate=B.files.find(f=>f.url===r.file);
  assert.ok(candidate&&!A.files.some(f=>f.sha256===candidate.sha256),'unchanged WebP was downloaded');
 }
 const peak=await p.evaluate(async()=> (await navigator.storage.estimate()).usage);
 await p.setViewportSize({width:390,height:844});await status().scrollIntoViewIfNeeded();await sc('staged');
 note('automatic online update, settings defers activation',{ms:Math.round(performance.now()-first),bytes:changed.reduce((t,r)=>t+r.size,0),files:changed.length,peak});
 const other=await ctx.newPage();
 await other.goto(base+'#lobby');
 await other.locator('#start-run').waitFor({state:'attached'});
 await p.bringToFront();
 await act('apply');
 await expect(p.locator('#toast')).toContainText('다른 Syntax Atlas',{timeout:20000});
 await checkBuild(A.buildId);await other.close();
 note('other active tab prevents application');
 // A blocked storage boot tests the rollback handshake, without touching a
 // save or replacing the package. The failure applies to one navigation only.
 await p.addInitScript(()=>{
  if(sessionStorage.getItem('storage-fault')==='once'){
   sessionStorage.removeItem('storage-fault');
   sessionStorage.setItem('fault-applied','true');
   Object.defineProperty(window,'indexedDB',{value:undefined});
  }
 });
 await open();await state('update-ready');
 await p.evaluate(()=>sessionStorage.setItem('storage-fault','once'));
 await act('apply');
 await p.waitForFunction(()=>sessionStorage.getItem('fault-applied')&&!!indexedDB);
 await checkBuild(A.buildId);
 await containsRecord();
 await open();await state('error');
 await expect(status()).toContainText('이전 버전');
 note('boot failure, one rollback and preserved profile');
 await act('check');await state('update-ready');
 await act('later');
 await checkBuild(A.buildId);
 await restart(false,true);
 await checkBuild(B.buildId);
 await open();await state('ready');
 await containsRecord();
 note('defer now and activate on next launch');
}
async function freshB(){
 live=b;
 await launch();
 await lobby();
 await open();await state('idle');await close();
 await p.locator('#player-name').fill(profileName);
 await p.locator('#start-run').tap();
 await p.locator('#start-battle').waitFor();
 await p.evaluate(async()=>{
  localStorage.setItem('other-app','keep');
  await (await caches.open('another-project')).put('/OtherGame/value',new Response('safe'));
 });
 await p.goto(base+'#lobby');
 await p.locator('#start-run').waitFor({state:'attached'});
 await open();await state('idle');
 await act('download');await state('ready');
 await containsRecord();
 note('fresh full pack and stored profile');
}
try{
 if(process.argv.includes('--remove-only'))await freshB();
 else await upgrade();
 await act('remove');
 const removalStart=performance.now();
 await p.getByRole('button',{name:'자료 삭제',exact:true}).tap();
 await expect(p.locator('#toast')).toContainText('자료를 삭제');
 assert.ok((await readyKeys()).length<20);
 const sentinel=await p.evaluate(async()=>[localStorage.getItem('other-app'),await (await (await caches.open('another-project')).match('/OtherGame/value')).text()]);
 assert.deepEqual(sentinel,['keep','safe']);
 await containsRecord();
 note('delete pack only, keep profile and unrelated data',{ms:Math.round(performance.now()-removalStart)});
 await close();
 await p.locator('#continue-run').tap();
 await p.locator('#start-battle').tap();
 await p.locator('#first-battle-start, .hand-section').first().waitFor();
 if(await p.locator('#first-battle-start').count())await p.locator('#first-battle-start').tap();
 await p.locator('.hand-section').waitFor();
 const held=await p.evaluate(()=>({href:location.href,start:performance.timeOrigin}));
 assert.match(held.href,/#game$/);
 await p.evaluate(()=>{
  navigator.serviceWorker.addEventListener('message',e=>{
   if(e.data?.atlas==='status'&&e.data.state==='update-ready')window.readyUpdate=e.data.next;
  });
 });
 await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);
 live=a;await ctx.setOffline(false);
 await p.waitForFunction(id=>window.readyUpdate===id,A.buildId,{timeout:45000});
 await expect(p.locator('html')).toHaveAttribute('data-build-id',B.buildId);
 assert.deepEqual(await p.evaluate(()=>({href:location.href,start:performance.timeOrigin})),held);
 await sc('battle-held');
 note('reverse-generation update held during resumed run',{active:B.buildId,prepared:A.buildId});
 assert.deepEqual(report.errors,[]);
 report.status='PASS';
}finally{
 if(report.status!=='PASS'&&p&&!p.isClosed())await sc('failure').catch(()=>{});
 await writeFile(join(out,'extended.json'),JSON.stringify(report,null,2));
 await ctx?.close();server.close();server.closeAllConnections();
}
