/** Actual service confirmation, controller receipts, trusted follow-up taps.
 * Local only. Seeded shops and rewards are designated except review-28. */
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {start,send} from './helpers/starter096.js';

const old=process.argv.includes('--base'),shopBase=old?'../beta0913-base':'.';
const out=process.env.SB_POLISH_OUT||'.local-validation/beta0913/polish-'+(old?'before':'after');
const sizes=[[390,844],[844,390],[375,667],[740,360],[360,800],[1366,768],[1024,768],[768,1024],[320,568],[568,320],[667,375]];
const rows=[],errors=[];
const review=start('traveler',{seed:'review-28'});
const commands=JSON.parse((await readFile(new URL('fixtures/beta0912-review-28.json',import.meta.url),'utf8')).replaceAll('__RUN__',review.getState().runId));
for(const cmd of commands)send(review,cmd.type,cmd);
assert.equal(commands.length,45);
const child=review.getState().activeCardIds.find(id=>review.getState().cardInstances[id].cardDefId==='card.child');
assert.ok(child);
const vite=await createServer({root:shopBase,base:'/',server:{host:'127.0.0.1',port:5401,strictPort:true,watch:null,hmr:false},optimizeDeps:{noDiscovery:true,include:[]}});
await vite.listen();
const url=vite.resolvedUrls.local[0];
const browser=await chromium.launch({args:['--disable-gpu']});
await mkdir(out,{recursive:true});
async function page(width,height){
 const touch=width<=1024;
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
 p.setDefaultTimeout(12000);
 p.setDefaultNavigationTimeout(180000);
 p.on('pageerror',e=>errors.push(e.message));
 const session=await p.context().newCDPSession(p);
 await session.send('Network.enable');
 await session.send('Network.setBlockedURLs',{urls:['https://*','wss://*']});
 await p.route('**/local.html',r=>r.fulfill({body:'<!doctype html><title>Shop receipt</title>',contentType:'text/html'}),{times:1});
 await p.goto(url+'local.html');
 return p;
}
async function open(p,fixture){
 await p.evaluate(async seed=>{
  const {shop099}=await import('/tests/helpers/shop099.js');
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const c=shop099({runes:{past:1,adverbs:2}});
  const profile=seed?.profile??c.getProfile(),state=seed?.run??c.getState();
  const db=await new LocalStore({registry}).init();
  await db.saveProfile(profile);await db.writeProgress(profile.playerId,null,state,{localOnly:true});
  if(!seed){
   await db.saveRun(profile.playerId,1,state);
   await db.saveRun(profile.playerId,2,shop099({reward:true,runes:{svoo:1}}).getState());
  }
  db.db.close();
 },fixture);
 await p.goto(url+'?debug=1');
 await p.locator('#continue-run').waitFor({timeout:120000});
 await tap(p,'#continue-run');
 await p.locator('.shop-page').waitFor();
 await p.evaluate(async()=>{
  const {audio}=await import('/src/services/audio.js');
  const cue=audio.cue.bind(audio),polish=audio.playPolish.bind(audio);
  window.events=[];
  audio.cue=(id,opts)=>{const ok=cue(id,opts);events.push([id,ok]);return ok;};
  audio.playPolish=opts=>{events.push(['polish',opts.level]);return polish(opts)};
  document.addEventListener('pointerdown',e=>{
   const id=e.target.closest('.shop-footer button')?.id;
   if(id)events.push([id,Math.round(performance.now()-window.paidAt)]);
  },true);
  new MutationObserver(()=>{
   if(!window.paidAt&&document.querySelector('.polish-success'))window.paidAt=performance.now();
  }).observe(document.body,{childList:true,subtree:true});
 });
}
async function restore(p,slot){
 await tap(p,'#save-shop');
 await tap(p,'dialog[open] button[aria-label="슬롯 '+slot+' 불러오기"]');
 await p.waitForFunction(()=>!document.querySelector('dialog[open] .save-slots')||document.querySelector('dialog[open] .save-slots .flow-actions .primary'));
 const confirm=p.locator('dialog[open] .save-slots .flow-actions .primary');
 if(await confirm.count())await tap(p,'dialog[open] .save-slots .flow-actions .primary');
 await p.locator('dialog[open] .save-slots').waitFor({state:'detached'});
 await p.evaluate(()=>{window.events=[];window.paidAt=0;});
 assert.equal(await p.locator('.polish-success').count(),0);
}
const tap=(p,s)=>p.viewportSize().width<=1024?p.locator(s).first().tap():p.locator(s).first().click();
async function measure(p,kind='polish',ms=0){
 return p.evaluate(async({kind,ms})=>{
  if(ms){
   const remaining=ms-(performance.now()-window.paidAt);
   if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));
  }
  const panel=document.querySelector(kind==='polish'?'.polish-success':'.rune-shop-success');
  if(!panel)return null;
  const r=panel.getBoundingClientRect();
  const gap=el=>{
   const b=el.getBoundingClientRect();
   return b.width&&b.height?Math.max(b.left-r.right,r.left-b.right,r.top-b.bottom,b.top-r.bottom):Infinity;
  };
  const minGap=Math.min(...[...document.querySelectorAll('.shop-page button,.shop-page summary,.shop-resources,.preparation-actions')].map(gap));
  return {width:innerWidth,height:innerHeight,kind,text:panel.innerText,rect:[r.left,r.top,r.right,r.bottom].map(Math.round),minGap,
   inside:r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,
   passThrough:[panel,...panel.querySelectorAll('*')].every(n=>getComputedStyle(n).pointerEvents==='none'),
   controls:panel.querySelectorAll('button,[data-card-id],[tabindex],[role=button]').length,
   targets:Object.fromEntries([...document.querySelectorAll('.shop-footer button')].map(e=>{
    const b=e.getBoundingClientRect();return [e.id,[b.x+b.width/2,b.y+b.height/2]];
   })),
   dialogs:document.querySelectorAll('dialog[open]').length,locked:panel.dataset.locked,
   status:panel.getAttribute('role'),calls:window.events};
 },{kind,ms});
}
function verify(row){
 assert.ok(row?.inside&&row.passThrough&&row.minGap>=0,JSON.stringify(row));
 if(row.kind==='polish'){
  assert.equal(row.status,'status');
  assert.equal(row.controls,0);
  assert.match(row.text,/연마 \+1/);
  assert.match(row.text,/→/);
  assert.equal(row.calls.filter(([id])=>id==='polish').length,1);
 }
}
async function matrix(width,height,immediate=false){
 const p=await page(width,height);
 try{
  await open(p);
  const targets=immediate?[0]:[100,240,660];
  for(const ms of targets)for(const id of ['save-shop','leave-shop']){
   if(ms!==targets[0]||id!=='save-shop')await restore(p,1);
   await tap(p,'[data-service-kind=POLISH] button');
   await tap(p,'dialog[open] [data-target-id]');
   await tap(p,'#confirm-card-service');
   const row=await measure(p,'polish',ms);
   verify(row);
   assert.equal(row.dialogs,0);
   const args=row.targets[id];
   await(width<=1024?p.touchscreen.tap(...args):p.mouse.click(...args));
   await p.locator(id==='save-shop'?'dialog[open] .save-slots':'dialog[open] button.primary').waitFor();
   assert.equal(await p.locator('dialog[open]').count(),1);
   const events=await p.evaluate(()=>window.events.filter(([key])=>key.endsWith('-shop')));
   assert.equal(events.length,1);
   assert.equal(events[0][0],id);
   await p.keyboard.press('Escape');
   await p.locator('dialog[open]').waitFor({state:'detached'});
   const state=await p.evaluate(()=>__SB_DEV__.getState());
   assert.equal(state.economy.gold,82);
   assert.equal(state.shop.services.POLISH.used,true);
   rows.push({...row,id,ms,elapsed:events[0][1]});
   console.log(width,id,ms,events[0][1],row.minGap);
  }
  if(immediate)return;
  for(const kind of ['topaz','direct']){
   await restore(p,kind==='topaz'?2:1);
   if(kind==='direct'){
    await tap(p,'[data-service-kind=RUNE_UPGRADE] button');
    await tap(p,'dialog[open] [data-rune-id="rune.adverbs"] button');
    await tap(p,'#confirm-rune-upgrade');
   }else await tap(p,'dialog[open] [data-rune-id="rune.svoo"] button');
   await p.waitForTimeout(240);
   const a=await measure(p,kind);verify(a);
   await p.waitForTimeout(420);
   const b=await measure(p,kind);verify(b);
   assert.equal(b.locked,'true');
   assert.match(b.text,kind==='direct'?/비취 룬 Lv.2 → Lv.3 · −16골드/:/×1.70\s*→\s*×2.40/);
   for(const cue of ['upgrade_draw','upgrade_lock'])assert.equal(b.calls.filter(([id,ok])=>id===cue&&ok).length,1,JSON.stringify(b));
   assert.equal(await p.locator('.rune-shop-success').count(),1);
   rows.push({...b,initial:a.rect});
   console.log(width,kind,b.minGap);
  }
 }finally{await p.close();}
}

async function natural(width,height){
 const p=await page(width,height);
 try{
  await open(p,{profile:review.getProfile(),run:review.getState()});
  const target='dialog[open] [data-target-id="'+child+'"]';
  const activate=async()=>{await tap(p,'[data-service-kind=POLISH] button');await tap(p,target);};
  const state=()=>p.evaluate(()=>__SB_DEV__.getState());
  const before=await state();
  assert.equal(before.economy.gold,24);
  await activate();await tap(p,'#cancel-shop-target');
  assert.deepEqual(await state(),before);
  assert.equal(await p.locator('.polish-success').count(),0);
  await activate();await tap(p,'#confirm-card-service');
  await p.waitForTimeout(240);
  const row=await measure(p);
  rows.push({...row,kind:'review-28'});console.log(row);
  await p.screenshot({path:out+'/child-'+width+'.png'});
  const next=await state();
  assert.equal(next.economy.gold,16);
  assert.equal(next.cardInstances[child].polishLevel,1);
  if(old){assert.ok(!row.passThrough&&row.minGap<0);return;}
  verify(row);
  assert.match(row.text,/child · 연마 \+1/);
  assert.match(row.text,/10 → 20점/);
  await p.setViewportSize({width:height,height:width});
  await p.waitForTimeout(200);
  const turned=await measure(p);verify(turned);
  rows.push({...turned,kind:'rotated'});
  await tap(p,'.shop-notices>summary');
  await p.waitForTimeout(100);
  const expanded=await measure(p);verify(expanded);
  rows.push({...expanded,kind:'expanded'});
  const session=await p.context().newCDPSession(p);
  await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.25});
  await p.waitForTimeout(180);
  const zoom=await measure(p);verify(zoom);
  const view=await p.evaluate(()=>[visualViewport.width,visualViewport.height,visualViewport.scale,visualViewport.offsetLeft,visualViewport.offsetTop]);
  assert.ok(view[2]>=1.24&&zoom.rect[0]>=Math.floor(view[3])&&zoom.rect[1]>=Math.floor(view[4])&&
    zoom.rect[2]<=Math.ceil(view[0]+view[3])&&zoom.rect[3]<=Math.ceil(view[1]+view[4]),JSON.stringify({zoom,view}));
  rows.push({...zoom,kind:'zoom',view});
  assert.equal(await p.locator('.shop-notices').getAttribute('open'),'');
  assert.deepEqual(await state(),next);
 }finally{await p.close();}
}

async function rapid(){
 const p=await page(390,844);
 try{
  await open(p);
  const buy='.shop-item:visible[data-item-kind=CARD] button.primary';
  if(!await p.locator(buy).count())await tap(p,'.shop-pager button:last-child');
  await tap(p,'.shop-notices>summary');
  await tap(p,'[data-service-kind=POLISH] button');
  await tap(p,'dialog[open] [data-target-id]');
  const frame=()=>p.evaluate(()=>({
   scrolled:document.querySelector('.shop-shelves').scrollTop,
   expanded:document.querySelector('.shop-notices').open,
   focus:document.activeElement.closest('[data-service-kind]')?.dataset.serviceKind
  }));
  const before=await frame();
  assert.ok(before.expanded);
  await tap(p,'#confirm-card-service');
  const row=await measure(p,'polish',100);verify(row);
  const after=await frame();
  assert.deepEqual(after,{...before,focus:'POLISH'});
  await tap(p,buy);
  await p.locator('.shop-item[data-purchased=true]').waitFor({state:'attached'});
  assert.equal(await p.locator('.polish-success,.polish-slot-covered').count(),0);
  const result=await p.evaluate(()=>{
   const state=__SB_DEV__.getState();
   return {focus:document.activeElement.closest('[data-item-id]')?.dataset.purchased,
    purchased:state.shop.inventory.filter(item=>item.purchased).map(item=>item.price),
    gold:state.economy.gold,elapsed:Math.round(performance.now()-window.paidAt)};
  });
  assert.equal(result.focus,'true');
  assert.equal(result.purchased.length,1);
  assert.equal(result.gold,82-result.purchased[0]);
  assert.ok(result.elapsed<4500);
  rows.push({kind:'rapid',before,after,result});console.log('rapid',before,after,result);
 }finally{await p.close();}
}

// Individual renderer/controller cases can supply an operation target even if
// this seed's unmodified starting deck would only contain words.
async function services(){
 const p=await page(390,844);
 try{
  await p.goto(url);await p.locator('#start-run').waitFor({timeout:120000});
  await p.evaluate(async()=>{
   const {shop099}=await import('/tests/helpers/shop099.js');
   const {renderReward,renderBetween}=await import('/src/ui/progression.js');
   const {renderShop}=await import('/src/ui/shop.js');
   const {showTransactionFeedback}=await import('/src/ui/transactionFeedback.js');
   const {RunController}=await import('/src/game/runController.js');
   const {newProfile}=await import('/src/services/localStore.js');
   const root=document.querySelector('#app');
   let stop,fx;
   window.events=[];
   window.scenario=({paid,op,speed,off})=>{
    stop?.();window.events=[];
    const c=paid?shop099():new RunController({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1'}});
    if(!paid){
     if(!c.dispatch({type:'NEW_RUN',config:{seed:'packet0'}}).ok||!c.dispatch({type:'START_BATTLE'}).ok)throw Error('fixture');
     const s=c.getState();
     s.progress={stageId:'stage.02',roundIndex:0,battleNumber:4,contentBoundary:null};
     s.combat=null;c._beginBattle(s);s.combat.enemyState.hp=0;c._settleVictory(s);c._state=s;
    }
    // Assign only card type in this designated state. Prices, eligibility,
    // successive revisions and committed reward effects come from the controller.
    const target=c._state.activeCardIds[0];
    if(op)c._state.cardInstances[target].cardDefId='card.operation.supply';
    const before=c.getState(),settings={speed,effectsOff:off};
    const audio={playPolish:x=>events.push(['polish',x.level])};
    function command(cmd){
     const result=c.dispatch(cmd),after=c.getState();
     if(!result.ok)throw Error(result.message);
     document.querySelectorAll('dialog[open]').forEach(d=>d.close());stop();
     stop=paid?renderShop(root,after,{onSaves(){}}):renderBetween(root,after,{viewer:c.getProfile()});
     fx=showTransactionFeedback(root,before,after,result,cmd,{audio,...settings});
     showTransactionFeedback(root,before,after,result,cmd,{audio,...settings});
     window.effect={cost:before.economy.gold-after.economy.gold,level:after.cardInstances[target].polishLevel,
      delta:after.activeCardIds.length-before.activeCardIds.length};
     return result;
    }
    stop=(paid?renderShop:renderReward)(root,before,{command,settings,onSaves(){}});
   };
   window.stopLast=()=>{fx();stop();};
  });
  for(const [i,opts] of [
    {paid:true,op:false,speed:1},{paid:true,op:true,speed:1.5},
    {paid:false,op:false,speed:2},{paid:false,op:true,speed:1,off:true}
   ].entries()){
   await p.evaluate(opts=>scenario(opts),opts);
   const selector=opts.paid?'[data-service-kind=POLISH] button':'dialog[open] [data-service-kind=POLISH] button';
   await tap(p,selector);
   await tap(p,'dialog[open] [data-target-id]');await tap(p,'#confirm-card-service');
   await p.waitForTimeout(240);
   const row=await measure(p);
   verify(row);
   assert.equal(await p.locator('.polish-success').count(),1);
   if(opts.op)assert.match(row.text,/전투당 1회 → 다시 뽑아 재사용/);
   const result=await p.evaluate(()=>window.effect);
   assert.deepEqual(result,{cost:opts.paid?8:0,level:1,delta:0});
   rows.push({...row,...opts,...result});console.log('service',i,row.text.replaceAll('\n',' '),result);
  }
  await p.evaluate(()=>stopLast());assert.equal(await p.locator('.polish-success').count(),0);
 }finally{await p.close();}
}
try{
 const one=process.argv.find(a=>a.startsWith('--only='))?.slice(7);
 if(!one||one==='natural')for(const [w,h] of [sizes[0],sizes[1],sizes[9]])await natural(w,h);
 if(!old){
  if(!one||one==='services')await services();
  if(!one||one==='rapid'||one==='services')await rapid();
  for(const [width,height] of sizes)if(!one||one==='matrix'||one==='immediate'||+one===width){
   try{await matrix(width,height,one==='immediate');}
   catch(e){errors.push(width+' '+e.message);console.error(width,e.stack);}
  }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',rows.length);
}finally{
 await writeFile(out+'/checks.json',JSON.stringify({chromium:browser.version(),rows,errors},null,2)+'\n');
 await browser.close();await vite.close();
}
