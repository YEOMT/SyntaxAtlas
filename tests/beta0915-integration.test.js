import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GRADING_0911,GRADING_0915,GRADING_POLICY,hasGrammar0915,canFollowGrading} from '../src/data/betaPolicy.js';
import {versionLabel} from '../src/appVersion.js';
import {makeToken,gradingRegistry,grading0911,submissionRegistry} from '../src/data/language/index.js';
import {snapshotFromText} from '../src/engine/grammar/index.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {verdict} from '../src/engine/verdict.js';
import {previewEntry,harborEntryBinding} from '../src/game/entryPreview.js';
import {attack} from './helpers/attack098.js';
import {send,resume,start} from './helpers/starter096.js';

test('0.9.15 · release order and a 0.9.14 snapshot with an implicit noun/verb alias',()=>{
 const state=start('traveler').getState();
 assert.equal(GRADING_0911,'grading.0911.v1');
 assert.equal(GRADING_0915,'grading.0915.v1');
 assert.equal(GRADING_POLICY,'grading.0917.v1');
 assert.ok(hasGrammar0915(GRADING_0915)&&hasGrammar0915(GRADING_POLICY));
 assert.ok(canFollowGrading(GRADING_0911,GRADING_0915)&&canFollowGrading(GRADING_0915,GRADING_POLICY));
 assert.ok(!canFollowGrading(GRADING_POLICY,GRADING_0915));
 assert.equal(versionLabel('0.90.14'),'0.9.14 베타');
 assert.equal(submissionRegistry(state,GRADING_0911),grading0911);
 assert.ok(!hasGrammar0915(GRADING_0911)&&canFollowGrading(GRADING_0911,GRADING_POLICY));
 assert.ok(!canFollowGrading(GRADING_POLICY,GRADING_0911));
 for(const base of ['plan','answer','clean','dream','picture']){
  const formId='form.'+base+(base==='plan'?'':'.verb')+'.pp';
  const token=(lang,explicit)=>makeToken('qa','card.'+base,formId,0,lang,explicit);
  assert.equal(token(grading0911,true).fixedTense,undefined);
  assert.equal(token(gradingRegistry,false).fixedTense,undefined);
  assert.equal(token(gradingRegistry,true).fixedTense,true);
  // Assign a hand at a real first-turn checkpoint. No invented history
  // or high-stage unlocks are needed to test the persisted form choice.
  const c=start('traveler');
  send(c,'START_BATTLE');
  const s=c.getState(),obj={plan:'game',answer:'question',clean:'room',dream:'dream',picture:'friend'}[base];
  const sentence='We had '+token(gradingRegistry,true).surface+' a '+obj+'.';
  const {orderedTokens}=snapshotFromText(sentence,{registry:gradingRegistry});
  const ids=s.combat.handIds.slice(0,5);
  for(const [i,id] of ids.entries())s.cardInstances[id].cardDefId=orderedTokens[i].cardDefId;
  c._state=s;
  for(const [i,cardId] of ids.entries()){
   send(c,'ADD_CARD',{cardId});
   if(i===1||i===2)send(c,'SET_FORM',{cardId,formId:i===1?'form.have.past':formId});
  }
  const cardId=ids[2];
  send(c,'RETURN_CARD',{cardId});resume(c);
  assert.deepEqual(c.getHandSelection(cardId),{formId,fixedTense:true});
  send(c,'ADD_CARD',{cardId,index:2});
  resume(c);
  const r=send(c,'SUBMIT').resolution;
  const row=learningRecord(r),session=createPractice(row);
  assert.equal(r.credit.grade,'FULL',base);
  assert.equal(verdict(row).tokens[2].fixedTense,true,base);
  assert.equal(verdict(row,session.check()).tokens[2].selectionId,formId);
 }
});

test('0.9.15 · only the active, substantiated main reading counts at the harbor',()=>{
 for(const d of [1,2])for(const [sentence,frame,alt] of [
  ['She found me a good teacher.','SVOO','SVOC'],
  ['He makes children the teachers.','SVOC',null],
  ['He makes the book a gift.','SVOC',null],
  ['I make you a friend.','SVOC',null],
  ['She makes him a friend.','SVOC',null],
  ['They allowed her a chance.','SVOO',null]
 ]){
  const r=attack(d,7,sentence,{runes:['svoo','svoc']});
  const record=learningRecord(r);
  const {interpretation:i}=r.analysis;
  assert.equal(i.selected,frame,sentence);assert.equal(i.alternative,alt);
  assert.equal(i.context,'HARBOR');
  assert.deepEqual(record.interpretation,i);
  const p=createPractice(record);
  const id=p.state.slots[1].cardInstanceId;
  p.remove(id);p.restore(id,1);
  assert.deepEqual(p.check().analysis.interpretation,i);
  const publicView=verdict(record);
  assert.deepEqual(publicView.interpretation,verdict(record,p.result).interpretation);
  assert.equal(publicView.interpretation.selected,frame);
  assert.equal(publicView.interpretation.context,'HARBOR');
  assert.ok(!JSON.stringify(verdict({...record,interpretation:{...i,reasonKo:'PRIVATE'}})).includes('PRIVATE'));
  assert.deepEqual(r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),['rune.'+frame.toLowerCase()]);
  assert.equal(r.bossStateAfter.active,frame!=='SVOO');
  assert.equal(record.regionCount,frame==='SVOO'?1:0);
  if(frame==='SVOC'){
   assert.match(i.reasonKo,/5형식/);
   assert.equal(i.exampleKo,'He makes children a book.');
   assert.equal(r.finalPower,Math.floor(r.preBossScore/(d===1?2:4)));
  }
 }
});

test('0.9.15 · stage 2 entry needs a usable preposition, not just an SVOO interpretation',()=>{
 const stream=readFileSync(new URL('fixtures/first-boss-pilot15.json',import.meta.url),'utf8');
 const c=start('traveler',{seed:'pilot15',vocabularyMode:'FREE'});
 for(const cmd of JSON.parse(stream.replaceAll('__RUN__',c.getState().runId)))send(c,cmd.type,cmd);
 send(c,'SKIP_REWARD',{offerId:c.getState().reward.offerId,choiceId:'SKIP'});
 const shop=c.getState();
 for(const v of ['allow','take'])assert.equal(harborEntryBinding(gradingRegistry,gradingRegistry.cardById['card.'+v]),undefined);
 for(const [inventory,expected] of [
  ['take',['give','to']],['allow',['give','to']],['take allow give',['to']],
  ['take allow give to',[]],['take allow to',['give']],['allow make for',[]]
 ]){
  const s=structuredClone(shop),owned=inventory.split(' ');
  s.activeCardIds=s.activeCardIds.filter(id=>!['card.take','card.to','card.for'].includes(s.cardInstances[id].cardDefId));
  for(const w of owned){
   const instanceId='qa.'+w;
   s.cardInstances[instanceId]={instanceId,cardDefId:'card.'+w,polishLevel:0,specialEffectId:null};
   s.activeCardIds.push(instanceId);
  }
  c._state=s;
  const before=c.getState(),preview=previewEntry(s);
  assert.deepEqual(c.getState(),before);
  assert.deepEqual(preview.cardDefIds,expected.map(w=>'card.'+w),inventory);
  send(c,'LEAVE_SHOP',{shopId:s.shop.shopId});send(c,'ENTER_STAGE');
  const after=c.getState(),ids=after.entryGrants['stage.02'].cardInstanceIds;
  assert.deepEqual(ids.map(id=>after.cardInstances[id].cardDefId),preview.cardDefIds);
  resume(c);
 }
});

test('0.9.15 · agreement affects the subject use only, not an independent gerund object',()=>{
 for(const [sentence,grade,count] of [
  ['Helping the students are important.','MINOR',0],
  ['Helping the students is important.','FULL',1],
  ['She enjoy reading stories.','MINOR',1],
  ['Running are important and I like reading books.','MINOR',1],
 ]){
  const r=attack(1,37,sentence,{runes:['gerund']});
  assert.equal(r.credit.grade,grade,sentence);
  const hits=r.analysis.grammarHits.filter(h=>h.tag==='CLAUSE.GERUND');
  assert.ok(hits.length>0);
  assert.equal(hits.filter(h=>h.bonusEligible!==false&&h.validity==='VALID').length,count,sentence);
  assert.equal(r.scoreTimeline.filter(e=>e.sourceId==='rune.gerund').length,count,sentence);
 }
});
