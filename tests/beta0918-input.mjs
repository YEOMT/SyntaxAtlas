// Launch against a fresh, local-only game. Drive the real first boss through
// touch events, then reload the unchanged manual reward save for each trial.
import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const out='.local-validation/beta0918/input/real';
await mkdir(out,{recursive:true});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0];
const browser=await chromium.launch();
const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
p.setDefaultTimeout(15000);
const errors=[],trials=[];
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
const sleep=ms=>p.waitForTimeout(ms),xy=(x,y)=>p.touchscreen.tap(x,y),L=q=>p.locator(q);
const named=name=>p.getByRole('button',{name,exact:true}),button=name=>named(name).tap();
const rot=async(width,height)=>{await p.setViewportSize({width,height});await sleep(400);};
const shot=name=>p.screenshot({path:out+'/'+name+'.png'});
const state=()=>p.evaluate(()=>{
 const r=window.qaRun.getState();
 return {status:r.status,gold:r.economy.gold,runes:r.runes.orderedInstanceIds.map(id=>r.runes.instances[id].runeId),
  shop:r.shop?.inventory.map(({purchased})=>purchased),revision:r.revision};
});
async function observe(p){
 await p.evaluate(async()=>{
 const {RunController}=await import('/src/game/runController.js');
 const now=()=>Math.round(performance.now()), A=window.trace=[];
 const dispatch=RunController.prototype.dispatch;
 let screen=0;
 RunController.prototype.dispatch=function(c){
  let before=this.getState()?.status;
  const result=dispatch.call(this,c);
  const after=this.getState();
  if(result.ok&&before!==after?.status)screen++;
  A.push({time:now(),screen,type:c.type,before,after:after?.status,ok:result.ok,gold:after?.economy?.gold,slots:after?.runes?.orderedInstanceIds?.length});
  window.qaRun=this;
  if(c.type==='CHOOSE_REWARD')requestAnimationFrame(()=>requestAnimationFrame(()=>A.push({time:now(),screen,type:'first-frame'})));
  return result;
 };
 for(const name of ['pointerdown','pointerup','pointercancel','click']){
   document.addEventListener(name,e=>{let target=e.target.closest('button');
   const row={time:now(),stamp:Math.round(e.timeStamp),screen,type:e.type,id:e.pointerId,source:e.pointerType,button:target?.getAttribute('aria-label')||target?.textContent.slice(0,38),x:Math.floor(e.clientX),y:Math.floor(e.clientY)};
   A.push(row);setTimeout(()=>row.prevented=e.defaultPrevented,0);
   },true);
 }
 });
}
async function saveReward(){
 await L('dialog.reward-pack[open] .dialog-footer .save-action').tap();
 await button('슬롯 2 저장');
 await p.getByText('슬롯 2에 저장했습니다.',{exact:true}).waitFor();
 await L('dialog[open] .dialog-header button').tap();
 await L('dialog.reward-pack[open]').waitFor();
}
async function loadReward(){
 await L('#save-shop').tap();
 await button('슬롯 2 불러오기');
 await L('dialog.reward-pack[open],.save-slots .flow-actions').first().waitFor();
 if(await L('.save-slots .flow-actions').count())await button('불러오기');
 await L('dialog.reward-pack[open]').waitFor();
}
async function probe(delay,takeShot){
 await L('dialog.reward-pack[open] .dialog-header button').tap();
 await button('보상 다시 열기');
 await sleep(700);
 const before=await state();
 assert.equal(before.gold,20);assert.equal(before.runes.length,1);
 const under=()=>p.evaluate(()=>document.elementFromPoint(323,247)?.closest('button')?.parentElement?.innerText);
 assert.match(await under(),/흑요석/);
 if(takeShot)await shot('a-reward');
 await p.evaluate(()=>{trace.length=0;});
 await xy(323,247);
 await sleep(delay);
 await xy(323,247);
 await L('#leave-shop').waitFor();
 await sleep(400);
 const after=await state(),events=await p.evaluate(()=>trace.slice());
 const downs=events.filter(e=>e.type==='pointerdown');
 assert.equal(downs.length,2);
 const target=downs[1],arrived=events.find(e=>e.type==='first-frame');
 const result={delay,delta:target.stamp-downs[0].stamp,frameGap:target.stamp-arrived.time,target:target.button,
  grant:events.filter(e=>e.type==='CHOOSE_REWARD'&&e.ok).length,
  buys:events.filter(e=>e.type==='SHOP_BUY').length,gold:after.gold,runes:after.runes,events};
 trials.push(result);
 console.log(delay,result.delta,result.frameGap,result.target,result.grant,result.buys,result.gold);
 if(takeShot){await sleep(1500);await shot('b-protected');}
 assert.match(target.button,/철 룬 구매/);
 assert.equal(result.grant,1);
 assert.equal(after.runes.filter(id=>id==='rune.passive').length,1);
 if(delay<=90||delay<500&&result.frameGap<470){
  assert.equal(result.buys,0);
  assert.equal(after.gold,20);assert.equal(after.runes.length,2);assert.ok(after.shop.every(x=>!x));
 }else{
  assert.equal(result.buys,1);assert.equal(after.gold,2);assert.equal(after.runes.length,3);
 }
}
async function direct(){
 const iron=named('철 룬 구매');
 await expect(iron).toBeEnabled();
 await iron.tap();
 await expect(L('[data-shop-gold]')).toHaveText('2 골드');
 await expect(iron).toBeDisabled();
 await sleep(1800);await shot('c-bought');
 const bought=await state();
 assert.equal(bought.gold,2);assert.equal(bought.runes.length,3);
 assert.equal(await p.evaluate(()=>trace.filter(e=>e.type==='SHOP_BUY').length),1);
 await L('#save-shop').tap();
 await button('슬롯 3 저장');
 await p.getByText('슬롯 3에 저장했습니다.',{exact:true}).waitFor();
 await L('dialog[open] .dialog-header button').tap();
 await L('#save-shop').tap();
 await button('슬롯 3 불러오기');
 await expect(iron).toBeDisabled();
 await p.waitForFunction(()=>trace.some(e=>e.type==='RESUME_RUN'&&e.ok));
 assert.deepEqual(await state(),bought);
}
const session=await p.context().newCDPSession(p);
async function drag(x,y,toX,toY){
 const touch=(type,u,v)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:u,y:v,id:1}]});
 await touch('touchStart',x,y);
 for(let n=1;n<=13;n++){await sleep(18);await touch('touchMove',x+(toX-x)*n/13,y+(toY-y)*n/13);}
 await touch('touchEnd');await sleep(450);
}
async function startup(){
 const tap=async(...actions)=>{
  for(const a of actions){
   if(typeof a==='number')await sleep(a);
   else {if(typeof a==='string')await p.getByText(a,{exact:true}).first().tap();else await xy(...a);await sleep(420);}
  }
 };
 await sleep(600);
 await L('#player-name').fill('하늘구름');
 await L('.seed-details summary').tap();
 await p.getByPlaceholder('비워 두면 무작위').fill('first-school-18');
 await L('#start-run').tap();
 await tap('입장하기','튜토리얼 시작',[34,794],[66,790],[101,791]);
 await rot(844,390);
 await tap([350,184],[549,363],[544,283],1300,[533,336]);
 await drag(539,188,278,212);
 await xy(418,282);await sleep(130);await xy(418,282);
 await rot(390,844);
 await tap('확인',[224,790],[260,790],[291,790],[60,666],1150);
 await drag(223,778,172,564);await xy(147,551);
 await rot(667,375);
 await tap([100,255],[307,209],[330,193],[330,270],'모험 시작',1500);
 await L('dialog.reward-pack[open] .dialog-footer .save-action').tap();
 await button('슬롯 1 저장');
 await p.getByText('슬롯 1에 저장했습니다.',{exact:true}).waitFor();
 await p.reload({timeout:90000});
 await rot(320,568);
 await observe(p);
 await L('#continue-run').tap();
 await sleep(1300);
 await tap([212,464],1200,[194,536],800,[134,524],[107,525],[85,521],[156,311]);
 await drag(130,514,154,333);
 await tap([147,329],[212,242],[152,402]);
 await p.getByText('지난 문장 살펴보기',{exact:true}).first().waitFor();
 await tap([154,314]);
 await button('고쳐보기');
 await named('연습용 a 추가').waitFor();
 await shot('first-practice');
 await rot(667,375);
 await tap([604,37],[616,57],[502,321],[327,275]);
 await L('.reward-pack[open] [data-rune-id]').first().waitFor();
 await sleep(1350);
 await tap([325,269],1800,[375,344],900);
 await tap([159,325],[337,322],[395,211],[341,151],[332,273],5300);
 await tap([471,325],[226,324],[328,321],[345,205],[541,116],[339,265],6000);
 await tap([470,322],[439,321],[469,321],[425,209],[328,176],[340,267],6500);
 await L('dialog.reward-pack[open] [data-rune-id="rune.passive"]').waitFor();
 assert.equal((await state()).status,'REWARD');
}
async function portraitShop(){
 await rot(320,568);
 const before=await state(),shelves=L('.shop-shelves');
 const {x,y,width,height}=await shelves.boundingBox();
 const items=L('.shop-item:not([hidden])');
 await drag(x+width-13,y+height-30,x+width-13,y+30);
 assert.ok(await shelves.evaluate(e=>e.scrollTop>0));
 await button('룬 강화');
 await button('상품');
 await expect(items.first()).toBeInViewport({ratio:0.99});
 await button('연마·제거');
 await button('다음 상품');
 await expect(items.first()).toBeInViewport({ratio:0.99});
 await button('룬 강화');
 await button('상품');
 await expect(L('.shop-pager')).toContainText('상품 3 / 3');
 await expect(items.first()).toBeInViewport({ratio:0.99});
 await button('이전 상품');
 assert.deepEqual(await state(),before);
}
async function buyService(){
 await L('dialog.reward-pack[open] [data-rune-id="rune.passive"] button').tap();
 await L('#leave-shop').waitFor();
 await portraitShop();
 await rot(390,844);
 await button('연마 대상 선택');
 const item=L('.service-picker [data-target-id]').first();
 await item.tap();
 await shot('d-polish');
 await L('#confirm-card-service').tap();
 await p.waitForFunction(()=>window.qaRun.getState().shop.services.POLISH.used);
 const first=await state();
 assert.ok(first.gold<20);
 await button('룬 강화 대상 선택');
 await L('.rune-upgrade-option button').first().tap();
 await L('#confirm-rune-upgrade').tap();
 await p.waitForFunction(()=>window.qaRun.getState().runes.orderedInstanceIds.some(id=>qaRun.getState().runes.instances[id].level===2));
 assert.equal((await state()).gold,first.gold-10);
 await L('#leave-shop').tap();
 await button('다음 지역으로');
 await L('#enter-stage').waitFor();
 await shot('e-harbor');
 assert.equal((await state()).status,'STAGE_INTRO');
}
try{
 await p.goto(base,{timeout:150000});
 await startup();
 await saveReward();
 for(const [i,delay] of [50,150,200,300,500,...Array(10).fill(90)].entries()){
  if(i)await loadReward();
  await probe(delay,i===14);
 }
 await direct();
 await loadReward();
 await buyService();
 assert.deepEqual(errors,[]);
 console.log('PASS reward continuity, 10 consecutive 90ms pairs, normal purchase and restore, shop services');
}catch(e){
 console.log((await L('body').innerText()).slice(-320));
 await shot('failure').catch(()=>{});throw e;
}finally{
 await writeFile(out+'/results.json',JSON.stringify({errors,trials},null,2));
 await browser.close();await server.close();
}
