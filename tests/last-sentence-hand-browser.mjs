/** v0.20 real UI input + assigned controller state; not natural campaign/device QA. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5194/';
const out=process.env.SB_V020_HAND_OUT??'.local-validation/v020/hand-browser.json';
const report={scope:'Chromium mouse and emulated touch; assigned physical cards + real RunController',checks:[],notRun:['Physical iOS/Android touch','Natural 50-battle completion']};
const browser=await chromium.launch();
try{
 for(const [width,height,mobile] of [[1366,768,false],[1024,768,true],[360,740,true],[390,844,true],[844,390,true]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage();page.setDefaultTimeout(10000);
  await page.goto(base);await page.locator('#start-run').waitFor();
  await expect(page.locator('#vocabulary-mode input[type=radio]')).toHaveCount(4);
  await page.getByRole('radio',{name:'중급',exact:true}).check();
  await page.getByRole('radio',{name:'중급',exact:true}).focus();await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio',{name:'고급',exact:true})).toBeChecked();
  assert.equal(await page.locator('.seed-details').evaluate(n=>n.open),false);
  await page.evaluate(async()=>{
   const {renderLobby}=await import('/src/ui/lobby.js');
   window.lobbyQA={profile:{playerId:'lobby.qa',displayName:'이름 보존',settings:{vocabularyMode:'FREE'}},config:null};
   const mount=active=>renderLobby(document.querySelector('#app'),{profiles:[lobbyQA.profile],activeProfile:active,onStart:c=>{lobbyQA.config=c;},onCreateProfile:()=>mount(null)});
   mount(lobbyQA.profile);
  });
  await expect(page.locator('#player-name')).toHaveCount(0);
  await expect(page.getByLabel('로컬 프로필 선택').locator('option:checked')).toHaveText('이름 보존');
  await expect(page.getByRole('radio',{name:'자유',exact:true})).toBeChecked();
  await page.locator('#start-run').click();
  assert.deepEqual(await page.evaluate(()=>({name:lobbyQA.config.displayName,mode:lobbyQA.config.vocabularyMode})),{name:'이름 보존',mode:'FREE'});
  await page.getByRole('button',{name:'새 프로필',exact:true}).click();await expect(page.locator('#player-name')).toBeEditable();
  await page.evaluate(mountCombatQA);
  await page.evaluate(async()=>{
   const {renderCombat}=await import('/src/ui/combat.js');
   q.selection=new Set();q.commands=[];
   q.show=function(locked=false){this.view=renderCombat(this.root,this.c.getState(),{previous:this.view,selected:this.selection,locked,command:async c=>{this.commands.push(c);const r=this.c.dispatch(c);if(r.ok){if(c.type==='EXCHANGE')this.selection.clear();this.show();}return r;},openOverlay:id=>{this.overlay=id;}});};
   // Give enough real existing physical cards for pagination, without creating a word.
   const s=q.c.getState();s.combat.handIds=s.activeCardIds.slice(0,14);s.combat.drawIds=s.activeCardIds.slice(14);s.combat.rulesSnapshot.handLimit=14;q.c._state=s;q.show();
  });
  const handheld=await page.evaluate(()=>document.documentElement.dataset.handheld==='true');
  const firstCheck=page.locator('.hand-cards>.word-card:not([hidden]) .card-select').first();
  const layoutBefore=await page.locator('.hand-page-row').boundingBox();
  const groupBefore=await page.locator('.exchange-actions').boundingBox(),dock=await page.locator('.hand-section').boundingBox();
  assert.ok(Math.abs(groupBefore.x+groupBefore.width/2-dock.x-dock.width/2)<1,'empty discard group centered over hand');
  if(!handheld)await expect(page.locator('#discard-selected')).toBeDisabled();
  await firstCheck.click();await expect(page.locator('#discard-selected')).toHaveText('1장 버리기');
  const groupSelected=await page.locator('.exchange-actions').boundingBox(),rowSelected=await page.locator('.hand-page-row').boundingBox();
  assert.ok(Math.abs(groupSelected.x-groupBefore.x)<1&&Math.abs(groupSelected.width-groupBefore.width)<1,'selected discard group keeps reserved center');
  assert.ok(Math.abs(rowSelected.y-layoutBefore.y)<1,'showing cancel does not move hand row');
  const before=await page.evaluate(()=>({exchange:q.c.getState().combat.exchangesRemaining,turns:q.c.getState().combat.turnsRemaining}));
  await page.locator('#discard-selected').click();
  assert.equal(await page.evaluate(()=>q.commands.filter(c=>c.type==='EXCHANGE').length),1,'first checked card needs exactly one confirm click');
  assert.equal(await page.evaluate(()=>q.c.getState().combat.exchangesRemaining),before.exchange-1);
  assert.equal(await page.evaluate(()=>q.c.getState().combat.turnsRemaining),before.turns);
  await page.locator('.hand-cards>.word-card:not([hidden]) .card-select').first().click();
  const stateBeforeCancel=await page.evaluate(()=>JSON.stringify(q.c.getState()));
  await page.locator('.portrait-discard-cancel').click();
  assert.equal(await page.evaluate(()=>JSON.stringify(q.c.getState())),stateBeforeCancel);
  await expect(page.locator('.hand-cards>.selected')).toHaveCount(0);
  const layoutAfter=await page.locator('.hand-page-row').boundingBox();assert.ok(Math.abs(layoutBefore.y-layoutAfter.y)<1,'selection/cancel does not move cards');
  await page.locator('.hand-cards>.word-card:not([hidden]) .card-select').first().click();
  const doubleBefore=await page.evaluate(()=>({count:q.commands.filter(c=>c.type==='EXCHANGE').length,remaining:q.c.getState().combat.exchangesRemaining,turns:q.c.getState().combat.turnsRemaining}));
  await page.locator('#discard-selected').dblclick({delay:35});
  const doubleAfter=await page.evaluate(()=>({count:q.commands.filter(c=>c.type==='EXCHANGE').length,remaining:q.c.getState().combat.exchangesRemaining,turns:q.c.getState().combat.turnsRemaining}));
  assert.deepEqual(doubleAfter,{count:doubleBefore.count+1,remaining:doubleBefore.remaining-1,turns:doubleBefore.turns},'rapid double click exchanges exactly once without consuming a turn');
  await page.keyboard.press('Escape');
  const next=page.getByRole('button',{name:'다음 손패 페이지'});
  await page.locator('.hand-cards>.word-card:not([hidden]) .card-select').first().click();
  if(await next.isEnabled()){
   const firstId=await page.locator('.hand-cards>.selected').getAttribute('data-card-id');await next.click();
   assert.equal(await page.evaluate(id=>q.selection.has(id),firstId),true,'paging retains selected physical ID');
  }
  await page.keyboard.press('Escape');await expect(page.locator('.hand-cards>.selected')).toHaveCount(0);
  if(handheld){
   await page.locator('#discard-selected').click();
   const body=page.locator('.hand-cards>.word-card:not([hidden]) .card-body').first(),box=await body.boundingBox();
   const unchanged=await page.evaluate(()=>JSON.stringify(q.c.getState()));
   await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2,box.y-60,{steps:5});await page.mouse.up();
   assert.equal(await page.locator('.drag-ghost').count(),0,'selection mode creates no drag ghost');
   assert.equal(await page.evaluate(()=>JSON.stringify(q.c.getState())),unchanged,'selection mode drag does not commit an ADD');
   await page.keyboard.press('Escape');await page.locator('#discard-selected').click();
   await body.click();assert.equal(await page.locator('.hand-cards>.selected').count(),1,'mobile body tap selects only');
   await page.keyboard.press('Escape');
   await page.evaluate(()=>{const id=q.f.grantOperation(q.c,'supply');const s=q.c.getState();s.combat.drawIds=s.combat.drawIds.filter(x=>x!==id);const moved=s.combat.handIds.pop();s.combat.drawIds.push(moved);s.combat.handIds.unshift(id);q.c._state=s;q.show();});
   const previousPage=page.getByRole('button',{name:'이전 손패 페이지'});
   while(await previousPage.isEnabled())await previousPage.click();
   await page.locator('#discard-selected').click();const operation=page.locator('.hand-cards .operation-card');
   await expect(operation.locator('.operation-use')).toBeVisible();
   const beforeOperation=await page.evaluate(()=>JSON.stringify(q.c.getState()));await operation.locator('.operation-use').click();
   await expect(operation).toHaveClass(/selected/);assert.equal(await page.evaluate(()=>JSON.stringify(q.c.getState())),beforeOperation,'operation use is selection only in discard mode');
   await operation.locator('.card-body').press('Enter');await expect(operation).not.toHaveClass(/selected/);
   await operation.locator('.card-body').press('Space');await expect(operation).toHaveClass(/selected/);
   await expect(page.locator('dialog[open]')).toHaveCount(0);assert.equal(await page.evaluate(()=>JSON.stringify(q.c.getState())),beforeOperation,'operation keyboard selects without detail/use');
   await page.keyboard.press('Escape');
  }
  await page.evaluate(()=>{const s=q.c.getState();s.combat.exchangesRemaining=0;q.c._state=s;q.show();});
  await expect(page.locator('#discard-selected')).toBeDisabled();assert.equal(await firstCheck.isDisabled(),true);
  await page.evaluate(()=>q.show(true));await expect(page.locator('#discard-selected')).toBeDisabled();
  report.checks.push({width,height,status:'PASS',handheld,handRowY:layoutAfter.y});await context.close();
 }
 report.status='PASS';console.log('PASS v0.20 lobby modes/profile and discard selection/confirm/cancel/page/operation/exhaustion on five viewports');
}catch(error){report.status='FAIL';report.error=error.stack;throw error;}
finally{await fs.mkdir(out.replace(/[\\/][^\\/]+$/,''),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2));await browser.close();}
