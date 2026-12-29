// Assigned battle submissions. Use the real recent record, form picker,
// practice board and export dialog. Capture outgoing JSON without writing
// to the user's system clipboard or contacting any external services.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const folder='.local-validation/beta0915/credit';
await mkdir(folder,{recursive:true});
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[],rows=[];
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME});
 for(const [width,height,touch] of [[1366,768,false],[390,844,true],[844,390,true]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base,{timeout:180000});
  await page.locator('#start-run').waitFor({timeout:90000});
  await page.evaluate(mountCombatQA);
  await page.evaluate(async()=>{
   const {attack}=await import('/tests/helpers/attack098.js');
   const {openRecentAttack}=await import('/src/ui/overlays.js');
   await document.fonts.ready;
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{q.clip=value;}}});
   q.serial=()=>JSON.stringify([q.c.getState(),q.c.getProfile(),{...localStorage}]);
   q.open=({text,form,battle})=>{
    const selections=form?{1:'form.have.'+form}:{};
    q.c=attack(1,battle,text,{selections,expectedZero:battle===12,returnController:true}).controller;
    q.show();
    openRecentAttack(q.c.getState(),q.c.getProfile(),{trackBack:true});
    q.before=q.serial();
   };
  });
  const dialog=page.locator('dialog[open]');
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const press=l=>touch?l.tap():l.click();
  const shot=name=>page.screenshot({path:folder+'/'+width+'-'+name+'.png'});
  const copy=async source=>{
   const owner=await page.evaluate(()=>history.state?.atlasPractice??null);
   await page.evaluate(()=>{q.clip=undefined;});
   await press(button('선생님께 보여 주기'));await press(button('판정 정보 복사'));
   const preview=await dialog.locator('.practice-copy textarea').inputValue();
   assert.equal(await page.evaluate(()=>q.clip),undefined);
   await press(button('복사'));
   assert.equal(await page.evaluate(()=>q.clip),preview);
   const result=JSON.parse(preview);
   assert.equal(result.source,source);
   assert.doesNotMatch(preview,/profileId|playerId|runId|seed|cardInstanceId/);
   await press(button(source==='record'?'기록으로':'연습으로'));
   await page.waitForFunction(id=>(history.state?.atlasPractice??null)===id,owner);
   return result;
  };
  for(const [name,text,grade,form,battle=37] of [
   ['book-pp','He had seen money with book.','LOCAL','pp'],
   ['book-past','He had seen money with book.','MINOR','past'],
   ['allow','Remembering deeply allows him the chance.','FULL'],
   ['comma','Reading a book are important.','MINOR'],
   ['pre','I enjoy carefully reading a book.','FULL'],
   ['two','He like book.','LOCAL'],
   ['gap','He was happy with book.','MINOR'],
   ['adv','My hobby is carefully reading a book.','FULL'],
   ['mixed','He had seen money with answer.','MINOR','past'],
   ['case','Helping he is important.','MINOR'],
   ['block','He had seen money with a book.','MINOR','pp',12],
   ['harbor','He makes children the teachers.','FULL',null,7]
  ]){
   console.log(width,name);
   await page.evaluate(input=>q.open(input),{text,form,battle});
   await press(dialog.locator('.dictionary-entry summary').first());
   const receipt=dialog.locator('.attack-receipt[open]');
   await press(receipt.locator('.review-details > summary'));
   const panel=receipt.locator('.credit-panel:visible').first();
   await panel.scrollIntoViewIfNeeded();
   assert.equal(await panel.getAttribute('data-grade'),grade);
   assert.equal(await receipt.locator('.credit-cause:visible').count(),grade==='FULL'?0:grade==='LOCAL'?2:1);
   const message=await receipt.innerText();
   if(name==='book-pp'){
    assert.match(message,/2번째 had.*과거분사 → 과거형/);
    assert.match(message,/5번째와 6번째 사이.*book 앞/);
   }
   if(name==='comma')assert.match(message,/Reading a book 전체.*4번째 are를 is/);
   if(name==='block')assert.match(message,/방어/);
   if(['book-pp','harbor'].includes(name))await shot(name);
   const original=await copy('record');
   assert.equal(original.grade,grade);
   if(form){
    assert.equal(original.tokens[1].selectionId,'form.have.'+form);
    assert.ok(original.tokens[1].fixedTense);
   }
   await press(button('고쳐보기'));
   await press(button('문장 확인'));
   const feedback=dialog.locator('.practice-feedback');
   const advice=await feedback.innerText();
   assert.doesNotMatch(advice,/쉼표를 넣어/);
   if(name==='harbor'){
    assert.equal(original.interpretation.selected,'SVOC');
    assert.equal(original.interpretation.context,'HARBOR');
    for(const visible of [message,advice])assert.match(visible,/He makes children a book\./);
   }
   const retry=await copy('practice');
   for(const key of ['issues','tokens','grade','interpretation'])assert.deepEqual(retry[key],original[key],name+' '+key);
   if(name==='book-pp'){
    assert.match(advice,/과거분사 → 과거형/);
    assert.match(advice,/book 앞/);
    await press(dialog.locator('.practice-board .word-card').nth(1).locator('.form-button'));
    await press(dialog.locator('[data-form-id="form.have.past"]'));
    await press(button('문장 확인'));
    await press(button('연습용 a 추가'));
    await press(button('문장 확인'));
    assert.match(await feedback.innerText(),/문장이 완성/);
    await shot('corrected');
    const revised=await copy('practice');
    assert.equal(revised.sentence,'He had seen money with a book.');
    assert.equal(revised.tokens[1].selectionId,'form.have.past');
    assert.equal(revised.grade,'FULL');
   }
   await press(button('기록으로'));
   await page.waitForFunction(()=>!history.state?.atlasPractice);
   assert.ok(await page.evaluate(()=>q.serial()===q.before));
   await page.keyboard.press('Escape');
   await dialog.waitFor({state:'detached'});
   // Escape queues the native close, which in turn unwinds the record's
   // history entry. Do not mount the next synthetic run during popstate.
   await page.waitForFunction(()=>!history.state?.atlasRecords);
   rows.push({width,height,touch,name,grade,issues:original.issues,advice});
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
 await writeFile(folder+'/panels.json',JSON.stringify(rows,null,2));
 console.log('PASS',rows.length,'history, practice and export comparisons');
}finally{
 await browser?.close();
 await server.close();
}
