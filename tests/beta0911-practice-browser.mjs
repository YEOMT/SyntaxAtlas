// Chromium, assigned #42 with physical forms and real submit / presentation settlement.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const folder='.local-validation/beta0911/practice';
await mkdir(folder,{recursive:true});
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:5351,hmr:false,strictPort:true}});
await server.listen();
let browser;
try{
 browser=await chromium.launch();
 const base='http://127.0.0.1:5351/';
 const errors=[];
 const pages=new Map();
 for(const [width,height] of [[390,844],[844,390],[360,800],[768,1024],[1024,768],[1366,768],[1920,1080]]){
  const touch=width<=1024;
  const p=pages.get(touch)??await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  if(!pages.has(touch)){
   p.on('pageerror',err=>{errors.push(err.message);console.error(err);});
   p.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,300));});
   await p.route(/^https?:\/\/(?!127\.0\.0\.1:5351\/)/,r=>r.abort());
   p.setDefaultTimeout(30000);
   await p.goto(base,{timeout:180000});
   await p.locator('#start-run').waitFor();
   await p.evaluate(mountCombatQA);
   pages.set(touch,p);
  }else await p.setViewportSize({width,height});
  const press=l=>touch?l.tap():l.click();
  const key=width+'x'+height;
  const shot=part=>p.screenshot({path:folder+'/'+key+'-'+part+'.png'});
  const b=label=>p.locator('dialog[open]').getByRole('button',{name:label,exact:true});
  const board=p.locator('.practice-board');
  const card=i=>board.locator('.word-card').nth(i);
  console.log('start',key);
  await p.waitForFunction(w=>Math.abs(visualViewport.width-w)<2,width);
  await p.evaluate(async()=>{
   await document.fonts.ready;
   if(q.setup){q.clip=undefined;q.setup('I give a book him');return;}
   const {attack}=await import('/tests/helpers/attack098.js');
   const {openRecentAttack}=await import('/src/ui/overlays.js');
   q.setup=(text,recent=false)=>{
    q.c=attack(1,42,text,{returnController:true}).controller;
    q.show();
    if(recent)openRecentAttack(q.c.getState(),q.c.getProfile(),{trackBack:true});
    q.serial=()=>JSON.stringify([q.c.getState(),q.c.getProfile(),{...localStorage}]);
    q.before=q.serial();q.sounds=0;
   };
   q.setup('I give a book him');
   const play=q.audio.play.bind(q.audio);
   q.audio.play=(name,opt)=>{if(name==='operation')q.sounds++;play(name,opt);};
   Object.defineProperty(navigator,'clipboard',{value:{writeText:value=>{
    if(q.reject)throw new Error('test denial');
    q.clip=value;
   }}});
  });
  await press(p.locator('.credit-review'));
  await b('고쳐보기').scrollIntoViewIfNeeded();await shot('record');
  await press(b('고쳐보기'));
  await press(b('문장 확인'));await shot('before');
  assert.ok(await board.evaluate(n=>[...n.querySelectorAll('.word-card')].every(c=>{
   const f=c.querySelector('.form-button')?.getBoundingClientRect(),r=c.getBoundingClientRect();
   const w=c.querySelector('.card-word').getBoundingClientRect();
   return !f||(w.bottom<=f.top+1&&f.height>=44&&f.bottom<=r.bottom+1);
  })),'form overlaps an adjacent card or word');
  assert.deepEqual(await board.locator('.practice-issue .card-word').allTextContents(),['a','book','him']);
  assert.match(await p.locator('.practice-feedback').innerText(),/3~5번째 카드/);
  assert.match(await p.locator('dialog .credit-cause').first().textContent(),/3~5번째 카드/);
  await press(card(4).locator('.card-body'));await press(card(2).locator('.card-body'));
  assert.equal(await board.locator('.practice-issue').count(),0);
  assert.deepEqual(await board.locator('.card-word').allTextContents(),['I','give','him','a','book']);
  await press(b('문장 확인'));await press(b('문장 확인'));
  assert.equal(await p.evaluate(()=>q.sounds),1);
  await p.getByText(/좋아요! 문장이 완성됐어요/).waitFor();
  await shot('success');
  const fit=await p.evaluate(()=>{
   const n=document.querySelector('.practice-board');
   const {height}=n.getBoundingClientRect();
   const controls=n.parentElement.lastElementChild.getBoundingClientRect();
   return {height,overflow:n.scrollWidth-n.clientWidth,bottom:innerHeight-controls.bottom};
  });
  assert.ok(fit.height>=64&&fit.overflow<2&&fit.bottom>=0,JSON.stringify(fit));
  await press(b('선생님께 보여 주기'));await press(b('판정 정보 복사'));
  assert.equal(await p.evaluate(()=>q.clip),undefined);
  await press(b('연습으로'));
  assert.equal(await p.evaluate(()=>q.clip),undefined);
  await press(b('선생님께 보여 주기'));await press(b('판정 정보 복사'));
  await p.evaluate(()=>q.reject=true);
  await press(b('복사'));
  await p.getByText(/선택한 내용을 직접 복사/).waitFor();
  await shot('fallback');
  await p.evaluate(()=>q.reject=false);
  await press(b('복사'));
  assert.equal(await p.evaluate(()=>JSON.parse(q.clip).source),'practice');
  await press(b('연습으로'));
  await p.keyboard.press('Escape');
  await board.waitFor({state:'detached'});
  await press(b('선생님께 보여 주기'));await press(b('판정 정보 복사'));await press(b('복사'));
  assert.equal(await p.evaluate(()=>JSON.parse(q.clip).source),'record');
  await press(b('기록으로'));
  assert.ok(await p.evaluate(()=>q.serial()===q.before));
  await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'detached'});
  await p.evaluate(()=>q.setup('She wants to reads books',true));
  await press(p.locator('dialog[open] .dictionary-entry summary').first());
  await press(b('고쳐보기'));await press(card(3).locator('.form-button'));
  await press(p.locator('[data-form-id="form.read.present"]'));
  await press(b('문장 확인'));
  await p.getByText(/좋아요! 문장이 완성됐어요/).waitFor();
  await press(b('되돌리기'));
  assert.equal(await card(3).getAttribute('data-form'),'form.read.third');
  await p.goBack();await board.waitFor({state:'detached'});
  assert.ok(await p.evaluate(()=>q.serial()===q.before&&document.activeElement.textContent==='고쳐보기'&&!!document.querySelector('dialog[open] details[open]')));
  await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'detached'});
  if(width===390||width===1366)await stress(p,touch,press,b,card,board,shot);
  if(width===1920){
   const dbSnapshot=async()=>{
    const {LocalStore}=await import('/src/services/localStore.js');
    const store=await new LocalStore().init();
    try{
     return await Promise.all(['profiles','slots'].map(n=>store._transaction(n,'readonly',s=>s.getAll())));
    }finally{store.db.close();}
   };
   await p.evaluate(async()=>{
    const {LocalStore}=await import('/src/services/localStore.js');
    const store=await new LocalStore().init();
    await store.createProfile('QA');
    store.db.close();
    q.setup('I give him a book and she gives me a book and you smile',true);
   });
   const dbBefore=await p.evaluate(dbSnapshot);
   assert.ok(dbBefore[0].length);
   await press(p.locator('dialog[open] .dictionary-entry summary').first());
   await press(b('고쳐보기'));
   assert.ok(await board.locator('.word-card').count()>=12);
   for(let i=0;i<3;i++){
    await press(b('문장 확인'));
    await p.getByText(/좋아요! 문장이 완성됐어요/).waitFor();
    await press(b('다시 고치기'));
   }
   await press(b('기록으로'));
   assert.ok(await p.evaluate(()=>q.serial()===q.before));
   assert.deepEqual(await p.evaluate(dbSnapshot),dbBefore);
   await p.reload({timeout:150000});
   await p.locator('#start-run').waitFor();
   assert.equal(await board.count(),0);
   assert.deepEqual(await p.evaluate(dbSnapshot),dbBefore);
  }
  console.log('PASS',key,fit);
 }
 assert.deepEqual(errors,[]);
}finally{
 await browser?.close();
 await server.close();
}

async function stress(p,touch,press,b,card,board,shot){
 await p.evaluate(async()=>{
  const {openRecentAttack}=await import('/src/ui/overlays.js');
  const {snapshotFromText}=await import('/src/engine/grammar/index.js');
  const {gradingRegistry:registry}=await import('/src/data/language/index.js');
  const sentenceSnapshot=snapshotFromText('I read a book and you write a book and she reads a book and we read a book and they write a book',{registry});
  if(sentenceSnapshot.orderedTokens.length!==24)throw Error('Fixture should exercise full board');
  const state=q.c.getState();
  state.stats.history=[{sentenceSnapshot,status:'VALID',complete:true,finalPower:80,actualHpLoss:80}];
  openRecentAttack(state,q.c.getProfile());
 });
 await press(p.locator('dialog[open] .dictionary-entry summary').first());
 await press(b('고쳐보기'));
 const order=()=>board.locator('.word-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.cardId));
 const original=await order();
 assert.equal(original.length,24);
 const from=await card(1).locator('.card-body').boundingBox();
 const target=await card(0).locator('.card-body').boundingBox();
 const x=from.x+from.width/2,y=from.y+from.height/2,at=target.x+5;
 if(touch){
  const cdp=await p.context().newCDPSession(p);
  const event=(type,px)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:px?[{x:px,y}]:[]});
  for(const end of ['touchCancel','touchEnd']){
   await event('touchStart',x);await event('touchMove',x-24);await event('touchMove',at);
   await p.locator('dialog[open] .drag-ghost').waitFor({state:'attached'});
   await event(end);
   if(end==='touchCancel')assert.deepEqual(await order(),original);
  }
 }else{
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(at,y,{steps:5});await p.mouse.up();
 }
 await p.waitForFunction(()=>document.querySelector('.practice-board .word-card')?.dataset.cardId==='practice.1');
 assert.deepEqual(await order(),[original[1],original[0],...original.slice(2)]);
 await press(card(0).locator('.form-button'));
 await press(p.locator('[data-form-id="form.read.past"]'));
 assert.equal(await card(0).getAttribute('data-form'),'form.read.past');
 await press(b('문장 확인'));await press(b('문장 확인'));
 if(touch){
  await p.setViewportSize({width:844,height:390});
  await p.waitForFunction(()=>innerWidth===844);
  assert.equal(await card(0).getAttribute('data-form'),'form.read.past');
 }
 await press(b('처음으로'));assert.deepEqual(await order(),original);
 await press(b('기록으로'));await p.keyboard.press('Escape');
 await p.locator('dialog[open]').waitFor({state:'detached'});
 assert.ok(await p.evaluate(()=>q.serial()===q.before));
 if(touch)await p.setViewportSize({width:390,height:844});
 await p.evaluate(async()=>{
  q.setup('I give a book him');
  const {renderResult}=await import('/src/ui/progression.js');
  const state=q.c.getState();state.status='DEFEAT';
  q.view.cleanup();
  renderResult(q.root,state,{viewer:q.c.getProfile(),onLobby:()=>{},onNew:()=>{}});
 });
 await press(p.locator('.credit-result summary'));
 await press(p.locator('.credit-result .practice-actions').getByRole('button',{name:'고쳐보기'}));
 await press(b('문장 확인'));await shot('defeat');
 await press(b('선생님께 보여 주기'));await press(b('판정 정보 복사'));
 await p.evaluate(()=>{q.reject=false;navigator.clipboard.writeText=()=>new Promise((_,reject)=>{q.rejectLater=reject;});});
 await press(b('복사'));
 await p.evaluate(async()=>{
  const {modal}=await import('/src/ui/dom.js');
  modal('다른 화면',[]);
  q.rejectLater(new Error('simulated stale callback'));
 });
 await p.waitForFunction(()=>document.querySelectorAll('.practice-sheet').length===0);
 assert.equal(await p.locator('dialog[open] .dialog-body').innerText(),'');
 await p.keyboard.press('Escape');
 await p.locator('dialog[open]').waitFor({state:'detached'});
 assert.ok(await p.evaluate(()=>q.serial()===q.before));
 await p.evaluate(()=>{navigator.clipboard.writeText=value=>{if(q.reject)throw new Error('denied');q.clip=value;};});
}
