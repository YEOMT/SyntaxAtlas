/* Copied verbatim to sw.js. A verified content store and one atomic metadata
 * response join all versions. No student records, Auth or API responses here.
 * Worker installation follows the browser's normal lifecycle. */
const scope=self.registration.scope;
const prefix='syntaxatlas:/SyntaxAtlas/:';
const contentKey=prefix+'verified-v1',metaKey=prefix+'pack-v1';
const marker=scope+'.pack',key=f=>scope+'.files/'+f.sha256;
const shell=f=>/\.(?:m?js|css|html|webmanifest)$/.test(f.url);
const required=pack=>pack?.files.filter(f=>pack.full||shell(f))??[];
const total=files=>files.reduce((n,f)=>n+f.size,0);
let serving,work,progress;
const inScope=url=>url.startsWith(scope)&&new URL(scope).pathname==='/SyntaxAtlas/';
const windows=async()=> (await self.clients.matchAll({includeUncontrolled:true,type:'window'})).filter(c=>inScope(c.url));

async function metadata(){
 const response=await (await caches.open(metaKey)).match(marker);
 return response?response.json():{};
}
async function save(meta){
 await (await caches.open(metaKey)).put(marker,new Response(JSON.stringify(meta)));
 serving=Promise.resolve(byURL(meta.active));
}
function byURL(pack){return new Map(pack?.files.map(f=>[new URL(f.url,scope).pathname,f]));}
async function collect(meta){
 const keep=new Set([meta.active,meta.previous,meta.next,meta.draft].flatMap(required).map(key));
 const store=await caches.open(contentKey);
 for(const req of await store.keys())if(!keep.has(req.url))await store.delete(req);
}
async function publish(data){
 progress=data;
 for(const c of await windows())c.postMessage({atlas:'status',...data});
 return data;
}
const code=e=>e.name==='QuotaExceededError'?'space':e.message==='integrity'?'integrity':
 e.message==='space'?'space':e.message==='paused'?'paused':e.message==='unavailable'?'unavailable':'network';
const check=(test,message='integrity')=>{if(!test)throw new Error(message);};
async function sha(bytes){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
// Give visible battle assets priority over background transfers. Foreground
// fetches can reuse the normal HTTP cache, with the same byte/hash check.
let waitingPlayers=0;
async function fetchOK(url,signal){
 const timeout=new AbortController();
 const stop=()=>timeout.abort();
 const timer=setTimeout(stop,45000);
 signal?.addEventListener('abort',stop,{once:true});
 try{
  signal?.throwIfAborted();
  const r=await fetch(url,{cache:signal?'no-store':'default',priority:signal?'low':'auto',redirect:'error',signal:timeout.signal,credentials:'omit'});
  check(r.status===200,'network');
  return {bytes:await r.arrayBuffer(),mime:r.headers.get('Content-Type')||''};
 }finally{
  clearTimeout(timer);
  signal?.removeEventListener('abort',stop);
 }
}
async function manifest(signal){
 const {bytes}=await fetchOK(scope+'offline-manifest.json',signal);
 const {files,integrity,buildId}=JSON.parse(new TextDecoder().decode(bytes));
 check(/^[a-f0-9]{24}$/.test(buildId)&&Array.isArray(files)&&files.length);
 check(integrity===await sha(new TextEncoder().encode(JSON.stringify(files))));
 const urls=new Set();
 for(const f of files){
  check(typeof f.url==='string'&&/^[\w./-]+$/.test(f.url)&&!f.url.split('/').some(p=>!p||p==='.'||p==='..'));
  check(!urls.has(f.url)&&!['sw.js','offline-manifest.json'].includes(f.url));
  check(Number.isSafeInteger(f.size)&&f.size>=0&&/^[a-f0-9]{64}$/.test(f.sha256));
  urls.add(f.url);
 }
 check(urls.has('index.html')&&urls.has('manifest.webmanifest')&&files.some(f=>f.url.endsWith('.js')));
 return {buildId,files};
}
async function verified(f,signal){
 const {bytes,mime}=await fetchOK(scope+f.url,signal);
 check(bytes.byteLength===f.size&&await sha(bytes)===f.sha256);
 check(!/text\/html/i.test(mime)||f.url.endsWith('.html'));
 return new Response(bytes,{headers:{'Content-Type':mime,'Content-Length':String(bytes.byteLength),'Accept-Ranges':'bytes'}});
}
const fetching=new Map();
function shared(f,signal){
 if(!fetching.has(f.sha256)){
  fetching.set(f.sha256,verified(f,signal).finally(()=>fetching.delete(f.sha256)));
 }
 return fetching.get(f.sha256).then(r=>r.clone());
}
async function digestMatches(store,f){
 const r=await store.match(key(f));
 if(!r||r.status!==200)return false;
 const bytes=await r.arrayBuffer();
 return bytes.byteLength===f.size&&await sha(bytes)===f.sha256;
}
async function available(store){return new Set((await store.keys()).map(r=>r.url));}
function packStatus(meta,have){
 const wanted=meta.draft??meta.next??meta.active;
 const absent=pack=>required(pack).filter(f=>!have.has(key(f)));
 const complete=meta.active?.full&&!absent(meta.active).length;
 const missing=wanted?.files.filter(f=>!have.has(key(f)))??[];
 const incomplete=meta.active?.full&&!complete;
 const next=meta.next&&!absent(meta.next).length&&!incomplete?meta.next.buildId:null;
 return {
  state:next?'update-ready':meta.draft?.full?'paused':incomplete?'lost':complete?'ready':'idle',
  active:meta.active?.buildId,next,complete:!!complete,
  bytes:total(wanted?.files??[]),remaining:total(missing),stored:total((wanted?.files??[]).filter(f=>have.has(key(f)))),
  full:!!wanted?.full
 };
}
async function status(meta,store){return packStatus(meta,await available(store));}

// One bounded pool across all tabs; checkpoint each file by its verified hash.
// Never switch the active generation while writing individual files.
async function stage(meta,store,action,abort,id){
 const {signal}=abort;
 const obj=await manifest(signal);
 if(!meta.active&&obj.buildId!==id)throw new Error('integrity');
 const full=action==='download'||!!(meta.active?.full||meta.next?.full||meta.draft?.full);
 const retry=action==='check'||action==='download';
 const active=meta.active;
 if(!retry&&meta.blocked===obj.buildId)return {...await status(meta,store),state:'error',reason:'rollback'};
 if(!retry&&meta.draft?.full&&(!active?.full||meta.paused))return status(meta,store);
 const pack={...obj,full};
 const have=await available(store);
 const needed=[...new Map(required(pack).map(f=>[f.sha256,f])).values()];
 const missing=needed.filter(f=>!have.has(key(f)));
 const initial=packStatus(meta,have);
 if(!retry&&!missing.length&&(meta.next??active)?.buildId===obj.buildId)return initial;
 if(!retry&&initial.state==='lost')return initial;
 delete meta.paused;
 meta.draft=pack;
 if(meta.next&&meta.next.buildId!==pack.buildId)delete meta.next;
 await save(meta);
 await collect(meta);
 const size=total(needed);
 let bytes=size-total(missing),files=0,read=0;
 const emit=()=>publish({...initial,state:'loading',bytes:size,remaining:size-bytes,stored:bytes,full,
  received:read,files,reused:needed.length-missing.length});
 await emit();
 let space;
 try{space=await navigator.storage?.estimate?.();}catch{/* an unknown estimate is not a failed write */}
 if(space&&Number.isFinite(space.usage)&&space.quota>0)
  check(space.quota-space.usage>=total(missing)+Math.min(8*1024*1024,total(missing)*.04),'space');
 // Reuse completed chunks on resume, but repair an entry whose bytes no
 // longer match the stored hash. No unchanged media is fetched on updates.
 let cursor=0,failure,previous=0;
 async function consume(){
  while(cursor<needed.length){
   const f=needed[cursor++];
   signal.throwIfAborted();
   const exists=have.has(key(f));
   if(exists&&(!retry||await digestMatches(store,f)))continue;
   // Yield the network and digest work to on-screen images and sound when
   // the player changes scenes. There is no dependency on the download queue.
   while(waitingPlayers){
    await new Promise(resolve=>setTimeout(resolve,50));
    signal.throwIfAborted();
   }
   const r=await shared(f,signal);
   signal.throwIfAborted();
   await store.put(key(f),r);
   if(!exists)bytes+=f.size;
   files++;read+=f.size;
   if(Date.now()-previous>140){previous=Date.now();await emit();}
  }
 }
 await Promise.all([0,1,2].map(async()=>{
  try{await consume();}catch(e){failure??=e;abort.abort();}
 }));
 if(failure)throw failure;
 signal.throwIfAborted();
 const present=await available(store);
 check(needed.every(f=>present.has(key(f))),'unavailable');
 delete meta.draft;
 delete meta.blocked;
 if(!active||pack.buildId===active.buildId){
  meta.active=pack;
  delete meta.next;
 }else meta.next=pack;
 await save(meta);
 return {...packStatus(meta,present),received:read,files,reused:needed.length-files};
}

async function run(action,id,client,abort){
 const meta=await metadata(),store=await caches.open(contentKey);
 const anotherTab=async()=> (await windows()).some(c=>c.id!==client);
 switch(action){
 case 'snapshot':return status(meta,store);
 case 'rollback':
  if(meta.active?.buildId!==id||!meta.previous||await anotherTab())return {rolledBack:false};
  meta.blocked=id;meta.active=meta.previous;delete meta.previous;
  await save(meta);
  return {rolledBack:true};
 case 'boot':
  if(meta.previous&&meta.active?.buildId===id){
   delete meta.previous;
   await save(meta);
   if(!await anotherTab())await collect(meta);
  }
  return status(meta,store);
 case 'apply':{
  const current=await status(meta,store);
  if(!current.next||current.active!==id)return current;
  if(await anotherTab())return {...current,reason:'tabs'};
  for(const row of required(meta.next)){
   if(!await digestMatches(store,row)){
    await store.delete(key(row));
    return {...await status(meta,store),state:'error',reason:'integrity'};
   }
  }
  if(await anotherTab())return {...current,reason:'tabs'};
  meta.previous=meta.active;meta.active=meta.next;delete meta.next;
  await save(meta);
  return {applied:true};
 }
 case 'remove':
  if(await anotherTab())return {...await status(meta,store),reason:'tabs'};
  // Keep the small app shell until the browser updates it. Drop only
  // Syntax Atlas pack references and their now-unreachable verified data.
  if(meta.active)meta.active.full=false;
  delete meta.next;delete meta.draft;delete meta.previous;
  await save(meta);
  await collect(meta);
  return status(meta,store);
 default:
  try{return await stage(meta,store,action,abort,id);}
  catch(e){
   if(abort.signal.reason?.message==='paused'){
    meta.paused=true;await save(meta);
    return {...await status(meta,store),state:'paused'};
   }
   const current=await status(meta,store);
   if(action==='auto'&&current.complete&&code(e)==='network')return current;
   return {...current,state:'error',reason:code(e)};
  }
 }
}

async function handle({atlas:action,id},client){
 if(action==='pause'){
  work?.abort.abort(new Error('paused'));
  return work?.task??progress;
 }
 if(work){
  if(action==='snapshot'&&progress)return progress;
  const last=work;
  if(['auto','check','download'].includes(action)&&
     (action===last.action||action==='auto'&&['check','download'].includes(last.action)))return last.task;
  await last.task;
  return handle({atlas:action,id},client);
 }
 const abort=new AbortController();
 const task=run(action,id,client,abort)
  .catch(()=>({state:'error',reason:'unavailable'}))
  .then(result=>result.state?publish(result):result)
  .finally(()=>{work=null;});
 work={task,action,abort};
 return task;
}
self.addEventListener('message',event=>{
 if(!event.source?.url||!inScope(event.source.url)||!event.ports[0])return;
 if(!['download','check','apply','pause','snapshot','auto','boot','rollback','remove'].includes(event.data?.atlas))return;
 event.waitUntil(handle(event.data,event.source.id).then(result=>event.ports[0].postMessage(result)));
});

// Audio elements may seek with a byte range. Slice an already verified
// complete object and never put the partial response into the content store.
async function slice(r,range){
 const m=/^bytes=(\d*)-(\d*)$/.exec(range);
 if(!m||(!m[1]&&!m[2]))return r;
 const blob=await r.blob(),size=blob.size;
 const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
 const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
 if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 const headers=new Headers(r.headers);
 headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
 headers.set('Content-Length',String(end-start+1));
 return new Response(blob.slice(start,end+1),{status:206,headers});
}
async function serve(request,path){
 let f;
 try{
  serving??=metadata().then(meta=>byURL(meta.active));
  f=(await serving).get(path);
 }catch{serving=null;}
 if(!f)return fetch(request);
 const cached=await caches.match(key(f),{cacheName:contentKey}).catch(()=>null);
 if(cached)return request.headers.has('Range')?slice(cached,request.headers.get('Range')):cached;
 // The network must still match this generation. Never splice newer code
 // or media into an older in-progress battle after quota evictions.
 waitingPlayers++;
 try{
  const r=await shared(f);
  return request.headers.has('Range')?slice(r,request.headers.get('Range')):r;
 }catch{
  if(request.mode==='navigate')return new Response('<!doctype html><meta charset=utf-8><p>오프라인 자료가 부족해요. 인터넷 연결 후 자료를 다시 받아 주세요.</p><a href="./#lobby">다시 시도</a>',{status:503,headers:{'Content-Type':'text/html;charset=UTF-8'}});
  return Response.error();
 }finally{waitingPlayers--;}
}
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||!inScope(req.url))return;
 let path=new URL(req.url).pathname;
 if(path==='/SyntaxAtlas/')path+='index.html';
 if(!/\.(?:html|m?js|css|webmanifest|woff2?|png|jpe?g|svg|ico|mp3|wav|ogg|avif|webp|wasm|txt)$/i.test(path)||path==='/SyntaxAtlas/sw.js')return;
 e.respondWith(serve(req,path));
});
