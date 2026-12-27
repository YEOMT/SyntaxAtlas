// Short additional shop audit. One touch browser, one real local save,
// then fixture-driven controller transactions in the same renderer.
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const vite=await createServer({base:'/',server:{host:'127.0.0.1',port:5341,strictPort:true,watch:null,hmr:false},optimizeDeps:{noDiscovery:true,include:[]}});
await vite.listen();
const url=vite.resolvedUrls.local[0];
const browser=await chromium.launch({args:['--disable-gpu']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(12000);
 p.setDefaultNavigationTimeout(140000);
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await p.route('**/seed.html',r=>r.fulfill({body:'<!doctype html><title>Local QA</title>',contentType:'text/html'}));
 await p.goto(url+'seed.html');
 const player=await p.evaluate(async()=>{
  const {shop099}=await import('/tests/helpers/shop099.js');
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const c=shop099({runes:{past:1,adverbs:2}}),profile=c.getProfile(),db=await new LocalStore({registry}).init();
  await db.saveProfile(profile);
  await db.writeProgress(profile.playerId,null,c.getState(),{localOnly:true});
  db.db.close();
  return profile.playerId;
 });
 await p.goto(url);
 await p.locator('#continue-run').tap({timeout:70000});
 const tap=s=>p.locator(s).tap();
 await tap('.shop-pager button:last-child');
 await tap('.shop-notices>summary');
 const service='[data-service-kind=RUNE_UPGRADE] button';
 const pay=async key=>{
  await tap(service);
  await tap('dialog[open] .rune-upgrade-option[data-rune-id="rune.'+key+'"] button');
  await tap('#confirm-rune-upgrade');
 };
 await p.evaluate(()=>{
  window.presses=[];
  document.addEventListener('pointerdown',event=>{
   const b=event.target.closest('#leave-shop,#save-shop');
   if(b)window.presses.push({id:b.id,active:!!document.querySelector('.rune-shop-success')});
  },true);
 });
 await pay('adverbs');
 await tap('#save-shop');
 await tap('dialog[open] button[aria-label="슬롯 1 저장"]');
 await p.getByText('슬롯 1에 저장했습니다.',{exact:true}).waitFor();
 await p.keyboard.press('Escape');
 const restore=await p.evaluate(async id=>{
  const {shop099}=await import('/tests/helpers/shop099.js');
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init(),run=await db.loadRun(id,1);
  db.db.close();
  const c=shop099(),res=c.restoreRun(run),s=c.getState();
  return {ok:res.ok,gold:s.economy.gold,level:s.runes.instances['assigned.adverbs']?.level,used:s.shop.services.RUNE_UPGRADE.used};
 },player);
 console.log('manual slot',restore);
 assert.deepEqual(restore,{ok:true,gold:74,level:3,used:true});
 assert.equal(await p.locator('.shop-notices').getAttribute('open'),'');
 assert.match(await p.locator('.shop-pager').innerText(),/상품 3/);
 await pay('past');
 await tap('#leave-shop');
 await tap('dialog[open] button.primary');
 await p.locator('.shop-page').waitFor({state:'detached'});
 const presses=await p.evaluate(()=>window.presses);
 console.log('presses',presses);
 assert.equal(await p.locator('.rune-promotion-area').count(),0);
 assert.deepEqual(presses.map(b=>b.id),['save-shop','leave-shop']);
 await p.evaluate(async()=>{
  const {shop099}=await import('/tests/helpers/shop099.js');
  const {renderShop}=await import('/src/ui/shop.js');
  const {showTransactionFeedback}=await import('/src/ui/transactionFeedback.js');
  const {createShop}=await import('/src/game/shop.js');
  const root=document.querySelector('#app');
  let cleanup,fx;
  window.resetVisit=()=>{
   cleanup?.();fx?.();
   const c=shop099({runes:{adverbs:2}});
   const draw=()=>{
    cleanup=renderShop(root,c.getState(),{onSaves(){},command(cmd){
     const b=c.getState(),result=c.dispatch(cmd);
     if(result.ok){
      // Match main's successful shop dispatch: close the top-layer dialog
      // before rendering the new shelf and its nonblocking receipt.
      document.querySelectorAll('dialog.app-dialog[open]').forEach(d=>d.close());
      cleanup();fx?.();draw();
      fx=showTransactionFeedback(root,b,c.getState(),result,cmd);
     }
     return result;
    }});
   };
   draw();
   window.nextStore=()=>{
    const s=c.getState();
    const first=s.shop.shopId;
    // A new post-boss store in the same run, without playing the intervening rounds.
    s.shop.closed=true;
    s.status='STAGE_INTRO';s.progress={...s.progress,battleNumber:13,roundIndex:0,stageId:'stage.04'};
    s.milestoneIds.push('STAGE2_CLEAR','STAGE3_CLEAR');
    createShop(s);s.status='SHOP';
    cleanup();fx?.();
    cleanup=renderShop(root,s,{onSaves(){}});
    return {different:s.shop.shopId!==first,open:root.querySelector('.shop-notices').open,
     first:!root.querySelector('.shop-item').hidden,scroll:root.querySelector('.shop-shelves').scrollTop};
   };
  };
 });
 for(const [width,height] of [[390,844],[360,800],[740,360],[844,390],[768,1024],[1024,768],[1366,768],[1920,1080]]){
  await p.setViewportSize({width,height});
  await p.waitForTimeout(170);
  await p.evaluate(()=>window.resetVisit());
  const next=p.locator('.shop-pager button').last();
  if(await next.isVisible())await next.tap();
  await tap('.shop-notices>summary');
  const page=await p.locator('.shop-pager').textContent();
  await p.locator('.shop-item[data-item-kind=CARD]:visible button.primary').first().tap();
  await p.evaluate(()=>{
   window.readbackReady=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Missing upgrade receipt')),8000);
    const monitor=new MutationObserver(()=>{
     if(document.querySelector('.rune-shop-success')){
      monitor.disconnect();
      clearTimeout(timer);
      setTimeout(()=>resolve(window.readback()),425);
     }
    });
    monitor.observe(document.body,{childList:true,subtree:true});
   });
   window.readback=()=>{
   const note=document.querySelector('.rune-shop-success')?.getBoundingClientRect();
   const buttons=[...document.querySelectorAll('.shop-footer button')];
   return {note:note?.toJSON(),buttons:buttons.map(b=>{const r=b.getBoundingClientRect();return [b.id,r.top,r.bottom,[6,r.width/2,r.width-6].map(x=>document.elementFromPoint(r.left+x,r.top+r.height/2)?.tagName)];}),page:document.querySelector('.shop-pager').textContent,open:document.querySelector('.shop-notices').open,
    purchased:!document.querySelector('.shop-item[data-purchased=true]').hidden,
    safe:!!note&&buttons.length===2&&buttons.every(b=>{
     const r=b.getBoundingClientRect();
     return note.bottom<=r.top&&[6,r.width/2,r.width-6].every(x=>document.elementFromPoint(r.left+x,r.top+r.height/2)?.closest('button')===b);
    })};
   };
  });
  await pay('adverbs');
  const visible=await p.evaluate(()=>window.readbackReady);
  console.log(width,height,visible);
  if(!visible.safe)await p.screenshot({path:'.local-validation/beta0912/shops/resume-'+width+'.png'});
  const {buttons,note,...asserted}=visible;
  try{assert.deepEqual(asserted,{page,open:true,purchased:true,safe:true});}catch(e){errors.push(width+' '+e.message);}
  if(width===390){
   const fresh=await p.evaluate(()=>window.nextStore());
   console.log('next shop',fresh);
   assert.deepEqual(fresh,{different:true,open:false,first:true,scroll:0});
  }
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await vite.close();}
