/** Representative assigned-display screenshots; no natural clear or physical device claim. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
import {visibleArea} from './helpers/link-viewport-browser.js';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5163/',out=process.env.SB_V020_VIEWS_OUT??'.local-validation/v020/after';
await fs.mkdir(out,{recursive:true});const plan=buildFinaleUiPlan(),browser=await chromium.launch(),report={scope:'assigned UI, actual assets, Chromium emulated dimensions; not natural50',views:[],errors:[]};let page;
try{
 for(const [width,height]of [[1366,768],[1920,1080],[1024,768],[360,740],[390,844],[844,390]]){
  page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024});page.setDefaultTimeout(10000);page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto(base);await page.locator('#start-run').waitFor();await page.waitForTimeout(400);
  const setup=await page.locator('.setup-card').boundingBox();await page.screenshot({path:`${out}/${width}x${height}-lobby.png`});
  await page.evaluate(mountCombatQA);
  await expect(page.locator('.combat-backdrop')).toHaveAttribute('data-ready','true');
  await page.waitForFunction(()=>{const images=[...document.querySelectorAll('.monster-image')];return images.length===2&&images.every(n=>n.dataset.ready==='true'&&n.complete&&n.naturalWidth>0);});
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
  const geometry=await page.evaluate(()=>({bounds:q.bounds(),rects:q.rects(),buttons:[...document.querySelectorAll('.exchange-actions button:not([hidden])')].map(n=>{const r=n.getBoundingClientRect();return{label:n.textContent,x:r.x,y:r.y,width:r.width,height:r.height};})}));
  assert.ok(geometry.bounds.every(r=>r.gap>=0),'hand stays inside visual viewport');for(const b of geometry.buttons){assert.ok(b.x>=0&&b.x+b.width<=width+1&&b.y>=0&&b.y+b.height<=height+1);}
  await page.screenshot({path:`${out}/${width}x${height}-hand.png`});
  await page.evaluate(async state=>{q.view.cleanup();const {renderFinalClear}=await import('/src/ui/finale.js');window.resultQA={closed:0,replay:0};window.resultCleanup=renderFinalClear(document.querySelector('#app'),state,{playerName:'여행자',localSaved:true,onLobby:()=>resultQA.closed++,onSaves:()=>{},onReplayEnding:()=>resultQA.replay++,onHallOfFame:()=>{}});},plan.finalState);
  await expect(page.locator('.scene-backdrop-full')).toHaveAttribute('data-ready','true');await page.waitForTimeout(500);
  await expect(page.locator('.finale-full-sentence')).toHaveText(plan.finalState.finale.qaBestAttackSnapshot.sentenceText);
  const result=await page.evaluate(()=>{
   const body=document.querySelector('.finale-result-body'),bounds=body.getBoundingClientRect(),line=body.querySelector('.finale-full-sentence');
   const inside=(selector,clip=false)=>{
    const r=document.querySelector(selector).getBoundingClientRect();
    return r.width>0&&r.height>0&&r.left>=0&&r.right<=visualViewport.width+1&&r.top>=0&&r.bottom<=visualViewport.height+1&&(!clip||r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1);
   };
   return {scrollTop:body.scrollTop,start:line.scrollLeft,sentence:inside('.finale-full-sentence',true),power:inside('.finale-best-power',true),hall:inside('#finale-hall-of-fame'),topbars:document.querySelectorAll('#app>.topbar').length};
  });
  assert.deepEqual(result,{scrollTop:0,start:0,sentence:true,power:true,hall:true,topbars:0},'visible before clicking or scrolling');
  const replayBox=await page.locator('#replay-ending').boundingBox();assert.ok(replayBox.y+replayBox.height<=height+1,'result action stays visible without scrolling');await page.locator('#replay-ending').click();assert.equal(await page.evaluate(()=>resultQA.replay),1);
  await page.locator('.finale-result-body').evaluate(n=>n.scrollTop=0);await page.screenshot({path:`${out}/${width}x${height}-result.png`});
  await page.evaluate(async state=>{resultCleanup();const {renderEnding}=await import('/src/ui/ending.js');window.endingView={t:0,fn:null};endingView.cleanup=renderEnding(document.querySelector('#app'),{state,playerName:'여행자',clock:{now:()=>endingView.t,schedule:fn=>{endingView.fn=fn;return 1;},cancel:()=>{endingView.fn=null;}},onDone:()=>endingView.done=true});endingView.t=23000;endingView.fn();},plan.finalState);
  await expect(page.locator('.ending-overlay')).toHaveAttribute('data-stage','parade');await expect(page.locator('.ending-parade-background').first()).toHaveCSS('background-image',/url\(/);await page.waitForTimeout(250);
  await page.screenshot({path:`${out}/${width}x${height}-parade.png`});
  for(const id of ['#ending-speed','#pause-ending','#skip-ending']){const r=await page.locator(id).boundingBox();assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=width+1&&r.y+r.height<=height+1,id+' visible');}
  if(width===844){await visibleArea(page,310);const box=await page.locator('#skip-ending').boundingBox();assert.ok(box.y+box.height<=310+1);await page.setViewportSize({width:390,height:844});await page.locator('#skip-ending').click();}
  else await page.locator('#skip-ending').click();assert.equal(await page.evaluate(()=>endingView.done),true);
  report.views.push({width,height,setup,result,...geometry});await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log('PASS six viewports: lobby/hand/result/parade; reduced viewport and rotation');
}catch(e){report.status='FAIL';report.failure=e.stack;if(page&&!page.isClosed()){await page.screenshot({path:out+'/failure.png'});report.body=await page.locator('body').innerText();}throw e;}
finally{await browser.close();await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));}
