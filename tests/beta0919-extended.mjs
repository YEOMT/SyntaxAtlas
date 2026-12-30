// Additional UI states from real settled attacks or the school-7 tape. No production transport.
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

mkdirSync('.local-validation/beta0919',{recursive:true});
const browser=await chromium.launch();
const errors=[];
const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
try{
 const base=process.env.SB_BASE_URL??'http://127.0.0.1:5173/';
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 p.setDefaultTimeout(12000);
 await p.goto(base,{timeout:180000});await p.locator('#start-run').waitFor({timeout:180000});
 await p.evaluate(mountCombatQA);
 const L=selector=>p.locator(selector);
 const tap=selector=>L(selector).first().tap();
 const close=async()=>{await p.keyboard.press('Escape');await L('dialog[open]').waitFor({state:'detached'});};
 const test=await p.evaluate(async()=>{
  const {openRecords,openDeck,openDictionary}=await import('/src/ui/overlays.js');
  const {openHallOfFame}=await import('/src/ui/hallOfFame.js');
  const {DIFFICULTY_RULESETS}=await import('/shared/hallLocalContract.js');
  const {pickOperation}=await import('/src/ui/operationPicker.js');
  const {registryForVersion}=await import('/src/data/language/index.js');
  const {attack}=await import('/tests/helpers/attack098.js');
  q.reset();
  const player=q.c.getProfile(),s=q.c.getState();
  q.ask=()=>{
    const w=s.activeCardIds.find(id=>s.cardInstances[id].cardDefId==='card.be');
    const items=['a','b','c'].map((id,i)=>({cardInstanceId:id,card:{...s.cardInstances[w],instanceId:id,polishLevel:i===2?2:0}}));
    const cardInstances=Object.fromEntries(items.map(item=>[item.cardInstanceId,item.card]));
    q.log=[];
    pickOperation({state:{...s,cardInstances},model:{surface:'되찾기',operation:{type:'RETRIEVE',requestedCount:2}},
      opened:{candidates:items,actualCount:2},request:{},command:cmd=>{q.log.push(cmd);return {ok:true};}});
  };
  q.hallMock=()=>openHallOfFame({persistent:true,getStatus:async()=>({state:'LOCAL_ONLY'}),
    deviceSummary:async()=>({best:null,clears:[],runs:[{displayName:'흰구름',clearedBattles:12,bestDamage:210}]}),
    listTop:async()=>({entries:Array.from({length:50},(_,i)=>({owner:'test'+i,rank:i+1,alias:'별빛여우-'+(1000+i),difficulty:i%2+1,starterDeckId:'editor',clearedBattles:50,bestDamage:3013-i})),key:'test49'})},
    {profile:player,rulesetId:DIFFICULTY_RULESETS[0]});
  const {controller:c,resolution:r}=attack(1,42,'He needs friend.',{returnController:true});
  // The attack fixture isolates the run from profile writes. For this
  // cross-run check start a new expedition from a real recorded profile.
  const {RunController}=await import('/src/game/runController.js');
  const previous=attack(1,42,'They read a book.',{returnController:true});
  const {applyProfileEvent}=await import('/src/services/localStore.js');
  const returning=applyProfileEvent(previous.controller.getProfile(),{type:'ATTACK',resolution:previous.resolution});
  const next=new RunController({profile:returning});
  if(!next.dispatch({type:'NEW_RUN',config:{seed:'other-expedition'}}).ok)throw Error('New run failed');
  q.fresh=()=>openRecords(next.getProfile(),next.getState(),{initialTab:'grammar'});
  q.lengthy=()=>{
    const {controller}=attack(1,42,'I give you a book and you give me a book and they give her a book and we give him good book.',{returnController:true});
    openRecords(controller.getProfile(),controller.getState(),{initialTab:'recent'});
  };
  q.review=(mode='first')=>{
    const state=c.getState();
    if(mode==='empty')return openRecords(player,null);
    if(mode==='old')return openRecords(player,{...state,stats:{...state.stats,powerStartAttack:10}});
    return openRecords(player,state);
  };
  const read=res=>{
    const {dialog,close}=openRecords(player,{...s,stats:{...s.stats,history:[res]}},{initialTab:'recent'});
    const text=dialog.querySelector('.attack-receipt').textContent;
    close();return text;
  };
  // Rendering edge probes use copies of receipts. No regrading or settlement.
  const noHeal={...r,turnEndReceipt:{...r.turnEndReceipt,actualHeal:0,suppressed:true}};
  const phase=read({...noHeal,phaseId:'phase.x',phaseExcess:31});
  const guard=read({...noHeal,actualHpLoss:0,zeroReason:'BOSS_BLOCKED'});
  const excess=read({...noHeal,actualHpLoss:1,overkill:85,enemyHpAfter:0});
  const old=read({sentenceText:'old',finalPower:111});
  q.dict=()=>openDictionary({...s,vocabulary:{encounteredLexemeIds:[registryForVersion(s).cardById['card.like'].lexemeId]}});
  q.openPiles=()=>{const [id]=s.activeCardIds;
    const sample={...s,combat:{...s.combat,discardIds:[id]}};
    return openDeck(sample,'discard');};
  const {assignedCorridor}=await import('/tests/helpers/corridor-state.js');
  q.long=()=>{
    q.c=assignedCorridor({version:'0.14.0',sentences:[]}).c;
    const t=q.c.getState(),a=t.activeCardIds;
    t.combat.sentenceSlots=a.slice(0,24).map(cardInstanceId=>({cardInstanceId,selection:null}));
    t.combat.handIds=a.slice(24,28);t.combat.drawIds=a.slice(28);q.c._state=t;q.show();
  };
  return {phase,guard,excess,old};
 });
 assert.match(test.phase,/부위 초과 31/);assert.doesNotMatch(test.phase,/턴 종료 회복/);
 assert.match(test.guard,/방어에 막힘/);assert.match(test.guard,/실제 피해 0/);
 assert.match(test.excess,/초과 위력 85/);assert.doesNotMatch(test.old,/실제 피해 0|적 HP/);
 console.log('HP / historical receipt checks');
 const modal=fn=>p.evaluate(key=>{q[key]();},fn);
 await p.evaluate(()=>{q.review('empty');});
 assert.equal(await p.getByRole('button',{name:'전체 보기'}).count(),0);
 assert.doesNotMatch(await L('dialog').innerText(),/누적 위력 기록 범위/);
 await close();
 await p.evaluate(()=>{q.review('old');});
 assert.match(await L('dialog').innerText(),/누적 위력 기록 범위/);
 await p.getByRole('button',{name:'전체 보기'}).tap();
 await L('.attack-receipt').waitFor();await close();
 // A returning profile's previous grammar remains in the catalog but
 // cannot count as grammar used in the new, unplayed expedition.
 await modal('fresh');
 const learned=L('.grammar-entry').filter({hasText:'누적 사용'});
 assert.ok(await learned.count()>0);
 await tap('.records-grammar .catalog-search input[type=checkbox]');
 assert.equal(await L('.grammar-entry:visible').count(),0);
 await tap('.records-grammar .catalog-search input[type=checkbox]');
 assert.equal(await L('.grammar-entry:visible').count(),40);
 await close();
 await modal('lengthy');await tap('.attack-receipt > summary');
 const original=L('.attack-receipt .credit-original');
 assert.ok(await original.evaluate(n=>n.scrollHeight>n.clientHeight));
 await tap('.correction-jump');
 await p.waitForFunction(()=>document.querySelector('.credit-original').scrollTop>0);
 await tap('.practice-actions button');
 await L('.practice-board').waitFor();
 await tap('.practice-sheet header button');
 await close();
 await modal('dict');const def=await L('.dictionary-entry').first().innerText();
 assert.match(def,/동사/);assert.match(def,/전치사/);await close();
 await modal('openPiles');assert.match(await L('dialog').innerText(),/최근 버린 카드/);await close();
 await modal('ask');
 const options=L('.beta-target');
 assert.equal(await options.count(),3);
 assert.doesNotMatch(await L('.beta-options').innerText(),/\+0/);
 assert.match(await options.nth(0).innerText(),/#1/);
 assert.match(await options.nth(1).innerText(),/#2/);
 assert.doesNotMatch(await options.nth(2).innerText(),/#3/);
 assert.match(await options.nth(2).innerText(),/\+2/);
 await options.nth(1).tap();await options.nth(0).tap();assert.equal(await options.nth(1).locator('strong').innerText(),'1');
 await tap('.beta-confirm');await L('dialog').waitFor({state:'detached'});
 assert.deepEqual(await p.evaluate(()=>q.log.map(r=>r.targetCardIds)),[['b','a']]);
 console.log('archive, dictionary, discard and ordered picker');
 await modal('hallMock');
 await L('.hall-entry').last().scrollIntoViewIfNeeded();
 await p.screenshot({path:'.local-validation/beta0919/hall-d1.jpg',quality:85});
 const select=L('.hall-board-select');
 assert.equal(await select.count(),0);
 assert.equal(await L('.hall-entry').count(),50);
 assert.equal(await L('.hall-entry .level').first().textContent(),'난이도 1');
 assert.equal(await L('.hall-entry .level').last().textContent(),'난이도 2');
 assert.equal(await L('.hall-own').count(),1);
 await tap('#hall-device');
 await tap('.device-history summary');
 assert.match(await L('.device-history').innerText(),/흰구름/);await close();
 console.log('D1 and D2 / 50 rows, progress without a clear');
 for(const [width,height] of [[390,844],[768,1024],[320,568]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(200);
  await modal('long');
  await tap('.comma-tool');await p.getByRole('button',{name:'위치 목록',exact:true}).tap();await L('.comma-gap-list button').nth(3).tap();
  const cards=L('.combat-sentence .word-card');
  assert.equal(await cards.count(),24);
  await cards.last().scrollIntoViewIfNeeded();
  await cards.last().locator('.card-body').tap();
  assert.equal(await cards.count(),23);
  await L('.comma-marker').waitFor();
  await cards.first().scrollIntoViewIfNeeded();
  const a=await cards.first().locator('.card-body').boundingBox(),b=await cards.nth(2).boundingBox();
  const cdp=await p.context().newCDPSession(p);
  const move=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x,y}]});
  const center=a.x+a.width/2,y=a.y+4;
  await move('touchStart',center,y);
  for(let i=1;i<=8;i++)await move('touchMove',center+(b.x+b.width-4-center)*i/8,y);
  await L('.drag-ghost').waitFor();
  assert.equal(await L('.drop-before,.drop-after').count(),1);
  await move('touchEnd');
  await L('.drag-ghost').waitFor({state:'detached'});
  assert.equal(await cards.count(),23);
  await cdp.detach();
  console.log(width,'24→23, comma and insert drag');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
