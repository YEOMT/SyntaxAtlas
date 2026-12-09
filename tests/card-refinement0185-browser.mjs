/** Approved art in the real renderer, assigned physical copies, actual input commands. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5161/',baseline=process.env.SB_CARD185_BASELINE,out=process.env.SB_CARD185_OUT??'.local-validation/v0185/focused';
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),report={scope:'Assigned physical cards / renderer gallery / browser emulation, not natural campaign or physical devices',checks:[],measurements:[],errors:[],notRun:['Physical iOS/Android touch and listening']};
const cases=[[1920,1080],[1440,900],[1280,720],[1366,1024],[1024,768],[1024,600],[932,430],[844,390],[844,310],[667,375],[390,690],[360,600],[320,480]];
const overlap=(a,b)=>a&&b?Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)):0;
async function mount(page){await page.evaluate(mountCombatQA);await page.evaluate(async()=>{
 const {renderCombat}=await import('/src/ui/combat.js'),o=await import('/src/ui/overlays.js');
 q.show=function(){this.view?.cleanup();this.view=renderCombat(this.root,this.c.getState(),{command:c=>this.command(c),openOverlay:id=>id==='dictionary'?o.openDictionary(this.c.getState()):o.openDeck(this.c.getState(),id==='deck'?'all':id)});};
 q.command=function(cmd){this.last=q.f.checked(this.c,cmd);this.show();return this.last;};
 q.f.assignSentence(q.c,'I have a book.');const s=q.c.getState(),ids=[];
 for(const [i,def]of ['make','book','happy','fast','in','and','have','operation.supply','operation.search','remember'].entries()){const id='card185.'+i;s.cardInstances[id]={instanceId:id,cardDefId:'card.'+def,polishLevel:def.startsWith('operation')?1:3,specialEffectId:null};s.activeCardIds.push(id);ids.push(id);}
 for(const slot of s.combat.sentenceSlots)s.cardInstances[slot.cardInstanceId].polishLevel=3;q.c._state=s;q.f.assignPiles(q.c,{hand:ids,sentence:s.combat.sentenceSlots});q.show();
 });await page.waitForTimeout(80);}
async function measure(page){return page.evaluate(()=>{
 const rect=n=>n?.getBoundingClientRect().toJSON(),textRect=n=>{if(!n)return null;const r=document.createRange();r.selectNodeContents(n);return r.getBoundingClientRect().toJSON();};
 return [...document.querySelectorAll('.hand-cards>.word-card:not([hidden]),.combat-sentence .word-card')].map(n=>({id:n.dataset.cardId,zone:n.dataset.zone,kind:n.dataset.cardKind??'WORD',box:rect(n),word:textRect(n.querySelector('.card-word')),font:n.querySelector('.card-word')&&getComputedStyle(n.querySelector('.card-word')).fontSize,rarity:textRect(n.querySelector('.card-rarity-label')),badge:textRect(n.querySelector('.polish-badge')),check:rect(n.querySelector('.card-select')),form:rect(n.querySelector('.form-button')),info:rect(n.querySelector('.card-info')),ornament:rect(n.querySelector('.card-engraving')),body:rect(n.querySelector('.card-body')),use:rect(n.querySelector('.operation-use')),limit:textRect(n.querySelector('.operation-limit')),name:textRect(n.querySelector('.operation-name')),finishPointer:n.querySelector('.card-rarity-finish')&&getComputedStyle(n.querySelector('.card-rarity-finish')).pointerEvents}));
 });}
try{
 for(const [width,height] of cases){
  const contextOptions={viewport:{width,height},hasTouch:width===1366||width<=1024,isMobile:width<1000};
  const page=await browser.newPage(contextOptions);page.on('pageerror',e=>report.errors.push(e.message));await page.goto(base);await page.locator('#start-run').waitFor();await mount(page);const rows=await measure(page);
  for(const row of rows){const tag=JSON.stringify({width,height,...row});assert.equal(row.finishPointer,'none');if(row.zone==='sentence'){assert.equal(row.rarity,null);if(row.form){assert.equal(overlap(row.ornament,row.form),0,tag);assert.equal(overlap(row.badge,row.form),0,tag);}}
   else{assert.ok(row.rarity?.width>0,tag);for(const other of [row.check,row.badge,row.word,row.use,row.limit,row.name])assert.equal(overlap(row.rarity,other),0,tag);assert.equal(overlap(row.badge,row.check),0,tag);assert.ok(row.rarity.left>=row.box.left&&row.rarity.right<=row.box.right,tag);}
  }
  if(baseline){const old=await browser.newPage(contextOptions);await old.goto(baseline);await old.locator('#start-run').waitFor();await mount(old);const prev=await measure(old);assert.equal(rows.length,prev.length);for(let i=0;i<rows.length;i++){for(const k of ['box','check','form'])assert.deepEqual(rows[i][k],prev[i][k],`${width}x${height} unchanged ${k}`);if(rows[i].kind==='WORD'){assert.equal(rows[i].font,prev[i].font);assert.deepEqual(rows[i].word,prev[i].word,'word keeps its location');}}
   if([1440,1024,844,390].includes(width)&&[900,600,390,690].includes(height))await old.screenshot({path:`${out}/before-${width}x${height}.png`});await old.close();
  }
  if([1440,1024,844,390,320].includes(width)&&[900,600,390,690,480].includes(height))await page.screenshot({path:`${out}/after-${width}x${height}.png`});
  const card=page.locator('.hand-cards [data-card-id="card185.0"]');await card.locator('.card-select').click();await expect(card.locator('.card-select')).toHaveAttribute('aria-pressed','true');await card.locator('.card-select').click();await card.locator('.card-body').click();await expect(page.locator('.combat-sentence [data-card-id="card185.0"]')).toBeVisible();
  await page.locator('.combat-sentence [data-card-id="card185.0"] .form-button').click();await page.locator('[data-form-id="form.make.past"]').click();await expect(page.locator('.combat-sentence [data-card-id="card185.0"] .card-word')).toHaveText('made');await page.locator('.combat-sentence [data-card-id="card185.0"] .card-body').click();
  assert.ok(await page.evaluate(()=>q.c.getState().combat.handIds.includes('card185.0')));
  if(!await page.locator('.hand-cards [data-card-id="card185.0"]').isVisible())await page.getByRole('button',{name:'다음 손패 페이지',exact:true}).click();
  await expect(page.locator('.hand-cards [data-card-id="card185.0"]')).toBeVisible();
  if(width===1440){
   const before=await page.evaluate(()=>q.c.getState());await page.getByRole('button',{name:'내 덱',exact:true}).click();await expect(page.locator('dialog[open]')).toContainText('나의 덱');await expect(page.locator('dialog[open] .deck-entry')).toHaveCount(before.activeCardIds.length);assert.equal(await page.locator('dialog[open] .card-rarity-label').count(),before.activeCardIds.length);await page.screenshot({path:out+'/owned-deck.png'});await page.keyboard.press('Escape');assert.deepEqual(await page.evaluate(()=>q.c.getState()),before);
   await page.getByRole('button',{name:'사전',exact:true}).click();await expect(page.locator('dialog[open] .dictionary-toolbar')).toBeVisible();await expect(page.locator('dialog[open] .card-rarity-label')).toHaveCount(0);await page.keyboard.press('Escape');
   // A real supply command uses the existing effects; inspect without re-executing.
   await page.evaluate(()=>{const s=q.c.getState();q.f.assignPiles(q.c,{hand:['card185.7'],sentence:s.combat.sentenceSlots});q.show();});const beforeOp=await page.evaluate(()=>q.c.getState());await page.locator('.operation-use').click();const actual=await page.evaluate(()=>({state:q.c.getState(),result:q.last}));assert.equal(actual.result.ok,true);assert.equal(actual.state.combat.turnsRemaining,beforeOp.combat.turnsRemaining);assert.equal(actual.state.combat.exchangesRemaining,beforeOp.combat.exchangesRemaining);assert.ok(actual.state.combat.discardIds.includes('card185.7'));assert.equal(actual.state.combat.handIds.length,2);
  }
  report.measurements.push({width,height,rows});report.checks.push(`${width}x${height}: geometry, rarity, independent card/select/form clicks`);await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(JSON.stringify({status:'PASS',checks:report.checks.length}));
}catch(error){report.status='FAIL';report.failure=error.stack;const page=browser.contexts().at(-1)?.pages().at(-1);if(page)await page.screenshot({path:out+'/failure.png'});throw error;}finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
