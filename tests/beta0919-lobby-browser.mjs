// Isolated profiles and a local-only transport. Optional old checkout for
// measuring the same gestures before the change, never used to assert a fix.
import {chromium,expect} from '@playwright/test';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const baseline=process.env.SB_LOBBY_BASE;
const soundOnly=process.argv.includes('--sound');
const dir=process.env.SB_LOBBY_DIR||'.local-validation/beta0919/lobby';
await mkdir(dir,{recursive:true});
const server=await createServer({root:baseline||process.cwd(),base:'/',logLevel:'error',
  server:{watch:null,host:'127.0.0.1',port:0,hmr:false}});
await server.listen();
const url=server.resolvedUrls.local[0],errors=[];
const browser=await chromium.launch();
const shot=(p,name)=>p.screenshot({path:dir+'/'+name+'-'+(baseline?'before':'after')+'.jpg',quality:82});
const sizes=[[667,375],[390,844],[768,1024],[1024,768],[1440,900],[320,568],[844,390],[1366,768]];
async function ready(p){
  await p.locator('.setup-card').waitFor({timeout:120000});
  await p.locator('.scene-backdrop-full[data-ready=true]').waitFor();
  await p.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all(Array.from(document.images,img=>img.decode()));
  });
}
async function open(width,height){
  const touch=width<1200;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(12000);
  p.setDefaultNavigationTimeout(120000);
  await p.route('**/*',route=>{
    const request=new URL(route.request().url());
    if(request.origin!==new URL(url).origin)return route.abort();
    if(request.pathname==='/src/services/unifiedTransport.js'&&!baseline)
      return route.fulfill({contentType:'text/javascript',body:'export const createUnifiedTransport=()=>({configured:true,identity(){throw Error(\'Unexpected network submission\')}})'});
    if(request.pathname==='/src/services/firestoreHallTransport.js')
      return route.fulfill({contentType:'text/javascript',body:
        'export const createFirestoreHallTransport=()=>({configured:true,getUid(){throw Error("Unexpected network submission")}})'});
    return route.continue();
  });
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
      if(window.rejectCopy)throw Error('clipboard blocked');
      window.copied=text;
    }}});
  });
  await p.goto(url+'?debug=1#lobby',{waitUntil:'domcontentloaded'});
  await ready(p);
  return p;
}
const act=async locator=>(await locator.evaluate(()=>navigator.maxTouchPoints))>0?locator.tap():locator.click();
async function visible(locator){
  return locator.evaluate(el=>{
    const r=el.getBoundingClientRect();
    let top=0,bottom=innerHeight,left=0,right=innerWidth;
    for(let n=el.parentElement;n;n=n.parentElement){
      const box=n.getBoundingClientRect(),s=getComputedStyle(n);
      if(s.overflowY!=='visible'){top=Math.max(top,box.top);bottom=Math.min(bottom,box.bottom);}
      if(s.overflowX!=='visible'){left=Math.max(left,box.left);right=Math.min(right,box.right);}
    }
    return {visible:Math.max(0,Math.round(Math.min(bottom,r.bottom)-Math.max(top,r.top))),height:Math.round(r.height),
      fits:r.top>=top-1&&r.bottom<=bottom+1&&r.left>=left-1&&r.right<=right+1&&r.height>0&&el.scrollWidth<=el.clientWidth+1};
  });
}
async function consent(p,width){
  const l=s=>p.locator(s);
  if(!baseline){
    await expect(l('#share-best,#share-notice')).toHaveCount(0);
    await act(l('.lobby-settings'));
    const toggle=p.getByTestId('ranking-auto');
    await expect(toggle).toBeChecked();
    await act(toggle);await expect(toggle).not.toBeChecked();
    await expect(l('.auto-rank')).toContainText('기기에만 기록합니다.');
    await act(toggle);await expect(toggle).toBeChecked();
    await expect(l('.auto-rank')).toContainText('다음 새 원정부터 참여합니다.');
    await expect(l('.auto-rank strong')).toHaveText(/^내 공용 별칭 · .+-[0-9]{4}$/);
    assert.ok((await visible(toggle)).fits);
    await shot(p,'consent-'+width);
    await p.keyboard.press('Escape');
    assert.ok((await visible(l('#start-run'))).fits);
    return;
  }
  await expect(l('#share-best')).not.toBeChecked();
  await act(l('#share-best'));
  await expect(l('#share-best')).toBeChecked();
  await expect(l('#share-notice')).toHaveText('원정이 끝나면 닉네임, 시작 덱, 클리어 전투 수, 최고 위력이 공개될 수 있어요.');
  const status=await Promise.all(['#share-best','#share-notice','#start-run'].map(s=>visible(l(s))));
  console.log(width,'consent',status);
  await shot(p,'consent-'+width);
  if(!baseline)assert.ok(status.every(s=>s.fits));
}

async function firstSound(p,mode){
  const sound=p.locator('.sound-toggle'),dialog=p.locator('dialog.sound-dialog[open]');
  await sound.evaluate((button,mode)=>{
    window.glyph=button.firstElementChild;
    window.opens=0;
    const show=HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal=function(){
      if(this.querySelector('.sound-controls'))window.opens++;
      return show.call(this);
    };
    if(mode==='blocked')window.AudioContext=class{constructor(){throw Error('blocked');}};
  },mode);
  if(['Enter','Space'].includes(mode))await sound.press(mode);
  else if(mode==='margin')await sound.click({position:{x:4,y:15}});
  else await act(sound);
  await expect(dialog).toHaveCount(1);
  assert.deepEqual(await sound.evaluate(el=>[window.glyph===el.firstElementChild,window.opens]),[true,1]);
  if(mode==='blocked')await expect(dialog.locator('.sound-status')).toContainText('소리 확인');
  console.log(mode,'single first sound activation');
  return dialog;
}

async function controls(p,width,height){
  const l=s=>p.locator(s),named=name=>p.getByRole('button',{name,exact:true});
  const quick=await firstSound(p,width<1200?'touch':'mouse');
  await quick.getByLabel('효과음',{exact:true}).fill('23');
  await quick.getByLabel('배경음',{exact:true}).fill('47');
  await act(quick.getByLabel('음소거'));
  await act(named('소리 닫기'));
  await act(l('.lobby-settings'));
  const settings=l('.app-dialog[open]');
  await expect(settings.getByLabel('음소거')).toBeChecked();
  await expect(settings.getByLabel('효과음 음량')).toHaveValue('23');
  await expect(settings.getByLabel('배경음 음량')).toHaveValue('47');
  await settings.getByLabel('연출 속도').selectOption('2');
  await act(settings.getByLabel('효과 감소'));
  await expect(named('튜토리얼 다시 보기')).toBeVisible();
  await act(settings.locator('.link-settings summary'));
  await expect(settings).toContainText('원정 저장이 공유되지 않을 수 있습니다.');
  await settings.getByLabel('배경음 음량').fill('14');
  await act(settings.getByLabel('음소거'));
  await act(named('설정 닫기'));
  await act(l('.sound-toggle'));
  await expect(quick.getByLabel('배경음',{exact:true})).toHaveValue('14');
  await expect(quick.getByLabel('음소거')).not.toBeChecked();
  await act(named('소리 닫기'));
  const direct=width>1000,trigger=l(direct?'.quick-qr':'.lobby-menu');
  if(direct)await expect(l('.lobby-menu')).toBeHidden();
  await act(trigger);
  if(!direct){
    await expect(l('.classroom-body button').first()).toHaveText('QR 공유하기');
    await act(named('QR 공유하기'));
  }
  const qr=l('.classroom-dialog');
  await qr.locator('img').evaluate(img=>img.decode());
  if(width<1200){
    await p.setViewportSize({width:height,height:width});
    await expect(qr).toBeVisible();
    await p.setViewportSize({width,height});
  }
  await expect(qr.locator('input')).toHaveValue('https://yeomt.github.io/SyntaxAtlas/');
  await expect(qr.getByText('원본 열기')).toHaveAttribute('href',/SyntaxAtlas_QR.png$/);
  await expect(qr.getByText('QR 저장')).toHaveAttribute('download','SyntaxAtlas_QR.png');
  await expect(qr.locator('small')).toBeHidden();
  await act(qr.locator('summary'));
  await expect(qr.locator('small')).toBeVisible();
  await act(named('크게 보기'));
  await act(named('작게 보기'));
  await act(named('링크 복사'));
  assert.equal(await p.evaluate(()=>window.copied),'https://yeomt.github.io/SyntaxAtlas/');
  await p.evaluate(()=>window.rejectCopy=true);
  await act(named('링크 복사'));
  await expect(qr.getByRole('status')).toContainText('직접 복사');
  await p.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await act(l('#choose-starter'));
  await act(l('.starter-options button').nth(1));
  await expect(l('.starter-info h3')).toHaveText('잠긴 덱');
  await expect(l('.starter-confirm')).toBeDisabled();
  await expect(l('.starter-reason')).toContainText('해금 조건');
  await act(named('취소'));
  if(width===667||width===1440)await reveals(p);
  console.log(width,'settings, sharing, rotation, starter lock');
}

async function reveals(p){
  // Only the animation's fixture profile is granted these awards.
  await p.evaluate(async()=>{
    const {newProfile}=await import('/src/services/localStore.js');
    const {showStarterReveals}=await import('/src/ui/starterReveal.js');
    const {grantStarterDecks,acknowledgeStarterDecks}=await import('/src/game/starterUnlocks.js');
    window.revealFixture=ids=>{
      let profile=grantStarterDecks(newProfile('시험'),ids.map(id=>({id,retroactive:ids.length>1})));
      void showStarterReveals({profile,lobby:true,effectsOff:ids.length>1,
        acknowledge:async seen=>profile=acknowledgeStarterDecks(profile,seen)});
    };
  });
  const ids=['herald','editor','collector','storyteller'];
  const dialog=p.locator('.starter-reveal');
  for(const id of ids){
    await p.evaluate(id=>revealFixture([id]),id);
    await expect(dialog).toHaveAttribute('data-deck',id);
    await expect(dialog).toHaveAttribute('data-step','ready');
    await expect(dialog.locator('.starter-benefit')).not.toBeEmpty();
    await expect(dialog).toContainText('다음 원정부터');
    await act(dialog.locator('.starter-confirm'));
    await expect(dialog).toHaveCount(0);
  }
  await p.evaluate(ids=>revealFixture(ids),ids);
  await expect(dialog.locator('.starter-list button')).toHaveCount(4);
  await act(dialog.locator('.starter-confirm'));
  await expect(dialog).toHaveCount(0);
  await expect(p.locator('#choose-starter')).toHaveAttribute('data-deck','traveler');
}

async function profiles(p,width){
  const l=s=>p.locator(s),named=name=>p.getByRole('button',{name,exact:true});
  const pick=p.getByLabel('로컬 프로필 선택');
  const summary=l('#continue-run');
  const one='파도여행자나무별빛파란하늘첫째',two='파도여행자나무별빛파란하늘둘째';
  const reload=async()=>{await p.reload({waitUntil:'domcontentloaded'});await ready(p);};
  // Profile 1 is started through the real form. Profile 2 has a prepared
  // checkpoint and a manual slot for the ownership and edit tests.
  if(baseline)await act(l('#share-best'));
  await l('#player-name').fill(one);
  await expect(l('.traveler-name-preview')).toHaveText(one);
  await act(l('#start-run'));
  await l('#start-battle').waitFor();
  const [a,b]=await p.evaluate(async name=>{
    const {LocalStore,newProfile}=await import('/src/services/localStore.js');
    const {registry}=await import('/src/data/language/index.js');
    const {RunController}=await import('/src/game/runController.js');
    const db=await new LocalStore({registry}).init();
    const profile={...newProfile(name),guidedTutorialCompletedVersion:'0.2.1',difficulty2Unlocked:true,guideSeen:true};
    const {playerId}=profile;
    await db.saveProfile(profile);
    const c=new RunController({profile});
    for(const cmd of [{type:'NEW_RUN',playerId,config:{seed:'school-7'},profile},{type:'START_BATTLE'}]){
      const r=c.dispatch(cmd);if(!r.ok)throw Error(r.message);
    }
    await db.writeProgress(playerId,null,c.getState());
    await db.saveRun(playerId,1,c.getState());
    db.db.close();
    return [__SB_DEV__.getProfile().playerId,playerId];
  },two);
  await reload();
  await expect(pick).toHaveValue(a);
  await expect(summary).toContainText(one);
  await act(l('.lobby-settings'));
  await expect(p.getByLabel('연출 속도')).toHaveValue('2');
  await expect(p.getByLabel('효과 감소')).toBeChecked();
  await act(named('설정 닫기'));
  await expect(l('#choose-starter')).toBeHidden();
  await pick.selectOption(b);
  await expect(summary).toContainText(two);
  await reload();
  await expect(pick).toHaveValue(b);
  await expect(summary).toContainText(two);
  await expect(summary).toContainText('난이도 1');
  await shot(p,'resume-'+width);
  if(width===667){
    await p.evaluate(async a=>{
      const {LocalStore}=await import('/src/services/localStore.js');
      const read=LocalStore.prototype.recoverStarterDecks;
      LocalStore.prototype.recoverStarterDecks=async function(id){
        if(id===a)await new Promise(resolve=>window.releaseA=resolve);
        const profile=await read.call(this,id);
        if(id===a)window.returnedA=true;
        return profile;
      };
    },a);
    await pick.selectOption(a);
    await p.waitForFunction(()=>!!window.releaseA);
    await pick.selectOption(b);
    await p.waitForFunction(()=>!document.querySelector('#continue-run').inert);
    await p.evaluate(()=>window.releaseA());
    await p.waitForFunction(()=>window.returnedA);
    await expect(pick).toHaveValue(b);
    await expect(summary).toContainText(two);
    await p.evaluate(()=>localStorage.clear());
    await reload();
    await expect(pick).toHaveValue('');
    await expect(summary).toBeHidden();
    await act(l('#load-run'));
    await expect(p.getByLabel('저장한 여행자')).toHaveValue('');
    await expect(l('.save-slot')).toHaveCount(0);
    await act(named('저장 · 불러오기 닫기'));
    await pick.selectOption(b);
    await expect(summary).toContainText(two);
  }
  await act(l('#new-run-settings'));
  await l('#difficulty').selectOption('2');
  await act(l('.vocabulary-segments label').nth(2));
  await act(l('.seed-details summary'));
  await l('#run-seed').fill('keep-me');
  await act(l('#choose-starter'));
  await act(l('.starter-confirm'));
  await act(l('#start-run'));
  await expect(l('dialog[open]')).toContainText('저장 슬롯은 그대로');
  await act(named('취소'));
  await expect(l('#run-seed')).toHaveValue('keep-me');
  await expect(l('.departure-choice')).toHaveText('난이도 2 · 고급');
  await act(l('#load-run'));
  await expect(p.getByLabel('저장한 여행자')).toHaveValue(b);
  const first=l('.save-slot').first();
  await expect(first).toContainText(two);
  await expect(first.locator('.slot-details')).toContainText('골드');
  await expect(l('.app-dialog[open]')).toContainText('설치 앱과 브라우저');
  await shot(p,'slots-'+width);
  await act(named('슬롯 1 불러오기'));
  await l('#attack-submit').waitFor();
  assert.equal(await p.evaluate(()=>__SB_DEV__.getProfile().playerId),b);
  await act(l('.hand-cards .word-card:visible .card-body').first());
  await l('.combat-sentence .word-card').waitFor();
  const read=()=>p.evaluate(()=>__SB_DEV__.getState().combat.sentenceSlots);
  const edited=await read();
  const leave=async()=>{
    if(!await named('로비').isVisible())await act(l('.mobile-battle-menu'));
    await act(named('로비'));
    await expect(l('dialog[open]')).toContainText('마지막 자동 저장');
    await expect(named('로비로')).toBeVisible();
  };
  await leave();await act(named('계속하기'));
  assert.deepEqual(await read(),edited);
  await leave();await act(named('저장하기'));
  await act(named('슬롯 1 저장'));
  await expect(l('dialog[open]')).toContainText('슬롯 1의 기록을 덮어쓸까요?');
  await act(named('취소'));
  await act(named('저장 · 불러오기 닫기'));
  assert.deepEqual(await read(),edited);
  await leave();await act(named('저장하기'));
  await p.evaluate(async()=>{
    const {LocalStore}=await import('/src/services/localStore.js');
    const save=LocalStore.prototype.saveRun;
    LocalStore.prototype.saveRun=async function(){LocalStore.prototype.saveRun=save;throw Error('slot-failure');};
  });
  await act(named('슬롯 2 저장'));
  await expect(l('dialog[open]')).toContainText('slot-failure');
  await act(named('저장 · 불러오기 닫기'));
  assert.deepEqual(await read(),edited);
  await leave();await act(named('저장하기'));await act(named('슬롯 2 저장'));
  await expect(summary).toContainText(two);
  await expect(summary).toContainText('이어하기 · 자동 저장');
  await expect(summary).toContainText('조합대 0장');
  await act(l('#load-run'));
  await expect(l('.recent-progress')).toContainText('조합대 0장');
  await expect(l('.save-slot').filter({has:named('슬롯 2 불러오기')})).toContainText('조합대 1장');
  await act(named('슬롯 2 불러오기'));
  await l('.combat-sentence .word-card').waitFor();
  assert.deepEqual(await read(),edited);
  console.log(width,'two owners, reload, cancel, save failure, save and load');
}

try{
  console.log('Chromium',browser.version());
  for(const [index,[width,height]] of sizes.entries()){
    if(soundOnly)break;
    if(process.env.SB_LOBBY_WIDTHS&&!process.env.SB_LOBBY_WIDTHS.split(',').includes(String(width)))continue;
    const p=await open(width,height);
    try{
      if(!baseline&&index<5)await controls(p,width,height);
      await consent(p,width);
      if(!baseline&&index<5)await profiles(p,width);
    }catch(error){
      await shot(p,'error-'+width);
      console.error(width,errors,(await p.locator('body').innerText()).slice(-420));
      throw error;
    }
    finally{await p.close();}
  }
  if(!baseline&&(soundOnly||!process.env.SB_LOBBY_WIDTHS)){
    for(const mode of ['mouse','mouse','mouse','mouse','margin','Enter','Space','blocked']){
      const p=await open(1440,900);
      try{
        await p.reload({waitUntil:'domcontentloaded'});
        await ready(p);
        await firstSound(p,mode);
      }finally{await p.close();}
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
