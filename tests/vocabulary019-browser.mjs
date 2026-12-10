/** Registered-card assigned states, real editor/attack commands and production UI.
 * This is not a natural campaign or physical-device touch/listening test.
 */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5162/';
const out=process.env.SB_VOCAB019_OUT??'.local-validation/v019/browser';
const report={scope:'Assigned registered physical cards + actual editing/attacks; Chromium desktop/touch emulation',checks:[],viewports:[],attacks:[],errors:[],notRun:['Physical iOS/Android touch and audio listening','Natural 50-battle campaign']};
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const viewports=[[1440,900],[1024,768],[844,390],[390,690]];

async function setup(page){
 await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();
 await page.evaluate(mountCombatQA);
 await page.evaluate(async()=>{
  q.language=await import('/src/data/language/index.js');q.overlays=await import('/src/ui/overlays.js');
  q.grammar=await import('/src/engine/grammar/index.js');q.render=(await import('/src/ui/combat.js')).renderCombat;
  q.roundTrip=async function(slot){
   const {LocalStore}=await import('/src/services/localStore.js'),store=new LocalStore({registry:this.language.registryForVersion(this.c.getState())});await store.init();
   try {const saved=this.c.getState(),profile=this.c.getProfile();await store.saveProfile(profile);await store.saveRun(profile.playerId,slot,saved);
    const loaded=await store.loadRun(profile.playerId,slot);this.c=new this.c.constructor({profile,initialState:loaded});
    return {identical:JSON.stringify(saved)===JSON.stringify(this.c.getState()),policy:loaded.vocabularyPolicy,slots:loaded.combat?.sentenceSlots,language:loaded.stats?.lastAttack?.sentenceSnapshot?.languageVersion};
   }finally{store.db?.close();}
  };
  q.show=function(locked=false,state=this.c.getState()){
   this.view?.cleanup();this.view=this.render(this.root,state,{locked,command:cmd=>this.command(cmd),openOverlay:id=>id==='dictionary'?this.overlays.openDictionary(this.c.getState()):this.overlays.openDeck(this.c.getState(),id)});
  };
  q.assign=function(boardForms=[],handDefs=[]){
   const s=this.c.getState(),reg=this.language.registryForVersion(s),slots=[],hand=[];
   const add=(def,i)=>{const id=`v019.${s.activeCardIds.length}.${i}`;s.cardInstances[id]={instanceId:id,cardDefId:def,polishLevel:0,specialEffectId:null};s.activeCardIds.push(id);return id;};
   boardForms.forEach((formId,i)=>{
    const f=reg.formById[formId];if(!f)throw Error('Missing actual form '+formId);
    const c=reg.cards.find(c=>c.lexemeId===f.lexemeId||c.secondaryLexemeIds?.includes(f.lexemeId));if(!c)throw Error('Missing physical card '+formId);
    slots.push({cardInstanceId:add(c.id,i),selection:f.id});
   });
   handDefs.forEach((def,i)=>hand.push(add('card.'+def,100+i)));
   this.c._state=s;this.f.assignPiles(this.c,{hand,sentence:slots});this.show();return{slots,hand};
  };
  q.assignText=function(text){const s=this.c.getState(),snap=this.grammar.snapshotFromText(text,{registry:this.language.registryForVersion(s)});return this.assign(snap.orderedTokens.map(t=>t.selectionId));};
  q.layout=function(){
   const rect=n=>n?.getBoundingClientRect().toJSON(),wordRect=n=>{const r=document.createRange();r.selectNodeContents(n);return r.getBoundingClientRect().toJSON();};
   return {viewport:[innerWidth,innerHeight],documentWidth:document.documentElement.scrollWidth,board:rect(document.querySelector('.combat-sentence')),columns:document.querySelector('.combat-sentence').dataset.columns,
    cards:[...document.querySelectorAll('.combat-sentence .word-card,.hand-cards>.word-card:not([hidden])')].map(n=>({id:n.dataset.cardId,zone:n.dataset.zone,box:rect(n),body:rect(n.querySelector('.card-body')),word:wordRect(n.querySelector('.card-word')),text:n.querySelector('.card-word').textContent,font:getComputedStyle(n.querySelector('.card-word')).fontSize,form:rect(n.querySelector('.form-button')),info:rect(n.querySelector('.card-info')),selected:rect(n.querySelector('.card-select'))})),handGap:this.bounds()};
  };
 });
 await page.waitForTimeout(100);
}

try{
 for(const [width,height]of viewports){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,isMobile:width<1000});
  page.on('pageerror',e=>report.errors.push(e.message));await setup(page);
  assert.equal(await page.evaluate(()=>q.c.getState().vocabularyPolicy),'vocabulary.0.19.0');
  const ids=await page.evaluate(()=>{
   const pattern=['form.solution.plural','form.healthy.comparative','form.achieve.past','form.picture.verb.third','form.dream.verb.ing'];
   return q.assign(Array.from({length:24},(_,i)=>pattern[i%pattern.length]),['dream','clean','teach','picture','achieve']);
  });
  await page.waitForTimeout(100);
  await expect(page.locator('.combat-sentence .word-card')).toHaveCount(24);
  const layout=await page.evaluate(()=>q.layout());
  assert.ok(layout.documentWidth<=width+1,'No newly introduced horizontal page overflow');
  for(const card of layout.cards){
   assert.ok(card.box.width>0&&card.box.height>0,JSON.stringify(card));
   if(card.info?.width&&card.info?.height)assert.ok(card.word.bottom<=card.info.top+.5||card.word.top>=card.info.bottom-.5||card.word.right<=card.info.left+.5||card.word.left>=card.info.right-.5,`${width} word/detail do not overlap: ${JSON.stringify(card)}`);
   assert.ok(card.word.left>=card.body.left-.5&&card.word.right<=card.body.right+.5,`${width} word fits ${card.text}: ${JSON.stringify(card)}`);
  }
  // A real scroll surface keeps the final physical copy reachable at the 24-card limit.
  await page.locator('.combat-sentence').evaluate(n=>{n.scrollTop=n.scrollHeight;});await page.waitForTimeout(30);
  const last=await page.locator('.combat-sentence .word-card').last().boundingBox(),board=await page.locator('.combat-sentence').boundingBox();
  assert.ok(last.y>=board.y-.5&&last.y+last.height<=board.y+board.height+.5,'Last word reachable inside sentence viewport');
  await page.locator('.combat-sentence').evaluate(n=>{n.scrollTop=0;});await page.waitForTimeout(30);
  await page.screenshot({path:`${out}/${width}x${height}.png`});
  report.viewports.push({width,height,layout});report.checks.push(`${width}x${height}: 24 real copies, long-word bounds, final-row access`);

  // Small board for actual hand → board → form → hand commands. Every click is unforced.
  await page.evaluate(()=>q.reset());
  const editable=await page.evaluate(()=>q.assign([],['dream','clean','teach','picture','achieve']));
  const dreamId=editable.hand[0],card=()=>page.locator(`.combat-sentence [data-card-id="${dreamId}"]`);
  await page.locator(`.hand-cards [data-card-id="${dreamId}"] .card-body`).click();
  await card().locator('.form-button').click();
  await expect(page.locator('[data-form-id="form.dream.verb.past"]')).toContainText('과거');
  await expect(page.locator('[data-form-id="form.dream.verb.pp"]')).toContainText('p.p.');
  await page.locator('[data-form-id="form.dream.verb.past"]').click();
  await expect(card().locator('.card-word')).toHaveText('dreamed');
  assert.equal(await page.evaluate(id=>q.c.getState().combat.sentenceSlots.find(s=>s.cardInstanceId===id).selection.formId,dreamId),'form.dream.verb.past');
  await card().locator('.form-button').click();await page.locator('[data-form-id="form.dream.verb.pp"]').click();
  assert.equal(await page.evaluate(id=>q.c.getState().combat.sentenceSlots.find(s=>s.cardInstanceId===id).selection.formId,dreamId),'form.dream.verb.pp');
  if(width===1440){const saved=await page.evaluate(()=>q.roundTrip(1));assert.equal(saved.identical,true);assert.equal(saved.policy,'vocabulary.0.19.0');assert.equal(saved.slots[0].selection.formId,'form.dream.verb.pp');report.checks.push('Real IndexedDB edited-form save/load preserves physical copy, explicit p.p. and RNG');}
  await card().locator('.card-body').click();assert.ok(await page.evaluate(id=>q.c.getState().combat.handIds.includes(id),dreamId));
  report.checks.push(`${width}x${height}: actual add, distinct past/p.p. choices, return same physical copy`);

  if(width===1440){
   const expected=await page.evaluate(()=>{
    const s=q.c.getState(),reg=q.language.registryForVersion(s),old=q.language.registryForVersion('0.14.0');
    const added=reg.cards.filter(c=>!old.cardById[c.id]);s.vocabulary.encounteredLexemeIds=[...new Set([...s.vocabulary.encounteredLexemeIds,...added.map(c=>c.lexemeId),'lex.picture.noun'])];q.c._state=s;
    q.overlays.openDictionary(s);return added.map(c=>({lemma:reg.lexemeById[c.lexemeId].lemma,gloss:reg.lexemeById[c.lexemeId].glossKo}));
   });
   for(const word of expected){const row=page.locator('dialog[open] .dictionary-entry').filter({has:page.locator('.word-heading',{hasText:new RegExp('^'+word.lemma+'$')})});await expect(row.locator('.dictionary-gloss')).toHaveText(word.gloss);}
   for(const [term,meaning]of [['꿈꾸다','dream'],['청소하다','clean'],['상상하다','picture']]){await page.getByRole('searchbox',{name:'원정 사전 검색'}).fill(term);await expect(page.locator('dialog[open] .word-heading')).toHaveText(meaning);}
   await page.locator('dialog[open] .dialog-header button').click();await expect(page.locator('dialog[open]')).toHaveCount(0);report.checks.push('47 registered new words + 3 secondary Korean-meaning dictionary searches');
  }

  // Use a new registered verb in a real attack; no synthetic score/HP or forced kill.
  await page.evaluate(()=>{q.reset();q.assignText('She teaches us music.');q.beforeAttack=q.c.getState();});
  await page.locator('#attack-submit').click();await page.waitForFunction(()=>q.resolution&&!q.presenting,{},{timeout:45000});
  const attack=await page.evaluate(()=>({status:q.resolution.status,frame:q.resolution.analysis.mainFrameId,language:q.resolution.sentenceSnapshot.languageVersion,power:q.resolution.finalPower,loss:q.resolution.actualHpLoss,attackId:q.resolution.attackId,events:q.events,turnBefore:q.beforeAttack.combat.turnsRemaining,turnAfter:q.c.getState().combat.turnsRemaining,submitted:q.resolution.sentenceSnapshot.orderedTokens.map(t=>t.cardInstanceId),discard:q.c.getState().combat.discardIds,records:q.c.getState().recentAttacks??q.c.getState().attackHistory}));
  assert.equal(attack.status,'VALID');assert.equal(attack.frame,'frame.svoo');assert.equal(attack.language,'0.19.0');assert.ok(attack.power>0&&attack.loss>0);assert.equal(attack.turnAfter,attack.turnBefore-1);
  assert.equal(new Set(attack.events.map(e=>e.id)).size,attack.events.length,'Score events rendered once');
  assert.ok(attack.submitted.every(id=>attack.discard.includes(id)),'Each submitted physical copy consumed once');
  if(width===1440){const saved=await page.evaluate(()=>q.roundTrip(2));assert.equal(saved.identical,true);assert.equal(saved.language,'0.19.0');report.checks.push('Real IndexedDB post-attack save/load preserves receipt, score, cards and RNG');}
  report.attacks.push({width,height,...attack});report.checks.push(`${width}x${height}: actual teach SVOO attack, positive damage, one turn and physical-card consumption`);
  await page.close();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(JSON.stringify({status:'PASS',checks:report.checks.length,viewports:report.viewports.length,attacks:report.attacks.length}));
}catch(error){report.status='FAIL';report.failure=error.stack;const page=browser.contexts().at(-1)?.pages().at(-1);if(page)await page.screenshot({path:out+'/failure.png'}).catch(()=>{});throw error;}
finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
