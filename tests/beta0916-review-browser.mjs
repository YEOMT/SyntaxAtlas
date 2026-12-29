// Real controller submissions with assigned cards. Use an isolated clipboard
// sink so neither student data nor the operating system clipboard is touched.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const folder='.local-validation/beta0916/review';
await mkdir(folder,{recursive:true});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[],requests=[];
const pages=new Map();
const browser=await chromium.launch();
try{
 for(const [width,height] of [[375,667],[390,844],[844,390],[768,1024],[1024,768],[1920,1080]]){
  const touch=width<=1024;
  let page=pages.get(touch);
  if(!page){
   page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
   pages.set(touch,page);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>{
    if(r.request().url().startsWith(base))return r.continue();
    requests.push(r.request().resourceType());
    return r.abort();
   });
   await page.goto(base,{timeout:180000});
   await page.locator('#start-run').waitFor({timeout:90000});
   await page.evaluate(mountCombatQA);
   await page.evaluate(async()=>{
    const {attack}=await import('/tests/helpers/attack098.js');
    const {openRecentAttack}=await import('/src/ui/overlays.js');
    await document.fonts.ready;
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
     q.attempts++;
     if(q.deny)throw new DOMException('Denied','NotAllowedError');
     q.clipboard=value;
    }}});
    q.serial=()=>JSON.stringify([q.c.getState(),q.c.getProfile(),{...localStorage}]);
    q.open=text=>{
     q.c=attack(1,42,text,{returnController:true}).controller;
     q.show();openRecentAttack(q.c.getState(),q.c.getProfile(),{trackBack:true});
     q.attempts=0;q.clipboard=null;q.deny=false;q.before=q.serial();
    };
    q.writes=0;
    const transaction=IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction=function(...args){
     if(args[1]==='readwrite')q.writes++;
     return transaction.apply(this,args);
    };
   });
  }else await page.setViewportSize({width,height});
  await page.waitForFunction(w=>Math.abs(visualViewport.width-w)<2,width);
  const press=l=>touch?l.tap():l.click();
  const dialog=page.locator('dialog[open]');
  const review=dialog.locator('.review-sheet');
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const reason=review.locator('select');
  const preview=review.locator('textarea');
  const shot=label=>page.screenshot({path:folder+'/'+width+'-'+label+'.png'});
  const open=async text=>{
   await page.evaluate(v=>q.open(v),text);
   await press(dialog.locator('.dictionary-entry summary').first());
  };
  const fit=async()=>{
   const metrics=await review.evaluate(r=>{
    const body=r.querySelector('.review-content');
    const items=[r.querySelector('header button'),r.querySelector('.practice-row'),...r.querySelectorAll('.practice-row button')];
    return {overflow:Math.max(r.scrollWidth-r.clientWidth,body.scrollWidth-body.clientWidth),
     usable:items.every(n=>{
      const b=n.getBoundingClientRect();
      return b.x>=0&&b.y>=0&&b.bottom<=innerHeight&&b.right<=innerWidth&&b.height>=44;
     }),scroll:body.clientHeight};
   });
   assert.ok(metrics.overflow<=1&&metrics.usable&&metrics.scroll>=90,JSON.stringify(metrics));
  };
  const exit=async(name,previous)=>{
   if(name==='back')await page.goBack();
   else if(name==='escape')await page.keyboard.press('Escape');
   else await press(button(name));
   await review.waitFor({state:'detached'});
   await page.waitForFunction(id=>(history.state?.atlasPractice??null)===id,previous);
   await page.waitForFunction(()=>document.activeElement.matches('.review-button'),null,{timeout:3000});
  };
  const request=button('선생님께 보여 주기');
  const beforeRequests=requests.length;
  console.log('start',width,height);
  await open('I give you a book and you give me a book and they give her a book and we give him a good book.');
  await request.scrollIntoViewIfNeeded();
  if(touch){
   const {x,y,width:w,height:h}=await request.boundingBox();
   await page.touchscreen.tap(x+w/2,y+h/2);
   await page.touchscreen.tap(x+w/2,y+h/2);
  }else await request.press('Enter');
  assert.equal(await review.count(),1);
  await fit();
  assert.equal(await review.locator('li').count(),24);
  assert.equal(await button('복사').isDisabled(),true);
  assert.equal(await page.evaluate(()=>q.attempts),0);
  await exit('취소',null);
  await press(request);
  await exit('back',null);
  await press(request);
  await exit('escape',null);
  await press(request);
  for(const code of ['ZERO','DEDUCTION','FRAME','RUNE','TARGET','OTHER']){
   await reason.selectOption(code);
   const value=JSON.parse(await preview.inputValue());
   assert.equal(value.reason,code);
   assert.equal(await review.locator('.verdict-button:visible').count(),0);
   assert.equal(value.verdict.tokens.length,24);
   assert.equal(value.verdict.source,'record');
   assert.equal(await page.evaluate(()=>q.attempts),0);
  }
  await shot('long');
  await page.evaluate(()=>{q.deny=true;});
  await press(button('복사'));
  await review.getByText(/직접 복사해 주세요/).waitFor();
  await fit();
  const fallback=await preview.evaluate(n=>{
   const b=n.getBoundingClientRect();
   return {selected:document.activeElement===n&&n.selectionStart===0&&n.selectionEnd===n.value.length,readOnly:n.readOnly,
    visible:b.top>=0&&b.bottom<=innerHeight,selectable:getComputedStyle(n).userSelect};
  });
  assert.deepEqual(fallback,{selected:true,readOnly:true,visible:true,selectable:'text'});
  await shot('manual');
  await page.evaluate(()=>{q.deny=false;});
  await press(button('복사'));
  assert.equal(await page.evaluate(()=>q.clipboard),await preview.inputValue());
  await exit('기록으로',null);
  assert.ok(await page.evaluate(()=>q.serial()===q.before));
  await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  await page.waitForFunction(()=>!history.state?.atlasRecords);
  await open('She wants to reads books.');
  await press(button('고쳐보기'));
  await press(dialog.locator('.practice-board .word-card').nth(3).locator('.form-button'));
  await press(dialog.locator('[data-form-id="form.read.present"]'));
  await press(button('문장 확인'));
  const source=dialog.locator('.practice-feedback .review-source');
  assert.match(await source.nth(0).innerText(),/She wants to reads books/);
  assert.match(await source.nth(1).innerText(),/She wants to read books/);
  const previous=await page.evaluate(()=>history.state.atlasPractice);
  await press(request);
  await reason.selectOption('FRAME');
  await fit();await shot('practice');
  await press(button('복사'));
  const copied=await page.evaluate(()=>JSON.parse(q.clipboard));
  assert.equal(copied.verdict.source,'practice');
  assert.equal(copied.verdict.grade,'FULL');
  assert.equal(copied.verdict.tokens[3].selectionId,'form.read.present');
  await exit('back',previous);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!history.state?.atlasPractice);
  await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  assert.ok(await page.evaluate(()=>q.serial()===q.before));
  await page.waitForFunction(()=>!history.state?.atlasRecords);
  if(width===375||!touch){
   await open('We find helping a friend important.');
   await press(button('고쳐보기'));
   await press(button('문장 확인'));
   const feedback=await dialog.locator('.practice-feedback').innerText();
   assert.match(feedback,/helping a friend 전체.*important 부분/s);
   await press(request);
   await reason.selectOption('RUNE');
   const current=JSON.parse(await preview.inputValue());
   assert.equal(current.mainFrameId,'frame.svoc');
   assert.equal(current.verdict.grade,'FULL');
   assert.ok(current.verdict.grammarHits.includes('CLAUSE.GERUND'));
   await shot('activity');
   await press(button('연습으로'));
   await review.waitFor({state:'detached'});
   await press(button('기록으로'));
   await page.waitForFunction(()=>!history.state?.atlasPractice);
   await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
   assert.ok(await page.evaluate(()=>q.serial()===q.before));
  }
  assert.equal(await page.evaluate(()=>q.writes),0);
  assert.equal(requests.length,beforeRequests);
  console.log(width,height,'PASS',touch?'touch':'mouse');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.version());
}finally{
 await browser.close();await server.close();
}
