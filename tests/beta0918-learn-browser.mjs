// Assigned #1 and #27. No reward dispatch, local writes or public leaderboard access.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const dir='.local-validation/beta0918/learn';
await mkdir(dir,{recursive:true});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
const browser=await chromium.launch();
try{
 const pages=new Map();
 for(const [width,height] of [[844,390],[768,1024],[1024,768],[390,844],[320,568],[667,375],[1440,900]]){
  const touch=width<1200;
  const p=pages.get(touch)??await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
  if(!pages.has(touch)){
   p.on('pageerror',e=>{errors.push(e.message);console.error(e);});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base,{timeout:180000});
   await p.locator('#start-run').waitFor({timeout:180000});
   await p.evaluate(mountCombatQA);
   await p.evaluate(async()=>{
    const {attack}=await import('/tests/helpers/attack098.js');
    const {renderReward}=await import('/src/ui/progression.js');
    const {openRecentAttack}=await import('/src/ui/overlays.js');
    const {applyProfileEvent}=await import('/src/services/localStore.js');
    const original=q.audio.play.bind(q.audio);
    q.audio.play=(name,a)=>{if(name==='operation')q.sounds++;return original(name,a);};
    q.open=(source)=>{
     q.dispose?.();q.view?.cleanup();q.dispose=null;
     const reward=source==='reward';
     const {controller:c,resolution:r}=attack(1,1,reward?'He needs friend.':'She has really made homes.',
      {returnController:true,...(reward?{}:{selections:{3:'form.make.past'},runes:['presentPerfect']})});
     q.profile=applyProfileEvent(c.getProfile(),{type:'ATTACK',resolution:r});
     q.c=c;
     q.snapshot=()=>JSON.stringify([c.getState(),c.getProfile(),q.profile,{...localStorage}]);
     q.before=q.snapshot();q.sounds=0;
     if(reward)q.dispose=renderReward(q.root,c.getState(),{command:()=>{throw Error('unexpected reward action');}});
     else openRecentAttack(c.getState(),q.profile);
    };
   });
   pages.set(touch,p);
  }else await p.setViewportSize({width,height});
  p.setDefaultTimeout(15000);
  await p.waitForFunction(w=>Math.abs(visualViewport.width-w)<2,width);
  const press=l=>touch?l.tap():l.click();
  const shot=part=>p.screenshot({path:dir+'/'+width+'-'+part+'.jpg',quality:88});
  const dialog=p.locator('dialog[open]');
  const b=label=>dialog.getByRole('button',{name:label,exact:true});
  const sheet=dialog.locator('.practice-sheet:not(.practice-paused)');
  const card=id=>sheet.locator('.word-card[data-card-id="practice.'+id+'"]');
  const set=async(id,form)=>{
   await press(card(id).locator('.form-button'));
   await press(sheet.locator('[data-form-id="form.'+form+'"]'));
  };
  const bounds=async loc=>assert.ok(await loc.evaluate(n=>{
   const r=n.getBoundingClientRect();
   return r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&
    n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  }),await loc.innerText());
  const unchanged=async()=>assert.ok(await p.evaluate(()=>q.snapshot()===q.before));
  console.log('opening',width,height);
  await p.evaluate(()=>q.open('reward'));
  await press(dialog.locator('.credit-result summary'));
  await b('고쳐보기').scrollIntoViewIfNeeded();
  const rewardPosition=()=>dialog.evaluate(n=>[n.querySelector('.dialog-body').scrollTop,
   ...[...n.querySelectorAll('[data-choice-id]')].map(x=>x.dataset.choiceId)]);
  const before=await rewardPosition();
  await press(b('고쳐보기'));
  const support=b('연습용 a 추가');
  await support.waitFor();
  await bounds(support);await bounds(b('보상으로'));await bounds(b('문장 확인'));
  assert.equal(await card('extra').count(),0);
  assert.doesNotMatch(await sheet.innerText(),/현재 연습 판정|완성됐어요/);
  assert.equal(await p.evaluate(()=>q.sounds),0);
  await shot('helper');
  await press(support);
  await press(b('되돌리기'));
  await support.waitFor();
  await press(support);
  assert.equal(await support.count(),0);
  await set('extra','a.an');await press(b('문장 확인'));
  assert.match(await sheet.innerText(),/an → a/);
  await set('extra','a.a');await press(b('문장 확인'));
  assert.match(await sheet.innerText(),/문장이 완성/);
  await press(b('선생님께 보여 주기'));await press(b('판정 정보 복사'));
  assert.equal(JSON.parse(await sheet.locator('textarea').inputValue()).sentence,'He needs a friend.');
  await press(b('연습으로'));
  await press(b('보상으로'));
  assert.deepEqual(await rewardPosition(),before);
  assert.ok(await p.evaluate(()=>document.activeElement.textContent==='고쳐보기'));
  await unchanged();
  await p.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  await p.evaluate(()=>q.open('record'));
  await press(dialog.locator('.dictionary-entry summary').first());
  const cause=await dialog.locator('.credit-cause').first().innerText();
  assert.match(cause,/4번째 made.*과거형.*has 뒤.*과거분사/);
  await press(b('고쳐보기'));
  assert.match(await sheet.innerText(),/원래 과거형 .*연습 과거형/);
  await set(3,'make.pp');
  assert.match(await sheet.innerText(),/원래 과거형 .*연습 과거분사/);
  await press(b('문장 확인'));
  assert.match(await sheet.innerText(),/문장이 완성/);
  assert.ok(await sheet.evaluate(n=>[n,...n.querySelectorAll('.practice-feedback,.practice-board,.practice-tools')].every(el=>el.scrollWidth<=el.clientWidth+1)));
  await shot('forms');
  await press(b('기록으로'));
  await unchanged();
  await p.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  const reduced=width===844;
  await p.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  await p.evaluate(async()=>{
   const {aidRecord}=await import('/src/game/bossPaths.js');
   q.reset();
   const s=q.c.getState();
   s.progress={stageId:'stage.06',battleNumber:27,roundIndex:4,contentBoundary:null};
   q.c._beginBattle(s);
   const c=s.combat;
   const regular=c.temporaryCardIds.find(id=>c.temporaryCardMeta[id].crystalBearing);
   const entry={crystal:true,ordinal:c.aidReceipts?.length??0,key:'twice',goal:'CRYSTAL0'};
   const twin=s.activeCardIds[0],aid=aidRecord(s,entry);
   (c.aidReceipts??=[]).push({...entry,id:aid.id,turn:c.turnIndex});
   c.temporaryCardMeta[aid.id]=aid.meta;
   c.temporaryCardIds.push(aid.id);s.cardInstances[aid.id]=aid.card;
   s.cardInstances[twin].cardDefId=aid.card.cardDefId;
   const ids=[regular,twin,aid.id];
   c.drawIds=[...c.handIds,...c.drawIds].filter(id=>!ids.includes(id));
   c.handIds=ids;
   c.enemyState.hp=1;
   q.c._state=s;
   q.f.checked(q.c,{type:'ADD_CARD',cardId:regular});
   const {renderCombat}=await import('/src/ui/combat.js');
   q.rerender=locked=>{q.view=renderCombat(q.root,q.c.getState(),{
    previous:q.view,locked,command:cmd=>{const out=q.f.checked(q.c,cmd);q.rerender(false);return out;}
   });};
   q.rerender(true);
   await q.view.imagesReady;
   await Promise.all([...document.querySelectorAll('.monster-image,.frost-core-marker')].filter(i=>i.src).map(i=>i.decode()));
   q.markers=()=>[...document.querySelectorAll('.word-card:has(.frost-core-marker)')].map(n=>n.dataset.cardId).sort();
   q.correct=[regular,aid.id].sort();

  });
  assert.equal(await p.locator('.frost-cue,.frost-cue-static').count(),0);
  // Wait for the mock pre-hit view to settle after a viewport rotation.
  await p.waitForFunction(()=>[...document.querySelectorAll('[data-boss-asset="frost_core"]')].every(n=>n.getBoundingClientRect().width>0));
  const pulse=await p.evaluate(async reduced=>{
   q.rerender(false);
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   await new Promise(r=>setTimeout(r,95));
   const marked=selector=>[...document.querySelectorAll(selector)].filter(n=>n.getBoundingClientRect().width>0&&
    (reduced?getComputedStyle(n).outlineWidth==='2px':getComputedStyle(n).animationName==='frost-cue')).length;
   const measurements={
    mat:marked('.combat-sentence .frost-core-marker'),hand:marked('.hand-cards .frost-core-marker'),
    cores:marked('.monster-slot [data-boss-asset="frost_core"],.boss-compact-icons:not(.core-strip),.core-strip>span:not(.broken)'),
    ids:JSON.stringify(q.markers())===JSON.stringify(q.correct)
   };
   return measurements;
  },reduced);
  console.log(width,height,'crystal cue',pulse);
  await shot('snow');
  assert.equal(pulse.mat,1);
  assert.equal(pulse.hand,1);
  assert.ok(pulse.ids&&pulse.cores>0);
  const rescue=p.locator('.hand-cards .word-card:has(.frost-core-marker) .card-body');
  await press(rescue);
  await p.waitForFunction(()=>document.querySelectorAll('.combat-sentence .frost-core-marker').length===2);
  assert.equal(await p.locator('.frost-cue,.frost-cue-static').count(),0);
  console.log('PASS',width,height,'first suggestion, an→a, nested return, form selection, frost cues');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
