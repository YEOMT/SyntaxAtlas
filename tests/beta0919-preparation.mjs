/** Run from the repo root. Defaults to assigned previews with the real UI.
 * SB_PREP_STATES may point to the independent replay's --all directory.
 * SB_PREP_BASE may point at another checkout to capture the comparison set. */
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';

const firsts=[1,4,8,13,18,23,28,33,38,43,48],guides=[7,12,17,22,27,32,37,42,47,48,49];
const devices=[[667,375],[390,844],[1024,768],[768,1024],[1440,900],[320,568],[844,390],[1366,768]];
const states=process.env.SB_PREP_STATES,baseline=process.env.SB_PREP_BASE,quick=!!baseline||process.argv.includes('--quick');
const out=resolve(process.env.SB_PROGRESS_OUT??'.local-validation/progress919',baseline?'before':'after');
mkdirSync(out,{recursive:true});
const fixture=key=>JSON.parse(readFileSync(join(states,key+'.json'),'utf8'));
function checked(c,cmd){
 const expectedRevision=c._state?.revision??0;
 const result=c.dispatch({commandId:'test919.'+expectedRevision,expectedRevision,...cmd});
 assert.ok(result.ok,result.message||cmd.type);
}
function preview(n){
 const stage=firsts.findLastIndex(x=>x<=n),first=firsts[stage]===n;
 const input=states?fixture(first?'STAGE_INTRO-'+n:'BETWEEN_BATTLES-'+(n-1)):{profile:{...newProfile('준비 검사'),guidedTutorialCompletedVersion:'0.2.1'}};
 const c=new RunController({profile:input.profile});
 if(states){
  const s=c._state=input.state;
  if(s.entryChoice?.pending)checked(c,{type:'CHOOSE_STAGE4_CONNECTOR',choiceId:s.entryChoice.choiceId,entryId:s.entryChoice.entryId,cardDefId:'card.and'});
  if(s.waterwaysEntryChoice?.pending)checked(c,{type:'CHOOSE_STAGE8_WORD',offerId:s.waterwaysEntryChoice.offerId,choice:'WHICH'});
 }else{
  checked(c,{type:'NEW_RUN',config:{seed:'progress-919'}});
  const s=c.getState();
  s.status=first?'STAGE_INTRO':'BETWEEN_BATTLES';
  s.progress={stageId:stage===10?'stage.final':'stage.'+String(stage+1).padStart(2,'0'),battleNumber:first?n:n-1,roundIndex:first?0:n-firsts[stage]-1};
  c._state=s;
 }
 const state=c._state;
 if(states){
  checked(c,{type:first?(n===1?'START_BATTLE':'ENTER_STAGE'):'NEXT_BATTLE'});
  if(c._state.status==='SHOP'){
   checked(c,{type:'LEAVE_SHOP',shopId:c._state.shop.shopId});
   if(c._state.status==='STAGE_INTRO')checked(c,{type:'ENTER_STAGE'});
  }
  assert.equal(c._state.status,'BATTLE');
  assert.equal(c._state.progress.battleNumber,n);
 }
 return JSON.stringify({state,profile:input.profile,first});
}
const all=Array.from({length:50},(_,i)=>i+1);
const cases=quick?[1,17,27,37,47,48,49,50]:all;
const inputs=new Map(cases.map(n=>[n,preview(n)]));
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({root:resolve(baseline||'.'),base:'/',cacheDir:join(out,'vite'),logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
const errors=[],rows=[];
let browser;
try{
 await server.listen();
 const base=server.resolvedUrls.local[0];
 browser=await chromium.launch();
 for(const [width,height] of devices.slice(0,quick?2:8)){
  const touch=width<1100;
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,locale:'ko-KR',serviceWorkers:'block'});
  page.setDefaultTimeout(30000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base,{timeout:240000});await page.locator('#start-run').waitFor({timeout:60000});
  const press=selector=>touch?page.locator(selector).tap():page.locator(selector).click();
  await page.evaluate(async()=>{
   const {renderBetween}=await import('/src/ui/progression.js'),root=document.getElementById('app');
   let release;
   window.show=async input=>{
    release?.();
    const {profile,state,first}=JSON.parse(input),noop=()=>{};
    window.started=0;
    const original=JSON.stringify(state);
    window.changed=()=>original!==JSON.stringify(state);
    release=renderBetween(root,state,{viewer:profile,onNext:()=>window.started++,onSaves:noop,onDictionary:noop,onLobby:noop,...first?{first,encounterIndex:0,onBack:noop,onSettings:noop}:{}});
    await document.fonts.ready;
    for(const img of root.querySelectorAll('.preparation-panorama img')){
     const deadline=performance.now()+15000;
     while(img.dataset.ready!=='true'||!img.complete||!img.naturalWidth||getComputedStyle(img).visibility!=='visible'){
      if(performance.now()>deadline)throw Error('Missing preparation image '+img.className);
      await new Promise(done=>requestAnimationFrame(done));
     }
    }
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    const scroll=root.querySelector('.preparation-scroll');
    const buttons=[...root.querySelectorAll('.preparation-links button,#next-battle,#first-battle-start')].map(b=>{
     const r=b.getBoundingClientRect();
     const visible=[.15,.5,.85].every(x=>[.18,.5,.82].every(y=>b.contains(document.elementFromPoint(r.x+r.width*x,r.y+r.height*y))));
     return {name:b.textContent,visible:visible&&!b.disabled&&b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1};
    });
    return {buttons,extra:scroll.scrollHeight-scroll.clientHeight,overflow:scroll.scrollWidth-scroll.clientWidth,
     art:root.querySelector('.monster-preview-image')?.getBoundingClientRect().height,
     directive:root.querySelector('.lesson-directive')?.innerText};
   };
  });
  const list=width===320||width===844||width===1366?[1,3,17,27,37,47,48,49,50]:cases;
  for(const n of list){
   const row={width,height,n,...await page.evaluate(input=>window.show(input),inputs.get(n))};
   rows.push(row);
   const shot=async name=>{
    await page.waitForTimeout(240);
    await page.screenshot({path:join(out,name+'-'+width+'.jpg'),quality:87,animations:'disabled'});
   };
   if([390,667,1440,320].includes(width)&&[1,17,37,47,50].includes(n))await shot('ready'+n);
   if(baseline)continue;
   assert.deepEqual(row.buttons.map(b=>b.name),['목표 문법',...guides.includes(n)?['보스 공략']:[],firsts.includes(n)?'전투 시작':'다음 전투']);
   assert.ok(row.buttons.every(b=>b.visible)&&row.overflow<=1,JSON.stringify(row));
   if(n===50)assert.equal(row.directive,'가장 자신 있는 문장으로 공격하세요.');
   if(width===1440&&n===1){await page.focus('.preparation-target');await page.keyboard.press('Enter');}
   else await press('.preparation-target');
   assert.equal(await page.locator('dialog[open] h2').first().innerText(),'목표 문법');
   assert.ok(await page.locator('dialog[open] .lesson-directive').innerText());
   if(width===1440)await page.keyboard.press('Escape');
   else await press('dialog[open] .dialog-header button');
   if(guides.includes(n)){
    await press('.preparation-boss');
    const guide='dialog[open] .boss-guide';
    const action=await page.locator(guide+' .boss-guide-mechanism strong').innerText();
    assert.ok(row.directive.endsWith(action));
    const more=page.locator(guide+' details summary');
    if(width===667&&[17,27,37,47].includes(n))await shot('guide'+n);
    if(await more.count()){
     await more.scrollIntoViewIfNeeded();
     const pos=()=>page.locator('dialog[open] .dialog-body').evaluate(el=>el.scrollTop);
     const prior=await pos();
     await press(guide+' details summary');
     assert.ok(await page.locator(guide+' details[open] :is(.boss-guide-example,small)').count());
     await press(guide+' details summary');
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(done)));
     assert.ok(Math.abs(prior-await pos())<2,JSON.stringify(row));
    }
    await press('.boss-guide-actions button');
   }
   await press('#next-battle,#first-battle-start');
   assert.ok(await page.evaluate(()=>window.started===1&&!window.changed()));
  }
  console.log(width+'x'+height,list.length,'previews, extra scroll',rows.filter(r=>r.width===width&&r.extra>1).length);
  await page.close();
 }
 assert.deepEqual(errors,[]);
}catch(error){
 console.error(error);throw error;
}finally{
 writeFileSync(join(out,'preparation.json'),JSON.stringify({errors,rows},null,2));
 await browser?.close();await server.close();
}
