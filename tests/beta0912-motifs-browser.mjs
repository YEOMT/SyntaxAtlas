// Browser integration for the promotion layer with isolated commerce fixtures.
// This exercises the real confirmation command, controller, artwork & SFX bank.
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {installRecorder,record} from './helpers/record912.mjs';
const dir=process.env.SB_SHOP_OUT??'.local-validation/beta0912/shops';
await mkdir(dir,{recursive:true});
const server=await createServer({base:'/',server:{host:'127.0.0.1',port:5319,strictPort:true,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],browser=await chromium.launch();
try{
 const errors=[],page=await browser.newPage({viewport:{width:768,height:560},hasTouch:true});
 page.on('pageerror',e=>errors.push(e.message));
 await installRecorder(page);
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await page.goto(base,{timeout:160000});
 await page.locator('#start-run').waitFor({timeout:90000});
 await page.touchscreen.tap(6,6);
 const keys=await page.evaluate(async()=>{
  const {shop099}=await import('/tests/helpers/shop099.js');
  const {renderShop}=await import('/src/ui/shop.js');
  const {prepareShopFeedback}=await import('/src/ui/runePromotion.js');
  const {shopRuneQuote}=await import('/src/game/shopRuneUpgrades.js');
  const {showTransactionFeedback}=await import('/src/ui/transactionFeedback.js');
  const {RUNE_FX_PROFILES}=await import('/src/ui/runeFxProfiles.js');
  const {runeArt}=await import('/src/ui/runeArt.js');
  const {audio}=await import('/src/services/audio.js');
  const root=document.querySelector('#app');
  if(!await audio.unlock())throw Error('Missing audio gesture');
  audio.setBgmVolume?.(0);
  await prepareShopFeedback(audio);
  const calls=[];
  const aud={
   cue(id,opts){const success=audio.cue(id,opts);calls.push({id,success,delay:opts.delayMs??0});return success;},
   cancelCues:key=>audio.cancelCues(key),
   play:id=>calls.push({fallback:id})
  };
  let cleanup,clear;
  window.exercise=async id=>{
   clear?.();cleanup?.();
   const c=shop099({runes:{[id.slice(5)]:2}}),b=c.getState();
   const targetRuneInstanceId=b.runes.orderedInstanceIds[0],q=shopRuneQuote(b,targetRuneInstanceId);
   const cmd={type:q.item?'SHOP_BUY':'SHOP_SERVICE',price:q.price,itemId:q.item?.itemId,shopId:b.shop.shopId,
    ...q.item?{}:{serviceKind:'RUNE_UPGRADE'},commandId:'verify.'+id,targetRuneInstanceId,expectedLevel:2,expectedRevision:b.revision};
   // In the game the confirmation contains the existing gem. Allow it to
   // decode before clicking so asset I/O is outside the measured receipt.
   const gem=runeArt(q.definition);
   await gem.querySelector('img').decode();
   const result=c.dispatch(cmd),a=c.getState();
   if(!result.ok)throw Error(result.message);
   cleanup=renderShop(root,a,{onSaves(){}});
   calls.length=0;
   clear=showTransactionFeedback(root,b,a,result,cmd,{audio:aud});
   showTransactionFeedback(root,b,a,result,cmd,{audio:aud});
   const panel=document.querySelector('.rune-shop-success');
   if(!panel)throw Error('missing receipt '+id);
   const img=panel.querySelector('img');
   await img.decode();
   await new Promise(r=>setTimeout(r,780));
   const r=panel.getBoundingClientRect();
   return {id,motif:panel.dataset.motif,name:panel.innerText,locked:panel.dataset.locked,rank:panel.querySelector('.promotion-rank').textContent,
    art:img.currentSrc.split('/').at(-1),color:panel.style.getPropertyValue('--promotion-color'),calls,
    clipped:r.width>innerWidth||r.bottom>innerHeight||panel.scrollWidth>panel.clientWidth+2,
    count:document.querySelectorAll('.rune-shop-success').length,expected:RUNE_FX_PROFILES[id].motif};
  };
  window.release=()=>{clear();cleanup()};
  return Object.keys(RUNE_FX_PROFILES);
 });
 await page.waitForTimeout(450);
 const stop=await record(page,dir+'/27-motifs.webm',{width:768,quality:73});
 const rows=[];
 for(const key of keys)rows.push(await page.evaluate(key=>window.exercise(key),key));
 await stop();
 await page.evaluate(()=>window.release());
 await writeFile(dir+'/27-motifs.json',JSON.stringify(rows,null,2));
 assert.equal(rows.length,27);
 for(const row of rows){
  const {id}=row;
  assert.equal(row.motif,row.expected,id);
  assert.equal(row.rank,'Lv.3',id);
  assert.equal(row.count,1,id);
  assert.equal(row.clipped,false,id);
  assert.equal(row.locked,'true',id);
  assert.equal(row.calls.filter(c=>c.id==='upgrade_lock'&&c.success).length,1,id);
  assert.equal(row.calls.filter(c=>c.id==='max_wave'&&c.success).length,1,id);
  assert.ok(row.calls.every(c=>c.success),id);
 }
 assert.equal(await page.locator('.rune-promotion-area').count(),0);
 assert.deepEqual(errors,[]);
 console.log('27 promotions passed');
}finally{await browser.close();await server.close();}
