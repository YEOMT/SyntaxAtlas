// Playwright against local Vite. No production network. Receipts from real controller, HP 1 fixture.
import {chromium,expect} from '@playwright/test';
import {base,boot,scene,settle} from './helpers/battle024.js';
import {attack} from './helpers/attack098.js';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
assert.equal(new URL(base).hostname,'127.0.0.1');
const before=process.argv.includes('--before');
const dir=(process.env.SB_REVIEW_DIR||'.local-validation/beta0923')+'/' +(before?'before':'after');
mkdirSync(dir,{recursive:true});
const rows=[attack(1,37,'You improved questions that created habits',{inspectEdit:c=>c._state.combat.enemyState.hp=1}),
 attack(1,7,'I run'),attack(2,37,'You improved questions that I created')];
const b=await chromium.launch(),errors=[];
try{
 for(const [width,height] of [[1280,720],[390,844],[844,390],[768,1024]]){
  const touch=width<1024;
  const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  const shot=name=>p.screenshot({path:dir+'/'+width+'-'+name+'.jpg',quality:83});
  const tap=x=>touch?x.tap():x.click();
  await boot(p);
  await scene(p,{stage:8,round:4});
  await p.evaluate(m=>{
   const s=q.c._state;
   s.combat.enemyState.bossMechanic=m;
   s.combat.enemyState.hp=1;q.show();
  },rows[0].bossStateAfter);
  await settle(p);
  const bars=p.locator('.boss-status-compact');
  await expect(bars).toBeVisible();
  const bar=await bars.evaluate(n=>[n.innerText,n.clientHeight,n.scrollHeight,n.clientWidth,n.scrollWidth]);
  console.log(width,bar);
  if(!before){
   expect(bar[0]).toContain('✓');expect(bar[0]).toContain('목적격');
   assert.ok(bar[2]<=bar[1]+1&&bar[4]<=bar[3]+1);
  }
  const waitArt=async()=>{
   await p.waitForFunction(()=>document.querySelector('.monster-image[data-ready=true]')&&q.art()?.height>1);
   await p.evaluate(()=>Promise.all(document.querySelector('.enemy-avatar').getAnimations({subtree:true})
    .filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
  };
  await waitArt();
  await shot('seal');
  if(!before){
   await p.evaluate(m=>{q.c._state.combat.enemyState.bossMechanic=m;q.show();},rows[2].bossStateAfter);
   await waitArt();
   await expect(bars).toContainText('한 문장에 주격 + 목적격 필요');
   assert.ok(await bars.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1));
   await shot('both');
  }
  await p.evaluate(async history=>{
   const {openRecords}=await import('/src/ui/overlays.js');
   const s=q.c.getState();s.stats.history=history;
   openRecords(q.c.getProfile(),s,{initialTab:'recent'});
  },rows);
  const first=p.locator('.attack-receipt').first();
  await tap(first.locator(':scope > summary'));
  await tap(first.locator('.review-details > summary'));
  await settle(p);
  if(!before){
    await expect(first).toContainText('created의 주어');
    await expect(first).toContainText('목적격 관계대명사');
    await expect(p.locator('.attack-receipt').nth(1)).toContainText('보호 장막');
  }
  await first.evaluate(n=>n.scrollIntoView({block:'start'}));
  await shot('record');
  await tap(first.locator(':scope > summary'));
  const second=p.locator('.attack-receipt').nth(1);
  await tap(second.locator(':scope > summary'));
  await shot('veil');
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await b.close();}
