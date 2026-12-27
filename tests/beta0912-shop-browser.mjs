import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {installRecorder,record} from './helpers/record912.mjs';

// 3rd battle outcome, inventory and gold are assigned as in beta099. From
// IndexedDB resume on, all commands, rerenders, sounds and saves use main.
const before=process.argv.includes('--before'),quick=process.argv.includes('--quick');
const dir=process.env.SB_SHOP_OUT??'.local-validation/beta0912/shops';
await mkdir(dir,{recursive:true});
const media=process.argv.includes('--media');
const server=await createServer({root:before?'../beta0912-base':'.',base:'/',server:{host:'127.0.0.1',port:(before?5313:5312)+(media?20:quick?24:0),strictPort:true,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],browser=await chromium.launch({args:['--disable-background-timer-throttling']});
const profile=before?'before':'after',rows=[];
let status=0;
try{
for(const [width,height] of (quick?[[390,844]]:media?[[390,844],[1366,768]]:[[390,844],[844,390],[360,800],[740,360],[1024,768],[768,1024],[1366,768],[1920,1080]])){
 const touch=width<=1024;
 const open=()=>browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
 let page=await open();
 const observe=async()=>{
  // Keep Vite's normal module cache for refresh; block remote HTTPS and WebSockets.
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs',{urls:['https://*','wss://*']});

  await installRecorder(page);
  page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(140000);
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 };
 const errors=[];
 await observe();
 const tap=async selector=>{
  const locator=typeof selector==='string'?page.locator(selector):selector;
  if(touch)await locator.tap();else await locator.click();
 };
 const shot=key=>page.screenshot({path:dir+'/'+profile+'-'+width+'-'+key+'.png'});
 const btn=name=>page.getByRole('button',{name,exact:true}).first();
 const service='[data-service-kind=RUNE_UPGRADE] button';
 const select=id=>'dialog[open] .rune-upgrade-option[data-rune-id="rune.'+id+'"] button';
 const seed=async fixture=>{
  await page.route('**/seed.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Shop QA</title>'}),{times:1});
  await page.goto(base+'seed.html');
  await page.unroute('**/seed.html');
  await page.evaluate(async fixture=>{
   const {shop099}=await import('/tests/helpers/shop099.js');
   const {LocalStore}=await import('/src/services/localStore.js');
   const {registry}=await import('/src/data/language/index.js');
   const c=shop099(fixture);
   const db=await new LocalStore({registry}).init(),profile=c.getProfile();
   await db.saveProfile(profile);
   await db.writeProgress(profile.playerId,null,c.getState(),{localOnly:true});
   db.db.close();
  },fixture);
  await page.goto(base);
  await page.locator('#continue-run').waitFor({timeout:80000});
  await tap('#continue-run');
 };
 const watch=()=>page.evaluate(()=>{
  window.samples=[];
  window.watchDone=new Promise(resolve=>{
   const observer=new MutationObserver(()=>{
    if(!document.querySelector('.shop-page')||document.querySelector('dialog[open]'))return;
    observer.disconnect();
    const start=performance.now();
    for(const at of [0,250,342,600,820,1800]){
     setTimeout(()=>{
      const note=document.querySelector('.rune-shop-success'),r=note?.getBoundingClientRect();
      const controls=[...document.querySelectorAll('.shop-footer button')].map(b=>{
       const c=b.getBoundingClientRect(),hit=document.elementFromPoint(c.x+c.width/2,c.y+c.height/2);
       const edges=[c.left+6,c.right-6].every(x=>document.elementFromPoint(x,c.top+c.height/2)?.closest('button')===b);
       return {tap:hit?.closest('button')===b,edges,at:Math.floor(c.top),cover:hit?.tagName,overlap:!!r&&r.left<c.right&&r.right>c.left&&r.top<c.bottom&&r.bottom>c.top};
      });
      window.samples.push({at,ms:Math.round(performance.now()-start),controls,note:note?.innerText,locked:note?.dataset.locked,
       art:!!note?.querySelector('img')?.naturalWidth,clipped:r&&(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth)});
      if(at===1800)resolve(window.samples);
     },at);
    }
   });
   observer.observe(document.getElementById('app'),{childList:true});
  });
 });
 const finish=async key=>{
  await page.waitForTimeout(230);
  await shot(key);
  const result=await page.evaluate(()=>window.watchDone);
  rows.push({key,width,height,result});
  console.log(profile,width,key,result[2]);
  if(!before){
   if(result.some(f=>f.controls.some(c=>!c.tap||c.overlap)))console.error('layout',await page.evaluate(()=>[...document.querySelectorAll('#app,.shop-page,.shop-shelves,.shop-inventory,.shop-services,.shop-notices,.shop-footer,.shop-footer button')].map(e=>[e.className,e.scrollTop,e.scrollHeight,e.getBoundingClientRect().top,e.getBoundingClientRect().height,getComputedStyle(e).display,getComputedStyle(e).overflow])));
   for(const frame of result){
    assert.ok(frame.controls.length===2&&frame.controls.every(c=>c.tap&&c.edges&&!c.overlap),JSON.stringify(frame));
    assert.ok(!frame.clipped);
   }
   assert.equal(result[3].art,true);
   assert.equal(result[key==='topaz'?4:3].locked,'true');
  }
  return result[3].note;
 };
 try{
  await seed({runes:{past:1,adverbs:2}});
  await page.locator('.shop-page').waitFor();
  const next=btn('다음 상품');
  if(await next.isVisible()&&!await next.isDisabled())await tap(next);
  const label=()=>page.locator('.shop-pager').textContent();
  const original=await label();
  await tap('.shop-notices > summary');
  const product=page.locator('.shop-item:visible[data-item-kind=CARD] button.primary').first();
  await shot('shop');
  if(touch)await tap(product);else{await product.focus();await page.keyboard.press('Enter');}
  await page.locator('.shop-item[data-purchased=true]').waitFor({state:'attached'});
  await shot('buy');
  if(!before){
   assert.equal(await label(),original);
   const focus=await page.evaluate(()=>document.activeElement.closest('[data-item-id]')?.dataset.purchased);
   assert.equal(focus,'true','purchase focus');
   if(width===768||width===1024){
    await page.setViewportSize({width:390,height:844});
    await page.waitForTimeout(380);
    assert.ok(await page.locator('.shop-item[data-purchased=true]').isVisible());
    await page.setViewportSize({width,height});
    await page.waitForTimeout(380);
    assert.ok(await page.locator('.shop-item[data-purchased=true]').isVisible());
   }
   if(width===844||width===740)assert.ok(await page.locator(service).evaluate(e=>e.getBoundingClientRect().height>=40));
   assert.equal(await page.locator('.shop-notices').getAttribute('open'),'');
  }
  if(!before&&width===390){
   for(const target of [btn('사전'),'#save-shop']){
    await tap(target);
    await page.locator('dialog[open]').last().waitFor();
    await page.keyboard.press('Escape');
    await page.locator('dialog[open]').last().waitFor({state:'hidden'});
    assert.equal(await label(),original);
    assert.equal(await page.locator('.shop-notices').getAttribute('open'),'');
   }
  }
  await tap(service);
  await tap(select('adverbs'));
  await tap('#cancel-rune-upgrade');
  assert.equal(await page.locator('.rune-shop-success').count(),0);
  await tap(select('adverbs'));
  await page.waitForTimeout(300);
  const stop=width===390&&!quick?await record(page,dir+'/'+profile+'-shop.webm'):null;
  await watch();
  await tap('#confirm-rune-upgrade');
  const note=await finish('service');
  if(stop)await stop();
  await shot('settled');
  if(!before){
   assert.match(note,/비취 룬 Lv.2 → Lv.3 · −16골드/);
   assert.match(note,/\+35점\s*→\s*\+80점/);
   assert.equal(await label(),original);
   assert.equal(await page.locator('.shop-notices').getAttribute('open'),'');
  }
  if(width===390||width===1366){
   await tap(service);await tap(select('past'));await watch();await tap('#confirm-rune-upgrade');
   const item=await finish('item');
   if(!before)assert.match(item,/화석 룬 Lv.1 → Lv.2 · −10골드/);
   const gold=await page.locator('[data-shop-gold]').textContent();
   await page.reload();await tap('#continue-run');
   assert.equal(await page.locator('[data-shop-gold]').textContent(),gold);
   assert.equal(await page.locator('.rune-shop-success').count(),0);
  }
  await page.close();
  page=await open();await observe();
  await seed({reward:true,runes:{svoo:1}});
  await btn('강화하기').waitFor();
  await page.waitForTimeout(1000);
  const stopReward=width===1366&&!quick?await record(page,dir+'/'+profile+'-reward.webm'):null;
  await watch();
  await tap(btn('강화하기'));
  const reward=await finish('topaz');
  if(stopReward)await stopReward();
  if(!before)assert.match(reward,/×1.70\s*→\s*×2.40/);
  if(width===390||width===1366){
   await tap('#leave-shop');
   assert.ok(await page.locator('dialog[open]').count());
  }
  assert.deepEqual(errors,[]);
 }catch(e){
  status=1;
  console.error(width,String(e.stack),await page.locator('body').innerText({timeout:2000}).then(t=>t.slice(0,200)).catch(()=>null));
  await shot('issue').catch(()=>{});
  if(quick)break;
 }finally{await page.close()}
}
}finally{
 await writeFile(dir+'/'+profile+(media?'-media':quick?'-quick':'')+'-main.json',JSON.stringify(rows,null,2));
 await browser.close();await server.close();
}
process.exitCode=status;
