/** Display fixtures and real DOM interaction. No public Firebase or natural campaign claim. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {visibleArea} from './helpers/link-viewport-browser.js';
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5174/';
const out=process.env.SB_ENDING_UI_OUT||'.local-validation/monster-ending/ending-ui';
const only=process.argv.find(arg=>arg.startsWith('--section='))?.slice(10);
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();let context,page;
const report={scope:'Chromium display fixtures and DOM interaction; public Firebase / physical devices NOT RUN',checks:[],captures:[],errors:[]};
async function boot(width=1440,height=900,touch=false){
  await context?.close();context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch});page=await context.newPage();
  page.setDefaultTimeout(8000);page.on('pageerror',error=>report.errors.push(error.message));
  await page.goto(base+'#lobby',{timeout:90000});await page.locator('#start-run').waitFor();
}
async function capture(name){await page.screenshot({path:`${out}/${name}.png`});report.captures.push(name+'.png');}
async function check(name,fn){if(only&&!name.startsWith(only))return;try{report.checks.push({name,status:'PASS',evidence:await fn()});console.log('PASS',name);}catch(error){report.checks.push({name,status:'FAIL',error:error.stack});console.error('FAIL',name,error.message);}}
try{
  await check('A-ending-display-skip-replay-cleanup',async()=>{
    await boot(1366,768);await page.evaluate(async()=>{
      const {renderEnding}=await import('/src/ui/ending.js');
      const makeClock=()=>{let now=0,id=0;const tasks=new Map();return{now:()=>now,schedule:(fn,ms)=>{tasks.set(++id,{fn,at:now+ms});return id;},cancel:id=>tasks.delete(id),pending:()=>tasks.size,tick(ms){const end=now+ms;let budget=200000;while(true){if(!--budget)throw Error('Clock did not advance');const next=[...tasks].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;tasks.delete(next[0]);next[1].fn();}now=end;}};};
      const words=['book','plan','dream','make','be','have','bright','soon','i','a','by','and','operation.supply','smile'];
      const state={version:'0.14.0',vocabularyPolicy:'vocabulary.0.19.0',activeCardIds:[],cardInstances:{},rngState:{draw:12345,content:67890},config:{displayName:'여행자'}};
      for(let i=0;i<28;i++){const id='ending.display.'+i;state.activeCardIds.push(id);state.cardInstances[id]={instanceId:id,cardDefId:'card.'+words[i%words.length],polishLevel:i%words.length===12?1:i%4};}
      window.endingUI={done:0,titles:0,state,before:JSON.stringify(state),show(options={}){this.cleanup?.();this.clock=makeClock();this.cleanup=renderEnding(document.querySelector('#app'),{state:this.state,clock:this.clock,...options,onTitle:()=>{this.titles++;options.onTitle?.();},onDone:()=>this.done++});},tick(ms){this.clock.tick(ms);}};endingUI.show();
    });
    await expect(page.locator('.ending-overlay')).toHaveAttribute('data-stage','fade');
    await page.evaluate(()=>endingUI.tick(3000));await expect(page.locator('.ending-prelude')).toHaveText('그리고, 마지막 문장이 완성되었습니다.');
    await page.evaluate(()=>endingUI.tick(3000));await expect(page.locator('.ending-content h1')).toHaveText('SYNTAX ATLAS');assert.equal(await page.evaluate(()=>endingUI.titles),1);
    await page.evaluate(()=>endingUI.tick(4000));await expect(page.locator('.ending-overlay')).toHaveAttribute('data-stage','parade');
    const actors=await page.evaluate(async()=>{const {actorCenter}=await import('/src/ui/endingModel.js');const m=endingUI.cleanup.model;return m.actors.map(a=>({id:a.enemyId,battle:a.battleNumber,flip:a.flipX,center:actorCenter(a,m.paradeDuration,m.stages.length)}));});
    assert.equal(actors.length,50);assert.deepEqual(actors.map(a=>a.battle),Array.from({length:50},(_,i)=>i+1));assert.equal(actors.filter(a=>a.flip).length,21);
    const seenCards=new Set();let maxLiveActors=0;
    for(const actor of actors){
      await page.evaluate(center=>endingUI.tick(10000+center-endingUI.clock.now()),actor.center);
      const visible=page.locator(`.ending-parade-actor[data-enemy-id="${actor.id}"]`);await expect(visible).toHaveAttribute('data-loaded','true');await expect(visible).toHaveAttribute('data-flip-x',String(actor.flip));
      const evidence=await visible.evaluate(n=>({image:n.querySelector('img').naturalWidth,flip:getComputedStyle(n.querySelector('.ending-monster-art')).transform,float:n.querySelector('.ending-monster-float').style.transform,x:n.getBoundingClientRect().x}));assert.ok(evidence.image>0);assert.ok(evidence.flip.includes(actor.flip?'matrix(-1':'matrix(1'));
      maxLiveActors=Math.max(maxLiveActors,await page.locator('.ending-parade-actor').count());const actorGaps=await page.locator('.ending-parade-actor').evaluateAll(nodes=>{const boxes=nodes.map(n=>n.getBoundingClientRect()).sort((a,b)=>a.x-b.x);return boxes.slice(1).map((b,i)=>b.x-boxes[i].right);});for(const gap of actorGaps)assert.ok(Math.round(gap*100)>=1200);for(const id of await page.locator('.ending-card-track .ending-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.cardId)))seenCards.add(id);
      if(actor.battle===3)await capture('ending020-parade-pc');
    }
    assert.ok(maxLiveActors<15);assert.equal(seenCards.size,28);await page.evaluate(()=>endingUI.tick(76000-endingUI.clock.now()));
    await expect(page.locator('.ending-overlay')).toHaveAttribute('data-stage','sentence');await page.evaluate(()=>endingUI.tick(5000));await expect(page.locator('.ending-exclamation')).toHaveText('!');
    assert.deepEqual(await page.locator('.ending-word-sequence .card-word').allTextContents(),['You','made','it']);
    await page.evaluate(()=>endingUI.tick(1000+6500));await expect(page.locator('.ending-message')).toHaveCount(2);
    assert.equal(await page.locator('.ending-message').first().innerText(),'수많은 단어 중에서\n어떤 말을 고를지는\n언제나 당신의 몫이었습니다.');
    assert.equal(await page.locator('.ending-message').last().innerText(),'앞으로 당신만의 문장으로\n당신의 이야기를 써 내려가길.');
    await page.setViewportSize({width:390,height:844});await capture('ending020-message-portrait');
    const checkLayout=()=>page.evaluate(()=>{const d=document.querySelector('.ending-overlay').getBoundingClientRect(),controls=document.querySelector('.ending-controls').getBoundingClientRect(),content=[...document.querySelector('.ending-content').children].map(n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};});return{d:{x:d.x,y:d.y,w:d.width,h:d.height},controls:{x:controls.x,y:controls.y,w:controls.width,h:controls.height},content};});
    const portrait=await checkLayout();for(const r of portrait.content){assert.ok(r.y>=portrait.d.y-1);assert.ok(r.y+r.h<=portrait.controls.y+1);assert.ok(r.x>=portrait.d.x-1);assert.ok(r.x+r.w<=portrait.d.x+portrait.d.w+1);}
    await page.evaluate(()=>endingUI.tick(5500));await expect(page.locator('.ending-overlay')).toHaveAttribute('data-stage','player');await expect(page.locator('.ending-word-sequence')).toHaveAttribute('aria-label','Played by 여행자');
    await page.evaluate(()=>endingUI.tick(4000+4500));await expect(page.locator('.ending-credit-role')).toHaveText('GAME DESIGN & DEVELOPMENT');assert.deepEqual(await page.locator('.ending-word-sequence .card-word').allTextContents(),['Made','by','YeomT.']);await expect(page.locator('.ending-teacher')).toHaveText('대송중 교사 염정현');
    await page.setViewportSize({width:844,height:390});await capture('ending020-credits-landscape');const landscape=await checkLayout();for(const r of landscape.content)assert.ok(r.y+r.h<=landscape.controls.y+1);
    let heldBackground;await page.route('**/assets/ending/background.png',route=>{heldBackground=route;});
    await page.evaluate(()=>endingUI.tick(1500));await expect(page.locator('.ending-overlay')).toHaveAttribute('data-stage','return');await page.waitForTimeout(100);
    await page.locator('#skip-ending').click();assert.equal(await page.evaluate(()=>endingUI.done),1);if(heldBackground)await heldBackground.continue();await page.unroute('**/assets/ending/background.png');await page.waitForTimeout(50);await expect(page.locator('.ending-overlay')).toHaveCount(0);
    assert.equal(await page.evaluate(()=>JSON.stringify(endingUI.state)===endingUI.before),true);
    await page.evaluate(()=>{endingUI.show();endingUI.tick(11000);});
    // A rendered frame can precede the injected clock by <16ms. User commands
    // advance to the exact clock time; compare these committed pause boundaries.
    await page.locator('#pause-ending').click();const original=await page.evaluate(()=>endingUI.cleanup.sequence.current.stageTime);
    assert.equal(original,await page.evaluate(()=>endingUI.clock.now()-10000));await page.locator('#pause-ending').click();
    await page.locator('#ending-speed').click();const speedStarted=await page.evaluate(()=>endingUI.clock.now());
    await page.evaluate(()=>endingUI.tick(500));await page.locator('#pause-ending').click();const paused=await page.evaluate(()=>endingUI.cleanup.sequence.current.stageTime);
    assert.equal(paused,original+2*(await page.evaluate(()=>endingUI.clock.now())-speedStarted));
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));endingUI.tick(5000);Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));endingUI.tick(5000);delete document.hidden;});
    assert.equal(await page.evaluate(()=>endingUI.cleanup.sequence.current.stageTime),paused);
    await page.locator('#pause-ending').click();await page.locator('#ending-speed').click();const resumed=await page.evaluate(()=>endingUI.clock.now());
    await page.evaluate(()=>endingUI.tick(500));await page.locator('#pause-ending').click();assert.equal(await page.evaluate(()=>endingUI.cleanup.sequence.current.stageTime),paused+(await page.evaluate(()=>endingUI.clock.now())-resumed));
    await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>endingUI.done),2);
    await page.evaluate(()=>{endingUI.show();endingUI.cleanup();endingUI.tick(200000);});assert.equal(await page.evaluate(()=>endingUI.done),2);assert.equal(await page.evaluate(()=>endingUI.clock.pending()),0);await expect(page.locator('.ending-overlay')).toHaveCount(0);
    await page.evaluate(()=>{endingUI.show();endingUI.tick(107000);});assert.equal(await page.evaluate(()=>endingUI.done),3);await expect(page.locator('.ending-overlay')).toHaveCount(0);
    await page.evaluate(()=>{endingUI.show({effectsOff:true});endingUI.tick(15000);});const still=await page.locator('.ending-monster-float').evaluateAll(nodes=>nodes.map(n=>n.style.transform));assert.ok(still.length>0&&still.every(t=>t==='none'));const failedActor=page.locator('.ending-parade-actor[data-enemy-id="boss.stage1"]');await failedActor.locator('img').evaluate(image=>image.src='/assets/__ending020_missing_idle__.png');await expect(failedActor).toHaveAttribute('data-failed','true');await expect(failedActor.locator('.ending-monster-fallback')).toBeVisible();assert.equal(await failedActor.locator('.ending-monster-fallback').evaluate(n=>n.closest('.ending-monster-art')),null);await page.locator('#skip-ending').click();assert.equal(await page.evaluate(()=>endingUI.done),4);
    await page.evaluate(()=>{endingUI.show({onTitle:()=>{throw Error('Injected presentation callback failure');}});endingUI.tick(6000);});await expect.poll(()=>page.evaluate(()=>endingUI.done)).toBe(5);await expect(page.locator('.ending-overlay')).toHaveCount(0);
    const largeDeckLayouts=[];
    for(const [width,height,count]of [[360,740,36],[390,844,48],[844,310,120]]){
      await page.setViewportSize({width,height});
      await page.evaluate(count=>{const state={...endingUI.state,activeCardIds:[],cardInstances:{}};for(let i=0;i<count;i++){const id='large-deck.'+i;state.activeCardIds.push(id);state.cardInstances[id]={instanceId:id,cardDefId:'card.book',polishLevel:i%4};}endingUI.show({state});endingUI.tick(10000+endingUI.cleanup.model.paradeDuration/2);},count);
      await expect(page.locator('.ending-overlay')).toHaveAttribute('data-stage','parade');
      const layout=await page.locator('.ending-card-track').evaluate(track=>{const bounds=track.getBoundingClientRect(),rows=new Map();for(const card of track.children){const r=card.getBoundingClientRect(),key=card.style.top;const row=rows.get(key)??[];row.push({x:r.x,y:r.y,w:r.width,h:r.height});rows.set(key,row);}const gaps=[];for(const row of rows.values()){row.sort((a,b)=>a.x-b.x);for(let i=1;i<row.length;i++)gaps.push(row[i].x-row[i-1].x-row[i-1].w);}return{track:{top:bounds.top,bottom:bounds.bottom},cards:[...rows.values()].flat(),rows:rows.size,minGap:Math.min(...gaps)};});
      assert.ok(Math.round(layout.minGap*100)>=800,JSON.stringify(layout));assert.equal(layout.rows,count>48?2:1);
      for(const card of layout.cards){assert.ok(Math.floor(card.y)>=Math.floor(layout.track.top));assert.ok(Math.ceil(card.y+card.h)<=Math.ceil(layout.track.bottom));if(count>48)assert.ok(card.h>=46);}
      const actorGaps=await page.locator('.ending-parade-actor').evaluateAll(nodes=>{const boxes=nodes.map(n=>n.getBoundingClientRect()).sort((a,b)=>a.x-b.x);return boxes.slice(1).map((b,i)=>b.x-boxes[i].right);});for(const gap of actorGaps)assert.ok(Math.round(gap*100)>=1200);largeDeckLayouts.push({width,height,count,...layout,actorGaps});await page.evaluate(()=>endingUI.cleanup());
    }
    return {stages:9,actorsDecoded:actors.length,flipped:actors.filter(a=>a.flip).length,cardsTraversed:seenCards.size,maxLiveActors,portrait,landscape,largeDeckLayouts,titleCallback:true,paradeSpeedOnly:true,manualVisibilityIndependent:true,skipOnce:true,cleanupCancels:true,replayDisplayOnly:true,lateImageCannotReopen:true,reducedMotionStatic:true,missingImageFallback:true,presentationFailureReturns:true,sourceAndRngUnchanged:true};
  });
  await check('B-hall-states-text-query-and-close',async()=>{
    await boot(844,390,true);await page.evaluate(async()=>{
      const {openHallOfFame}=await import('/src/ui/hallOfFame.js');window.hallUI={calls:0,state:'UNCONFIGURED',entries:[],own:{displayName:'QA',clearedBattles:49,bestDamage:9000,bestSentence:'I go.'}};
      hallUI.service={getStatus:async()=>({state:hallUI.state,persistent:true}),getOwnBest:async()=>hallUI.own,listTop:async()=>{hallUI.calls++;if(hallUI.fail)throw Error('test network');if(hallUI.slow)return new Promise(resolve=>hallUI.resolve=resolve);return {uid:'mine',entries:hallUI.entries};}};
      hallUI.retries=0;hallUI.open=()=>hallUI.view=openHallOfFame(hallUI.service,{profile:{playerId:'local'},onRetrySubmission:async()=>{hallUI.retries++;hallUI.state='REGISTERED';}});hallUI.open();
    });
    await expect(page.locator('.hall-connection')).toHaveText('공용 랭킹 준비 중');assert.equal(await page.evaluate(()=>hallUI.calls),0);
    await page.getByRole('button',{name:/^명예의 전당 닫기/}).click();
    await page.evaluate(()=>{hallUI.state='REGISTERED';hallUI.entries=[{uid:'mine',displayName:'<img src=x onerror=alert(1)>',clearedBattles:50,bestDamage:900,bestSentence:'I <think> & go.'},{uid:'other',displayName:'QA',clearedBattles:49,bestDamage:9000,bestSentence:'I go.'}];hallUI.open();});
    await expect(page.locator('.hall-entry')).toHaveCount(2);assert.equal(await page.evaluate(()=>hallUI.calls),1);
    await expect(page.locator('.hall-own')).toHaveCount(1);await expect(page.locator('.hall-entry img')).toHaveCount(0);
    // Firestore publishes no sentence, and a lobby opening performs only one public read.
    await expect(page.locator('.hall-entry .hall-sentence')).toHaveCount(0);
    await expect(page.locator('#hall-refresh')).toHaveCount(0);
    await page.locator('.hall-row').first().tap();assert.equal(await page.evaluate(()=>hallUI.calls),1);
    await expect(page.locator('.hall-name').first()).toHaveText('<img src=x onerror=alert(1)>');
    const closeHall=async()=>{await page.evaluate(()=>hallUI.view.close());await expect(page.locator('.hall-dialog')).toHaveCount(0);};
    await closeHall();await page.evaluate(()=>{hallUI.state='OUTSIDE_TOP50';hallUI.entries=[];hallUI.open();});
    await expect(page.locator('.hall-own-position')).toContainText('50위 밖');await page.getByRole('tab',{name:'내 기기 기록',exact:true}).click();await expect(page.locator('.hall-summary:visible')).toContainText('49 / 50');
    await expect(page.locator('.hall-local-best .hall-sentence')).toHaveText('I go.');
    await closeHall();await page.evaluate(()=>{hallUI.state='PENDING';hallUI.open();});
    await expect(page.getByRole('button',{name:'전송 다시 시도',exact:true})).toBeVisible();const readsBeforeRetry=await page.evaluate(()=>hallUI.calls);
    await page.getByRole('button',{name:'전송 다시 시도',exact:true}).tap();await expect(page.locator('.hall-connection')).toHaveText('랭킹에 등록됐어요.');assert.equal(await page.evaluate(()=>hallUI.calls),readsBeforeRetry);assert.equal(await page.evaluate(()=>hallUI.retries),1);
    await closeHall();await context.setOffline(true);await page.evaluate(()=>hallUI.open());await expect(page.locator('.hall-connection')).toContainText('오프라인');await context.setOffline(false);
    await closeHall();await page.evaluate(()=>{hallUI.fail=true;hallUI.open();});await expect(page.locator('.hall-connection')).toHaveText('랭킹을 불러오지 못했습니다');
    await closeHall();await page.evaluate(()=>{hallUI.fail=false;hallUI.slow=true;hallUI.open();});await page.waitForFunction(()=>typeof hallUI.resolve==='function');
    await page.evaluate(()=>{hallUI.view.close();hallUI.resolve({entries:[],uid:'mine'});});await page.waitForTimeout(30);await expect(page.locator('.hall-dialog')).toHaveCount(0);
    await page.evaluate(()=>{hallUI.slow=false;hallUI.state='REGISTERED';hallUI.entries=[{uid:'mine',displayName:'여행자',clearedBattles:50,bestDamage:900,bestSentence:'I give you a book.'},{uid:'other',displayName:'아틀라스',clearedBattles:49,bestDamage:9000,bestSentence:'I go.'}];hallUI.open();});
    await expect(page.locator('.hall-entry')).toHaveCount(2);await capture('hall-phone');
    await closeHall();await page.evaluate(async()=>{const {openHallOfFame}=await import('/src/ui/hallOfFame.js');hallUI.closed=0;hallUI.view=openHallOfFame(hallUI.service,{profile:{playerId:'local'},onClose:()=>hallUI.closed++,repository:{mode:'LOCAL',persistence:'INDEXEDDB',listTop:async()=>[],getOwnBest:async()=>null}});});await expect(page.locator('.hall-entry')).toHaveCount(2);const cachedReads=await page.evaluate(()=>hallUI.calls);await page.getByRole('tab',{name:'내 기기 기록',exact:true}).click();await expect(page.locator('.finale-leaderboard')).toBeVisible();assert.equal(await page.evaluate(()=>hallUI.closed),0);await page.getByRole('tab',{name:'공용 랭킹',exact:true}).click();await expect(page.locator('.hall-entry')).toHaveCount(2);assert.equal(await page.evaluate(()=>hallUI.calls),cachedReads);await closeHall();assert.equal(await page.evaluate(()=>hallUI.closed),1);
    return {cachedTabReturn:true,finalCloseOnly:true,unconfiguredNoQuery:true,oneQueryPerOpen:true,retryDoesNotQueryBoard:true,publicSentenceAbsent:true,localSentenceRetained:true,textSafe:true,ownRow:true,outsideNoInventedRank:true,offlineErrorDistinct:true,lateCloseSafe:true};
  });
  await check('C-lobby-button-order-and-access',async()=>{
    const boxes=[];
    for(const [w,h,touch,visible]of [[1440,900,false,900],[1024,768,true,678],[844,390,true,310]]){
      await boot(w,h,touch);await visibleArea(page,visible);
      await page.evaluate(async()=>{const {renderLobby}=await import('/src/ui/lobby.js');window.lobbyUI={loaded:0,opened:0,started:0};renderLobby(document.querySelector('#app'),{onStart:()=>lobbyUI.started++,onLoad:()=>lobbyUI.loaded++,onHallOfFame:()=>lobbyUI.opened++});});
      const order=await page.locator('.setup-card').evaluate(n=>[...n.querySelectorAll('button')].map(b=>b.textContent));assert.ok(order.indexOf('명예의 전당')===order.indexOf('수동 저장 불러오기')+1);
      const hall=page.locator('#open-hall-of-fame');await hall.scrollIntoViewIfNeeded();await hall.click();assert.equal(await page.evaluate(()=>lobbyUI.opened),1);
      const load=page.getByRole('button',{name:'수동 저장 불러오기',exact:true});await load.scrollIntoViewIfNeeded();await load.click();assert.equal(await page.evaluate(()=>lobbyUI.loaded),1);
      const a=await load.boundingBox(),b=await hall.boundingBox();assert.ok(a.y+a.height<=b.y+1||a.x+a.width<=b.x+1);assert.equal(a.width,b.width);assert.equal(a.height,b.height);
      if(w===1440)await capture('lobby-pc');boxes.push({w,h,visible,load:a,hall:b});
    }
    return boxes;
  });
}finally{
  await context?.close();await browser.close();report.status=report.errors.length||report.checks.some(row=>row.status==='FAIL')?'FAIL':'PASS';
  await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(report.status);if(report.status==='FAIL')process.exitCode=1;
}
