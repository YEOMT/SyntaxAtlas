// Read an actual submitted attack through the record, catalog, and practice UIs.
// Assigned battle cards only. Don't touch the OS clipboard or contact the public service.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const dir='.local-validation/beta0917/parser';
await mkdir(dir,{recursive:true});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
const browser=await chromium.launch();
try{
 for(const [width,height] of [[1440,900],[390,844]]){
  const touch=width<1024;
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base,{timeout:90000});
  await page.locator('#start-run').waitFor({timeout:90000});
  const canonical=await page.evaluate(async()=>{
   const {attack}=await import('/tests/helpers/attack098.js');
   const {openRecentAttack}=await import('/src/ui/overlays.js');
   const {applyProfileEvent}=await import('/src/services/localStore.js');
   const {resolution,controller}=attack(1,17,'Being helped by a smiling child, he reads a book.',{
    returnController:true,selections:{1:'form.help.pp'},runes:['moonstone']});
   const profile=applyProfileEvent(controller.getProfile(),{type:'ATTACK',resolution});
   const serialize=()=>JSON.stringify([controller.getState(),profile,{...localStorage}]);
   const initial=serialize();
   window.unchanged=()=>serialize()===initial;
   openRecentAttack(controller.getState(),profile);
   return resolution.analysis.credit.praiseKo;
  });
  assert.match(canonical,/생략된 주어는 he/);
  assert.match(canonical,/꾸미는 명사는 child/);
  const dialog=page.locator('dialog[open]');
  const press=l=>touch?l.tap():l.click();
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const shot=name=>page.screenshot({path:dir+'/'+width+'-'+name+'.png'});
  const record=dialog.locator('.dictionary-entry').first();
  await press(record.locator('summary').first());
  await press(record.locator('.review-details > summary'));
  assert.ok((await record.innerText()).includes(canonical));
  assert.match(await record.innerText(),/수동 분사구문/);
  await press(button('고쳐보기'));
  assert.ok(!(await dialog.locator('.practice-feedback').innerText()).includes(canonical));
  await press(button('문장 확인'));
  const feedback=dialog.locator('.practice-feedback');
  assert.ok((await feedback.innerText()).includes(canonical));
  assert.ok(await feedback.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await shot('practice');
  await press(button('선생님께 보여 주기'));await press(button('판정 정보 복사'));
  const copied=JSON.parse(await dialog.locator('.practice-copy textarea').inputValue());
  assert.deepEqual(copied.participles.map(p=>[p.position,p.role,p.target,p.valid]),[
   [1,'ADVERBIAL_ADJUNCT',7,true],[5,'NOUN_MODIFIER',6,true]]);
  await press(button('연습으로'));
  await press(button('기록으로'));
  await press(dialog.getByRole('tab',{name:'문장 도감'}));
  const entry=dialog.locator('[data-grammar-tag="CLAUSE.PARTICIPIAL.PASSIVE"]');
  await press(entry.locator('summary').first());
  await press(entry.locator('.learning-details summary').first());
  assert.ok((await entry.innerText()).includes(canonical));
  assert.match(await entry.innerText(),/주절 앞이나 뒤/);
  await entry.locator('.credit-panel').first().scrollIntoViewIfNeeded();
  await shot('catalog');
  assert.equal(await page.evaluate(()=>window.unchanged()),true);
  console.log(width,height,'receipt, recheck, copy preview, catalog, state unchanged');
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 await browser.close();
 await server.close();
}
