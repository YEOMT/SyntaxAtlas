/** 0.9.12 reward UI. Assigned victories, normal offer generation and real commands. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {installRecorder,record} from './helpers/record912.mjs';

const base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
const baseline=process.argv.includes('--baseline'),movie=process.argv.includes('--movie');
const out=(process.env.SB_REVIEW_DIR||'.local-validation/beta0912/rewards')+'/'+(baseline?'before':'after');
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
const errors=[],rows=[];
async function start({width,height}){
  const mobile=width<1200;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(18000);
  if(movie)await installRecorder(page);
  page.on('pageerror',e=>errors.push(e.stack));
  await page.route(url=>/^https?:$/.test(url.protocol)&&url.origin!==new URL(base).origin,r=>r.abort());
  await page.goto(base,{timeout:80000});await page.locator('#start-run').waitFor();
  await page.evaluate(async old=>{
    const {RunController}=await import('/src/game/runController.js');
    const {newProfile}=await import('/src/services/localStore.js');
    const {renderReward,renderBetween}=await import('/src/ui/progression.js');
    const {modal}=await import('/src/ui/dom.js');
    const music=await import('/src/services/musicContext.js');
    const {audio}=await import('/src/services/audio.js');
    const motion=old?{}:await import('/src/ui/rewardMotion.js');
    document.addEventListener('pointerdown',()=>audio.unlock(),{once:true});
    const root=document.querySelector('#app');
    const q=window.q={audio,settings:{speed:1},trace:[]};
    for(const key of ['pointerdown','pointerup','pointercancel','click','keydown','keyup'])document.addEventListener(key,e=>{
      q.trace.push([key,e.target.className,e.pointerId,e.isPrimary,Math.round(performance.now()-q.start),!!document.querySelector('[data-opening]')]);
    },true);
    if(audio.cue){
      const cue=audio.cue.bind(audio);
      audio.cue=(id,o={})=>{
        if(id==='pack_fan'||id==='rune_offer_1')q.openStart=performance.now();
        const played=cue(id,o);
        q.sfx?.push([id,Math.round(o.delayMs||0),!!played]);
        return played;
      };
    }
    q.clear=()=>{
      q.cleanup?.();q.cleanup=null;
      motion.stopRewardMotion?.();
      document.querySelectorAll('dialog[open]').forEach(d=>d.close());
    };
    q.plan=({n=1,seed=0,worn=[],pool,speed=1,effectsOff=false}={})=>{
      q.clear();q.commands=[];q.sfx=[];q.settings={speed,effectsOff};
      const c=q.c=new RunController({profile:{...newProfile('보상 확인'),guidedTutorialCompletedVersion:'0.2.1'}});
      const check=cmd=>{const r=c.dispatch(cmd);if(!r.ok)throw Error(String(r.message));};
      check({type:'NEW_RUN',config:{seed:'packet'+seed}});check({type:'START_BATTLE'});
      const s=c.getState();
      s.progress={stageId:n>3?'stage.02':'stage.01',battleNumber:n,roundIndex:n-(n>3?4:1),contentBoundary:null};
      s.combat=null;
      s.runes.instances=Object.fromEntries(worn.map(([key,level],index)=>{
        const instanceId='qa.'+index;
        return [instanceId,{instanceId,runeId:'rune.'+key,level}];
      }));
      s.runes.orderedInstanceIds=Object.keys(s.runes.instances);
      if(pool)s.contentManifest.runeIds=pool;
      c._beginBattle(s);s.combat.enemyState.hp=0;c._settleVictory(s);
      c._state=s;
      audio.setBgmAsset(music.resolveMusicContext('#game',s),music.musicManifest);
      motion.prepareReward?.(audio);
      return s.reward.choices;
    };
    q.show=(fresh=true)=>{
      const aux=restore=>{const view=modal('보조 창',[],{onClose:restore});};
      const command=cmd=>{
        const before=q.c.getState(),capture=motion.captureReward?.(cmd,before);
        const r=q.c.dispatch(cmd);q.commands.push({...cmd,ok:r.ok,message:r.message});
        if(r.ok){
          const after=q.c.getState();
          q.clear();
          if(after.status==='BETWEEN_BATTLES')q.cleanup=renderBetween(root,after,{viewer:q.c.profile});
          motion.showRewardResult?.(capture,cmd,before,after,r,q);
          q.receipt=document.querySelector('.reward-receipt')?.textContent;
        }
        return r;
      };
      q.begin=performance.now();delete q.done;delete q.layout;delete q.openStart;q.original=q.c.getState();q.trace=[];
      q.cleanup=renderReward(root,q.c.getState(),{command,audio,fresh,settings:q.settings,onDictionary:aux,onSaves:aux});
      const grid=document.querySelector('dialog[open] .mixed-rewards');
      q.start=q.openStart??performance.now();q.layout=q.start-q.begin;
      if(grid.hasAttribute('data-opening')){
        const observe=new MutationObserver(()=>{
          if(!grid.hasAttribute('data-opening')){q.done=performance.now()-q.start;observe.disconnect();}
        });
        observe.observe(grid,{attributes:true,attributeFilter:['data-opening']});
      }
    };
    await document.fonts.ready;
  },baseline);
  await page.mouse.click(6,6);
  await page.waitForFunction(()=>window.q?.audio.context?.state==='running');
  return page;
}
const buttons='dialog[open] .mixed-rewards > [data-choice-id] > button';
const show=(p,opts)=>p.evaluate(opts=>{const a=q.plan(opts);q.show();return a;},opts);
const play=p=>p.evaluate(()=>q.commands);
const snapshot=(p,label)=>p.screenshot({path:out+'/'+label+'.png'});
const state=p=>p.evaluate(()=>q.c.getState());
const point=async (p,i=0)=>{const r=await p.locator(buttons).nth(i).boundingBox();return [r.x+r.width/2,r.y+r.height/2];};
async function measure(p){
  return p.evaluate(()=>{
    const dialog=document.querySelector('dialog[open]');
    const body=dialog.querySelector('.dialog-body');
    const tiles=[...dialog.querySelectorAll('.reward-choice')];
    return {
      id:tiles.map(tile=>tile.dataset.choiceId),
      digest:q.c.getState().reward.choices.map(c=>c.cardDefId||c.runeId||c.serviceKind),
      elapsed:q.done,render:q.layout,sfx:q.sfx,overflow:[body.scrollWidth-body.clientWidth,body.scrollHeight-body.clientHeight],
      buttons:tiles.map(t=>{
        const b=t.querySelector('button'),r=b.getBoundingClientRect();
        const hit=[[r.x+r.width/2,r.y+r.height/2],[r.x+7,r.y+7],[r.right-7,r.bottom-7]].every(([x,y])=>b.contains(document.elementFromPoint(x,y)));
        return {shape:[r.x,r.y,r.width,r.height],hit};
      })
    };
  });
}
const boss=[['svoo',1],['discards',1],['handSize',3]];
async function matrix(p,w,h){
  for(const n of [1,2,3]){
    const a=await show(p,{n,worn:n===3?boss:[]});
    const first=await measure(p);
    await p.waitForTimeout(595);
    const last=await measure(p);
    console.log(w,h,n,last.overflow,last.buttons.map(b=>[b.hit,Math.round(b.shape[3])]),Math.round(last.elapsed||0));
    rows.push({w,h,n,...last});
    if(w===844||w===360||w===1366)await snapshot(p,w+'-b'+n);
    assert.deepEqual(last.id,a.map(c=>c.choiceId));
    if(!baseline){
      assert.deepEqual(first.buttons.map(b=>b.shape),last.buttons.map(b=>b.shape));
      assert.ok(last.buttons.every(b=>b.shape[3]>=40&&b.hit));
      assert.equal(last.overflow[0],0);
      assert.equal(last.id.length,3);
    }
  }
}

async function clip(p){
  let stop;
  for(const [id,opt] of [['ordinary',{n:1}],['grades',{n:4,seed:119}],['mixed',{n:4,seed:3}],['first-rune',{n:2}],['boss',{n:3,worn:boss}]]){
    await p.evaluate(opt=>q.plan(opt),opt);
    await p.waitForTimeout(stop?240:2850);
    if(!baseline)console.log('audio',await p.evaluate(async()=>{
      await Promise.all(q.audio.samples.pending.values());
      return [q.audio.context.state,q.audio.muted,q.audio.volume,q.audio.samples.buffers.size];
    }));
    stop??=await record(p,out+'/rewards.webm',{width:844,quality:78});
    await p.evaluate(()=>q.show());
    await p.waitForTimeout(850);
    const m=await measure(p);rows.push({clip:id,...m});console.log(id,m.digest,m.sfx);
    await snapshot(p,'clip-'+id);
    if(id==='grades'){
      await p.locator(buttons).first().click();
      await snapshot(p,'receipt');
      await p.waitForTimeout(540);
      console.log(await play(p));
      if(!baseline)assert.match(await p.evaluate(()=>q.receipt),/make 획득.*29장/);
    }
    rows.at(-1).sfx=await p.evaluate(()=>q.sfx);
  }
  await stop();
}
async function interactions(){
  const p=await start({width:390,height:844});
  const pick=i=>p.locator(buttons).nth(i);
  const openAt=(i,opts)=>p.evaluate(({i,opts})=>{
    q.plan(opts);q.show();
    const b=document.querySelectorAll('dialog[open] .mixed-rewards > [data-choice-id] > button')[i];
    const r=b.getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  },{i,opts});
  const tap=async i=>p.touchscreen.tap(...await point(p,i));
  const noSelection=async()=>{const cmds=await play(p);if(cmds.some(c=>c.ok))console.log(cmds,await p.evaluate(()=>[q.trace.slice(-9),q.done,q.layout]));assert.equal(cmds.filter(c=>c.ok).length,0);};
  const once=async()=>assert.equal((await play(p)).filter(c=>c.ok).length,1);
  const cdp=await p.context().newCDPSession(p);
  const send=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[pt]:[]});
  const effects=async()=>assert.equal(await p.locator('.reward-ink,.reward-transfer,.reward-receipt').count(),0);
  // Hold through reveal completion. Consume precisely that synthetic click, no more.
  const grades={n:4,seed:119};
  const first=await openAt(0,grades);
  await send('touchStart',first);await p.waitForTimeout(560);await send('touchEnd');
  const {original,trace}=await p.evaluate(()=>({original:q.original,trace:q.trace}));
  assert.deepEqual(trace.filter(e=>e[0].startsWith('pointer')).map(e=>e.at(-1)),[true,false]);
  rows.push({check:'held',trace});
  const a=original.reward.choices;
  assert.deepEqual(a.map(c=>c.rarity),['RARE','COMMON','UNCOMMON']);
  await noSelection();assert.deepEqual(await state(p),original);
  await p.touchscreen.tap(first.x,first.y);
  await p.touchscreen.tap(first.x,first.y);
  await once();
  const gained=await state(p);
  assert.equal(gained.activeCardIds.length,original.activeCardIds.length+1);
  assert.equal(gained.cardInstances[gained.activeCardIds.at(-1)].cardDefId,a[0].cardDefId);
  assert.match(await p.locator('.reward-receipt').textContent(),/make 획득.*29장/);
  console.log('held tap, immediate independent double tap and single addition');
  // Fast tap, then choose immediately. An aborted gesture cannot choose a result.
  const fast=await openAt(2);await p.touchscreen.tap(fast.x,fast.y);await noSelection();await effects();
  await tap(2);await once();
  const from=await openAt(1);
  await send('touchStart',from);await send('touchMove',{x:from.x,y:from.y-36});await send('touchCancel');
  await noSelection();
  await p.waitForTimeout(530);await noSelection();
  const cancelled=await p.evaluate(()=>({trace:q.trace,elapsed:q.done}));
  rows.push({check:'cancelled',...cancelled});
  assert.ok(cancelled.trace.find(e=>e[0]==='pointercancel'));
  assert.ok(cancelled.elapsed>=480,'natural completion after pointer cancellation');
  for(const [key,name] of [['Enter','keydown'],['Space','space']]){
    await p.evaluate(()=>{q.plan();q.show();document.querySelector("dialog[open] .mixed-rewards button").focus();});
    await p.keyboard.down(key);await p.keyboard.down(key);await p.keyboard.up(key);
    assert.ok(await p.evaluate(()=>q.trace.find(e=>e[0]==='keydown').at(-1)));
    await noSelection();await effects();
    await p.keyboard.press(key);await once();
    console.log(name,'repeat');
  }
  for(const label of ['사전','저장하기','닫기 ×']){
    await show(p);
    const reward=await state(p);
    await p.locator('dialog[open] button').filter({hasText:label}).first().tap();
    if(label==='닫기 ×')await p.getByText('보상 다시 열기',{exact:true}).tap();
    else await p.locator('dialog[open] .dialog-header button').tap();
    await pick(0).waitFor();await noSelection();await effects();
    assert.deepEqual(await state(p),reward);
  }
  console.log('scroll, cancellation, save, dictionary, close and reopen');
  const byKind=await show(p,{n:4,seed:0});
  for(const name of ['REMOVE','POLISH']){
    const idx=byKind.findIndex(c=>c.serviceKind===name);
    const prev=await state(p);
    await p.waitForTimeout(540);await tap(idx);
    await p.locator('dialog[open] [data-target-id]').first().waitFor();
    await p.keyboard.press('Escape');
    await pick(idx).waitFor();await effects();await noSelection();
    assert.deepEqual(await state(p),prev);
  }
  const op=await show(p,{n:4,seed:5});
  const opIndex=op.findIndex(c=>c.cardDefId?.includes('operation.'));
  await p.waitForTimeout(540);await tap(opIndex);await once();
  assert.match(await p.locator('.reward-receipt').textContent(),/획득.*29장/);
  console.log('cancel services; receive operation card');
  const hand=await show(p,{n:3,worn:boss});
  assert.deepEqual(hand.map(c=>c.role),['NEW_RUNE','NEW_RUNE','OWNED_UPGRADE']);
  assert.match(await p.locator('dialog[open] .mixed-rewards').textContent(),/교체 필요/);
  const old=await state(p);
  await p.waitForTimeout(530);await tap(0);
  await p.getByText('교체 취소',{exact:true}).tap();
  await pick(0).waitFor();await effects();await noSelection();
  assert.ok(await pick(0).evaluate(n=>document.activeElement===n));
  assert.deepEqual(await state(p),old);
  for(const worn of [[['discards',1]],[['svoo',3],['handSize',3],['discards',3]]]){
    const choices=await show(p,{n:3,worn});
    assert.deepEqual((await measure(p)).id,choices.map(c=>c.choiceId));
    assert.ok(choices.every(c=>c.ownedLevel<3));
  }
  for(const pool of [['rune.svoc'],[]]){
    const choices=await show(p,{n:3,pool});
    assert.deepEqual(choices.map(c=>c.runeId),pool);
    assert.deepEqual((await measure(p)).id,choices.map(c=>c.choiceId));
    assert.ok((await state(p)).reward.trace.some(t=>t.kind==='BOSS_POOL_EXHAUSTED'));
  }
  console.log('replacement cancellation refocus, common and max runes, constrained pool');
  await show(p);
  const initial=await state(p);
  await p.setViewportSize({width:844,height:390});await effects();
  await p.evaluate(()=>q.clear());await p.evaluate(()=>q.show(false));
  assert.deepEqual(await state(p),initial);await effects();
  await show(p);
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await effects();await noSelection();
  await show(p);
  const gold=await state(p);
  await p.locator('#skip-reward').tap();await once();
  assert.equal((await state(p)).economy.gold,gold.economy.gold+gold.reward.skipGold);
  assert.deepEqual((await state(p)).activeCardIds,gold.activeCardIds);
  assert.equal(await p.locator('.reward-transfer').count(),0);
  assert.equal(await p.locator('.reward-receipt').textContent(),'+'+gold.reward.skipGold+' 골드');
  for(const speed of [1,1.5,2]){
    await show(p,{n:4,seed:119,speed});
    await p.locator('.mixed-rewards:not([data-opening])').waitFor();
    const {digest,sfx,elapsed}=await measure(p);
    assert.deepEqual(digest,['card.make','card.easy','card.be']);
    assert.deepEqual(sfx.filter(([id])=>/^deal/.test(id)).map(([,ms])=>ms),[0,78,156].map(t=>Math.round(t/speed)));
    rows.push({check:'speed',speed,elapsed,digest,sfx});
  }
  await show(p,{effectsOff:true});
  await effects();await tap(1);await once();
  await p.emulateMedia({reducedMotion:'reduce'});
  await show(p);await effects();await tap(1);await once();
  assert.equal(await p.locator('.reward-transfer').count(),0);
  console.log('rotation, reopen, visibility cleanup, gold, reduced motion');
  await p.close();
}

async function overlap(){
  const p=await start({width:390,height:844});
  await p.evaluate(async()=>{
    const {renderReward}=await import('/src/ui/progression.js');
    const {showStarterReveals}=await import('/src/ui/starterReveal.js');
    const {grantStarterDecks,acknowledgeStarterDecks}=await import('/src/game/starterUnlocks.js');
    q.plan({n:2});
    const root=document.querySelector('#app');
    let profile=grantStarterDecks(q.c.getProfile(),[{id:'editor'}]);
    q.maxDialogs=0;
    q.monitor=new MutationObserver(()=>{
      q.maxDialogs=Math.max(q.maxDialogs,document.querySelectorAll('dialog[open]').length);
    });
    q.monitor.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
    const reveals=showStarterReveals({profile,audio:q.audio,acknowledge:async ids=>{
      q.confirmed=ids;
      return profile=acknowledgeStarterDecks(profile,ids);
    }});
    q.cleanup=renderReward(root,q.c.getState(),{reveals,audio:q.audio,fresh:true,settings:q.settings,
      saveHint:'수업을 멈출 땐 여기에 저장하세요.',command:cmd=>{q.commands.push(cmd);return q.c.dispatch(cmd);}});
  });
  const unlock=p.locator('.starter-reveal[data-step=ready] .starter-confirm');
  await unlock.waitFor();
  assert.equal(await p.locator('.reward-pack').count(),0);
  await unlock.tap();
  await p.getByText('첫 룬을 선택하세요',{exact:true}).waitFor();
  await p.locator('.reward-pack .recovery-tip').waitFor();
  await p.waitForFunction(()=>!document.querySelector('.mixed-rewards[data-opening]'));
  assert.equal(await p.evaluate(()=>q.commands.length),0);
  await p.locator(buttons).first().tap();
  const result=await p.evaluate(()=>{
    q.monitor.disconnect();
    return [q.maxDialogs,q.confirmed,q.commands.length,q.c.getState().runes.orderedInstanceIds.length];
  });
  console.log('simultaneous unlock, save hint and first rune',result);
  assert.deepEqual(result,[1,['editor'],1,1]);
  await p.close();
}

try{
  if(process.argv.includes('--overlap'))await overlap();
  else if(process.argv.includes('--controls'))await interactions();
  else if(movie){
    const p=await start({width:844,height:390});
    await clip(p);
    await p.close();
  }else{
    let p;
    for(const [w,h] of [[844,390],[740,360],[360,800],[390,844],[768,1024],[1024,768],[1366,768],[1920,1080]]){
      if(w===1366){await p.close();p=null;}
      if(!p)p=await start({width:w,height:h});
      else{await p.setViewportSize({width:w,height:h});await p.waitForTimeout(230);}
      await matrix(p,w,h);
    }
    await p.close();
  }
  assert.deepEqual(errors,[]);
}catch(error){console.error(error);throw error;}finally{
  console.log({errors});
  await writeFile(out+'/'+(movie?'sfx':process.argv.includes('--controls')?'inputs':process.argv.includes('--overlap')?'overlap':'layout')+'.json',JSON.stringify({rows,errors},null,2));
  await browser.close();
}
