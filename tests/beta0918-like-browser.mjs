// Display selected form and actual role after an assigned, settled attack.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const dir='.local-validation/beta0918/parser';
await mkdir(dir,{recursive:true});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
const browser=await chromium.launch();
try{
 for(const [width,height] of [[1440,900],[390,844]]){
  const touch=width<1024;
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  page.setDefaultTimeout(25000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const [mode,label,frame] of [['auto','자동 → 동사','frame.svoc'],['preposition','전치사','frame.svo']]){
   await page.goto(base,{timeout:90000});
   await page.locator('#start-run').waitFor({timeout:90000});
   const result=await page.evaluate(async mode=>{
    const {attack}=await import('/tests/helpers/attack098.js');
    const {openRecentAttack}=await import('/src/ui/overlays.js');
    const {applyProfileEvent}=await import('/src/services/localStore.js');
    const {resolution:r,controller}=attack(1,1,'The teacher makes them like homework.',{
     returnController:true,selections:{4:'form.like.'+mode},runes:['svoc']});
    const profile=applyProfileEvent(controller.getProfile(),{type:'ATTACK',resolution:r});
    openRecentAttack(controller.getState(),profile);
    return [r.analysis.mainFrameId,r.sentenceSnapshot.orderedTokens[4].selectionId,r.finalPower];
   },mode);
   assert.equal(result[0],frame);
   assert.equal(result[1],'form.like.'+mode);
   const record=page.locator('dialog[open] .dictionary-entry').first();
   const summary=record.locator('summary').first();
   if(touch)await summary.tap();else await summary.click();
   const details=record.locator('.review-details > summary');
   if(touch)await details.tap();else await details.click();
   const line=record.locator('.lexical-use').filter({hasText:'like'});
   assert.equal(await line.innerText(),'like · '+label);
   await line.scrollIntoViewIfNeeded();
   assert.ok(await line.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
   await page.screenshot({path:dir+'/'+width+'-'+mode+'.png'});
   console.log(width,height,result,await line.innerText());
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 await browser.close();
 await server.close();
}
