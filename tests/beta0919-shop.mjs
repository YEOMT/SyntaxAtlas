// UI-40..50. The default fixture is assigned, then every transaction uses RunController.
// Optionally pass SB_SHOP_STATES pointing at the school-7 replay directory for 4-slot offers.
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const replay=process.env.SB_SHOP_STATES;
const fixture=name=>replay&&readFileSync(join(replay,name+'.json'),'utf8');
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],browser=await chromium.launch(),errors=[];
const p=await browser.newPage({viewport:{width:667,height:375},isMobile:true,hasTouch:true,serviceWorkers:'block'});
p.setDefaultTimeout(15000);
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
const L=q=>p.locator(q),tap=q=>L(q).first().tap();
const shot=key=>p.screenshot({path:'.local-validation/shop919/'+key+'.jpg',quality:90});
const reset=options=>p.evaluate(o=>qa.reset(o),options);
const live=()=>p.evaluate(()=>qa.c.getState());
const exposed=async selector=>{
 const points=await L(selector).evaluateAll(nodes=>nodes.map(n=>{
  const {x,y,width,height}=n.getBoundingClientRect();
  return n.contains(document.elementFromPoint(x+width/2,y+height/2))&&n.scrollWidth<=n.clientWidth+1;
 }));
 assert.ok(points.length&&points.every(Boolean),selector+' '+points);
};
const rotate=async(width,height)=>{await p.setViewportSize({width,height});await p.waitForTimeout(350);};
try{
 await p.goto(base,{timeout:150000});await L('#start-run').waitFor({timeout:60000});
 await p.evaluate(async()=>{
  const [{shop099},{RunController},{renderShop},{renderReward}]=await Promise.all([
   import('/tests/helpers/shop099.js'),import('/src/game/runController.js'),
   import('/src/ui/shop.js'),import('/src/ui/progression.js')]);
  const root=document.querySelector('#app');
  window.qa={
   reset(options){
    if(typeof options==='string'){
     const {state,profile}=JSON.parse(options);
     this.c=new RunController({initialState:state,profile});
    }else this.c=shop099(options);
    this.calls=[];
    this.render();
   },
   render(state=this.c.getState()){
    this.stop?.();
    document.querySelectorAll('dialog[open]').forEach(d=>d.close());
    if(!['SHOP','REWARD'].includes(state.status))return;
    this.stop=(state.status==='SHOP'?renderShop:renderReward)(root,state,{onSaves(){},command:cmd=>{
     const result=this.c.dispatch(cmd);this.calls.push([cmd.type,result.ok]);
     if(result.ok)this.render();
     return result;
    }});
   }
  };
  await document.fonts.ready;
 });
 // Presentation-only variant. A zero skip award must never advertise extra gold.
 await p.evaluate(()=>{
  qa.reset({reward:true});
  const s=qa.c.getState();
  s.reward.choices[0]={choiceId:s.reward.choices[0].choiceId,kind:'CARD',cardDefId:'card.operation.recycle'};
  s.reward.skipGold=0;
  qa.render(s);
 });
 await expect(L('#skip-reward:visible')).toHaveText('건너뛰기');
 const ratio=await L('dialog[open] .reward-choice .operation-limit').first().evaluate(limit=>{
  const luminance=color=>color.match(/\d+/g).slice(0,3).reduce((value,channel,i)=>{
   const c=Number(channel)/255;
   return value+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },0);
  const background=luminance(getComputedStyle(limit.closest('.word-card')).backgroundColor);
  return (background+.05)/(luminance(getComputedStyle(limit).color)+.05);
 });
 assert.ok(ratio>=4.5,'operation limit contrast '+ratio);
 for(const paid of [false,true]){
  await reset(fixture(paid?'SHOP-13':'REWARD-22')??{reward:!paid});
  const source=paid?'.shop-item>button':'dialog[open] .mixed-rewards [data-rune-id]>button';
  const before=await live(),order=before.runes.orderedInstanceIds,last=order.at(-1);
  const offer=paid?before.shop.inventory[0]:before.reward.choices[0];
  const open=async()=>{
   await tap(source);
   await expect(L('.rune-swap[open] h2')).toHaveText('장착 룬 '+order.length+'개 중 교체');
   await expect(L('.swap-option')).toHaveCount(order.length);
   await exposed('.swap-option');
   await expect(L('#confirm-rune-swap')).toBeDisabled();
   await L('.swap-option').last().tap();
   assert.equal(await L('.swap-option[aria-pressed=true]').getAttribute('data-slot-id'),last);
   await expect(L('.swap-comparison')).toContainText('Lv.'+before.runes.instances[last].level);
   assert.doesNotMatch(await L('.swap-comparison').innerText(),/undefined|null/);
   if(paid)await expect(L('.swap-price')).toHaveText(offer.price+'골드 · '+before.economy.gold+' → '+(before.economy.gold-offer.price)+'골드');
   else await expect(L('.swap-price')).toHaveCount(0);
  };
  await open();
  await shot(paid?'shop-confirm':'reward-confirm');
  await rotate(390,844);await exposed('.swap-option');
  await p.keyboard.press('Escape');
  await L(source).first().waitFor();
  assert.deepEqual(await live(),before);
  await rotate(667,375);
  await open();
  await tap(paid?'#cancel-shop-replacement':'#cancel-reward-replacement');
  assert.deepEqual(await live(),before);
  assert.deepEqual(await p.evaluate(()=>qa.calls),[]);
  await open();await tap('#confirm-rune-swap');
  const after=await live();
  assert.deepEqual(await p.evaluate(()=>qa.calls),[[paid?'SHOP_BUY':'CHOOSE_REWARD',true]]);
  assert.equal(after.economy.gold,before.economy.gold-(paid?offer.price:0));
  assert.equal(after.runes.instances[after.runes.orderedInstanceIds.at(-1)].runeId,offer.runeId);
  assert.deepEqual(after.runes.orderedInstanceIds.slice(0,-1),order.slice(0,-1));
 }
 await reset(fixture('SHOP-13')??{});
 const original=await live();
 await exposed('.shop-shortcuts button');
 await tap('.shop-pager button:last-child');
 const page=await L('.shop-pager').textContent();
 await tap('.shop-shortcuts button:nth-child(2)');
 const service=kind=>'[data-service-kind='+kind+'] button';
 await exposed(service('POLISH')+','+service('REMOVE'));
 await tap(service('POLISH'));
 await tap('.service-grid .service-tile:enabled');
 await expect(L('.service-selection')).toContainText('최대 +');
 await expect(L('.service-selection')).toContainText(original.economy.gold+'골드 → '+(original.economy.gold-original.shop.services.POLISH.price)+'골드');
 await shot('polish');
 await tap('#cancel-shop-target');
 await tap(service('REMOVE'));
 await L('.service-filters select').last().selectOption({label:'이름순'});
 const card=L('.service-grid .service-tile').last();
 await card.tap();
 const position=()=>p.evaluate(()=>[document.querySelector('.service-list').scrollTop,
  document.querySelector('.service-grid [aria-pressed=true]').dataset.targetId]);
 const current=await position();
 await tap('#confirm-card-service');await tap('#cancel-shop-target');
 assert.deepEqual(await position(),current);
 await tap('#cancel-shop-target');await tap(service('REMOVE'));
 await expect(L('.service-filters select').last()).toHaveValue('이름순');
 assert.deepEqual(await position(),current);
 await tap('#cancel-shop-target');
 await tap('.shop-shortcuts button:first-child');
 assert.equal(await L('.shop-pager').textContent(),page);
 await exposed('.shop-item:not([hidden])>button');
 await tap('.shop-shortcuts button:last-child');await exposed(service('RUNE_UPGRADE'));
 await tap(service('RUNE_UPGRADE'));await tap('.rune-upgrade-option button:enabled');
 await expect(L('.rune-steps:visible')).toContainText(' → ');
 await expect(L('.shop-balance-preview')).toContainText(original.economy.gold+'골드 →');
 await tap('#cancel-rune-upgrade');await p.keyboard.press('Escape');
 await tap('#leave-shop');await p.getByRole('button',{name:'취소',exact:true}).tap();
 assert.deepEqual(await live(),original);
 await reset(fixture('SHOP-48')??{runes:{past:3,moonstone:3}});
 await expect(L(service('RUNE_UPGRADE'))).toHaveCount(0);
 await expect(L('.shop-shortcuts')).toContainText('모두 최고 레벨');
 assert.deepEqual(errors,[]);
 console.log('PASS shop/reward comparison, purchase, cancellation, rotation, pager, filter, confirmation and max-level state');
}catch(e){
 await shot('error');console.error(errors);throw e;
}finally{await browser.close();await server.close();}
