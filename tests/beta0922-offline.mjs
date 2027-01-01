// Run against two real builds. Only this browser context and its local server
// are affected by the cache corruption, quota override and network outage.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import {chromium} from 'playwright';

const [a,b,out]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const inventory=dir=>readFile(resolve(dir,'offline-manifest.json'),'utf8').then(JSON.parse);
const A=await inventory(a),B=await inventory(b),route='/SyntaxAtlas/';
assert.notEqual(A.buildId,B.buildId);
assert.notDeepEqual(await readFile(resolve(a,'sw.js')),await readFile(resolve(b,'sw.js')));
const old=A.files.find(f=>f.url.endsWith('/01_hit.png'));
const fresh=B.files.find(f=>f.url.endsWith('/01_hit.webp'));
assert(old&&fresh);
const types={'.html':'text/html;charset=UTF-8','.js':'text/javascript','.css':'text/css','.png':'image/png',
 '.webp':'image/webp','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.wav':'audio/wav',
 '.mp3':'audio/mpeg','.svg':'image/svg+xml','.json':'application/json'};
const report={old:A.buildId,candidate:B.buildId,steps:[],errors:[],status:'FAIL'};
const note=step=>{console.log('PASS',step);report.steps.push(step);};
const requests=[];
let live=a;
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  assert(path.startsWith(route));
  const file=path.slice(route.length)||'index.html';
  assert(file==='sw.js'||file==='offline-manifest.json'||[...A.files,...B.files].some(f=>f.url===file));
  const body=await readFile(resolve(live,file));
  requests.push(file);
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port,base=origin+route;
const browser=await chromium.launch();
report.chromium=browser.version();
const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
ctx.setDefaultTimeout(120000);
ctx.on('page',p=>p.on('pageerror',e=>report.errors.push(e.message)));
let page;
const send=(atlas,id)=>page.evaluate(([atlas,id])=>new Promise((ok,fail)=>{
 const port=new MessageChannel();
 const timer=setTimeout(()=>fail(Error('no response '+atlas)),480000);
 port.port1.onmessage=e=>{clearTimeout(timer);ok(e.data);};
 navigator.serviceWorker.controller.postMessage({atlas,id},[port.port2]);
}),[atlas,id]);
const change=(file,mode)=>page.evaluate(async([file,mode])=>{
 const cache=await caches.open('syntaxatlas:/SyntaxAtlas/:verified-v1');
 const key='.files/'+file.sha256;
 const response=await cache.match(key);
 if(!response)throw Error('Missing fixture: '+file.url);
 if(mode==='drop')return cache.delete(key);
 const bytes=new Uint8Array(await response.arrayBuffer());
 bytes[0]^=1;
 await cache.put(key,new Response(bytes,{headers:response.headers}));
 return true;
},[file,mode]);
const here=async build=>{
 await page.waitForFunction(id=>document.documentElement.dataset.buildId===id,build.buildId);
 await page.locator('#start-run').waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('other-project')),'untouched');
};
try{
 page=await ctx.newPage();
 await page.goto(base+'#lobby');
 await page.getByTestId('offline-open').tap();
 await page.locator('[data-testid=offline-status][data-state=idle]').waitFor();
 await page.evaluate(()=>localStorage.setItem('other-project','untouched'));
 await page.getByTestId('offline-download').tap();
 await page.locator('[data-testid=offline-status][data-state=ready]').waitFor({timeout:480000});
 await page.reload();
 await here(A);
 await page.getByTestId('offline-open').tap();
 await page.locator('[data-testid=offline-status][data-state=ready]').waitFor();
 assert(await change(old,'drop'));
 assert.equal((await send('snapshot',A.buildId)).state,'lost');
 const time=await page.evaluate(()=>performance.timeOrigin);
 live=b;
 await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
 await page.waitForFunction(async()=>{
  const reg=await navigator.serviceWorker.ready;
  return reg.waiting?.state==='installed'&&reg.active===navigator.serviceWorker.controller;
 });
 const held=await send('check',A.buildId);
 report.waiting={state:held.state,remaining:held.remaining,next:held.next,received:held.received};
 assert.equal(held.state,'lost');
 assert.equal(held.remaining,0);
 assert.equal(held.next,null);
 assert.equal(await page.evaluate(()=>performance.timeOrigin),time);
 note('old worker retains A with missing PNG while verified B waits');
 // Close every controlled tab, allowing the waiting script to take over.
 const blank=await ctx.newPage();
 await page.close();
 page=blank;
 await page.goto(origin+'/preroll');
 await page.waitForFunction(async()=>{
  const reg=await navigator.serviceWorker.getRegistration('/SyntaxAtlas/');
  return reg?.active?.state==='activated'&&!reg.waiting;
 });
 await page.goto(base+'#lobby');
 await here(B);
 await page.getByTestId('offline-open').tap();
 await page.locator('[data-testid=offline-status][data-state=ready]').waitFor({timeout:480000});
 const state=await send('snapshot',B.buildId);
 report.reopened={state:state.state,active:state.active,complete:state.complete};
 assert(state.complete&&state.active===B.buildId);
 note('normal worker activation on last-tab close, B applies on lobby return');
 const start=requests.length;
 assert(await change(fresh,'corrupt'));
 const repaired=await send('check',B.buildId);
 report.repaired={files:repaired.files,received:repaired.received};
 assert(repaired.complete&&repaired.files===1&&repaired.received===fresh.size);
 assert.equal(requests.slice(start).filter(f=>f===fresh.url).length,1);
 note('same-size corrupt WebP repaired with one download');
 await ctx.setOffline(true);
 await page.reload();
 await here(B);
 assert.equal(await page.evaluate(async path=>(await fetch(path)).headers.get('content-type'),fresh.url),'image/webp');
 note('B opens offline and serves WebP');
 const entry=B.files.find(f=>f.url.endsWith('.js'));
 assert(await change(entry,'drop'));
 await page.reload();
 const retry=page.getByRole('button',{name:'자료 다시 받기'});
 await retry.waitFor();
 await ctx.setOffline(false);
 await retry.tap();
 await here(B);
 note('broken shell offers explicit repair without deleting storage');
 await page.getByTestId('offline-open').tap();
 await page.locator('[data-testid=offline-status][data-state=ready]').waitFor();
 await send('remove',B.buildId);
 const cdp=await ctx.newCDPSession(page);
 const quota=quotaSize=>cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize});
 await quota(12000000);
 const insufficient=await send('download',B.buildId);
 report.lowQuota=insufficient.reason;
 assert.equal(insufficient.reason,'space');
 await here(B);
 await quota(2000000000);
 assert((await send('download',B.buildId)).complete);
 note('new worker reports low quota and retries after space is available');
 assert.deepEqual(report.errors,[]);
 report.status='PASS';
}finally{
 await writeFile(resolve(out,'recovery.json'),JSON.stringify(report,null,2)+'\n');
 await browser.close();
 server.close();server.closeAllConnections();
}
