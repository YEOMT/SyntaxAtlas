/** Display-only legacy paint comparison and actual controller-backed input. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5161/',legacy=process.env.SB_HOTFIX_LEGACY_URL,out=process.env.SB_HOTFIX_OUT??'.local-validation/v0184-hotfix/focused';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),report={scope:'Assigned states and UI taps, not natural campaign or physical-device testing',checks:[],errors:[],notRun:['Physical iOS/Android touch/audio/install']};
async function paint(url,label){
 const page=await browser.newPage({viewport:{width:680,height:700}});await page.goto(url);await page.locator('#start-run').waitFor();
 const result=await page.evaluate(async()=>{
  const {wordCard}=await import('/src/ui/cards.js'),{cardModel}=await import('/src/ui/models.js'),{WORD_POLISH_POLICY}=await import('/src/data/wordPolishPolicy.js');
  const root=document.querySelector('#app');root.replaceChildren();document.body.removeAttribute('data-stage-theme');
  root.style='display:grid;grid-template-columns:repeat(3,130px);gap:18px 32px;padding:24px;justify-content:center';
  for(let level=0;level<=3;level++)for(const rarity of ['COMMON','UNCOMMON','RARE']){const m=cardModel({instanceId:rarity+level,cardDefId:'card.make',polishLevel:level},null,'0.14.0',WORD_POLISH_POLICY);m.rarity=rarity;const card=wordCard(m,{zone:'hand',onSelect(){}});card.style='--card-w:130px;height:140px;display:flex;flex-direction:column';card.querySelector('.card-body').style='min-height:0;flex:1';root.append(card);}
  const props=['backgroundColor','borderTopColor','borderLeftColor','borderBottomColor','borderRadius','boxShadow','fontFamily','color'];
  return [...root.children].map(n=>{const style=e=>Object.fromEntries(props.map(k=>[k,getComputedStyle(e)[k]])),before=getComputedStyle(n,'::before');return{paint:style(n),body:style(n.querySelector('.card-body')),word:style(n.querySelector('.card-word')),before:{content:before.content,border:before.borderInlineColor,background:before.backgroundImage},badge:n.querySelector('.polish-badge')?.textContent??'◇',stars:n.querySelectorAll('.polish-star').length,decorations:n.querySelectorAll('.card-frame-polish').length,text:n.innerText};});
 });await page.screenshot({path:out+'/'+label+'.png'});await page.close();return result;
}
const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
try{
 const current=await paint(base,'cards-restored');
 for(const r of current){assert.equal(r.stars,0);assert.equal(r.decorations,0);assert.match(r.text,/일반|고급|희귀/);}
 if(legacy){const previous=await paint(legacy,'cards-v0183');for(let i=0;i<12;i++){assert.equal(current[i].badge,previous[i].badge);assert.equal(current[i].word.fontFamily,previous[i].word.fontFamily);assert.equal(current[i].word.color,previous[i].word.color);}report.checks.push({name:'12 legacy word font/color/badge combinations preserved; v0.18.5 frame intentionally replaced',status:'PASS'});}else report.notRun.push('Live v0.18.3 paint comparison: supply SB_HOTFIX_LEGACY_URL');
 for(const [width,height] of [[1440,900],[1024,600],[844,390],[844,310],[390,690],[320,480]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:width<1000});page.on('pageerror',e=>report.errors.push(e.message));await page.goto(base);await page.locator('#start-run').waitFor();await page.evaluate(mountCombatQA);
  await page.evaluate(()=>{q.reset();const s=q.c.getState();s.progress.stageId='stage.02';s.progress.roundIndex=3;q.c._beginBattle(s);q.c._state=s;q.show();});
  const before=await page.evaluate(()=>JSON.stringify(q.c.getState()));
  const guide=await page.locator('.battle-target-guide').evaluate(n=>{const r=n=>n.getBoundingClientRect().toJSON(),summary=n.querySelector('.region-bonus-line'),buttons=[...n.querySelectorAll('.battle-guide-actions>button')],styles=[summary.firstChild,summary.lastChild,...buttons].map(x=>{const s=getComputedStyle(x);return[s.fontFamily,s.fontSize,s.lineHeight];});return{box:r(n),summary:r(summary),buttons:buttons.map(r),styles,children:n.children.length,rate:n.querySelector('.region-bonus-rate').textContent};});
  assert.equal(guide.children,2);assert.equal(guide.buttons.length,2);assert.equal(overlap(...guide.buttons),0);assert.equal(guide.buttons[0].height,guide.buttons[1].height);assert.ok(guide.buttons.every(b=>b.top>=guide.summary.bottom-.5&&b.bottom<=guide.box.bottom+.5));for(const style of guide.styles)assert.deepEqual(style,guide.styles[0]);assert.equal(guide.rate,'×1.25');
  for(const name of ['목표 문법','보스 공략']){await page.getByRole('button',{name,exact:true}).tap();await expect(page.locator('dialog[open]')).toHaveCount(1);await page.locator('dialog[open] .dialog-header button').tap();}
  assert.equal(await page.evaluate(()=>JSON.stringify(q.c.getState())),before);
  await page.evaluate(()=>{q.reset();q.f.assignSentence(q.c,'I run fast.');const s=q.c.getState(),id=s.combat.sentenceSlots.at(-1).cardInstanceId;s.cardInstances[id].polishLevel=3;q.c._state=s;q.f.checked(q.c,{type:'RETURN_CARD',cardId:id});q.show();});
  const fast=page.locator('.hand-cards [data-lexeme-id="lex.fast.adverb"]'),id=await fast.getAttribute('data-card-id');
  const controls=await fast.evaluate(n=>{const r=s=>n.querySelector(s).getBoundingClientRect().toJSON();return{card:n.getBoundingClientRect().toJSON(),body:r('.card-body'),info:r('.card-info'),check:r('.card-select'),badge:r('.polish-badge')};});
  assert.equal(overlap(controls.info,controls.check),0);assert.equal(overlap(controls.badge,controls.check),0,JSON.stringify({width,height,controls}));assert.ok(controls.badge.left>=controls.card.left-.5&&controls.badge.right<=controls.card.right+.5);
  await fast.locator('.card-info').tap();await expect(page.locator('dialog[open]')).toContainText('연마 +3');await page.locator('dialog[open] .dialog-header button').tap();
  await fast.locator('.card-select').tap();await expect(fast.locator('.card-select')).toHaveAttribute('aria-pressed','true');await fast.locator('.card-select').tap();
  await fast.locator('.card-body').tap();assert.ok(await page.evaluate(id=>q.c.getState().combat.sentenceSlots.some(s=>s.cardInstanceId===id),id));assert.equal(await page.locator('dialog[open]').count(),0);
  report.checks.push({name:`${width}x${height}: two-row guide and separate +3 detail/check/body taps`,status:'PASS',guide,controls});await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(JSON.stringify({status:report.status,checks:report.checks.length}));
}catch(error){report.status='FAIL';report.failure=error.stack;const page=browser.contexts().at(-1)?.pages().at(-1);if(page)await page.screenshot({path:out+'/failure.png'});throw error;}finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
