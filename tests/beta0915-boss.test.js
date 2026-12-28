import test from 'node:test';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {GUIDED_VERSION} from '../src/game/guidedTutorial.js';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {snapshotFromText} from '../src/engine/grammar/index.js';
import {checked,assignPiles} from './helpers/waterways-state.js';
import {attack} from './helpers/attack098.js';
import {validateTimeGolem} from '../src/engine/timeGolem.js';
import {validateRelativeSealReceipt} from '../src/engine/dualRelativeSeal.js';
import {validateLibraryTurnEnds} from '../src/engine/libraryTurnEnd.js';
import {validateBossPolicy} from '../src/game/bossPolicyState.js';
import {resolveFrostCrystalLock} from '../src/engine/frostCrystalLock.js';

// Assigned current-policy battles. No HP, turn, boss task or attack result
// overrides. The original encounter decides the actual dust, ice and seals.
function battle(difficulty,n) {
 const c=new RunController({profile:{...newProfile('915 QA'),storyClearCount:1,
  guidedTutorialCompletedVersion:GUIDED_VERSION,firstRuneIntroSeen:true,
  difficulty2Unlocked:true,finalClearIds:['qa.final']}});
 checked(c,{type:'NEW_RUN',config:{seed:'boss-0915',difficulty,qaFixture:true}});
 const s=c.getState();
 assert.equal(s.config.difficulty,difficulty);
 s.progress={stageId:'stage.'+String(Math.floor((n+3)/5)).padStart(2,'0'),
  roundIndex:n===3?2:4,battleNumber:n,contentBoundary:null};
 s.eligibility.runOwnUnlocks=['svoo','relative','time.past','time.futureWill','clauseLink','participial.active','participial.passive','corridor'].map(k=>'pack.'+k);
 c._beginBattle(s);
 c._state=s;
 return c;
}
function fire(c,text,{ice=false,selection={},rune=false}={}){
 const s=c.getState(),b=s.combat;
 const {orderedTokens:tokens,punctuation}=snapshotFromText(text,{registry});
 const used=new Set();
 const slots=tokens.map(({cardDefId,selectionId},i)=>{
  assert.ok(cardDefId,text);
  let id=ice&&b.temporaryCardIds.find(t=>!used.has(t)&&!b.shatteredTemporaryIds.includes(t)&&s.cardInstances[t].cardDefId===cardDefId);
  if(!id){
   id='qa915.'+s.activeCardIds.length;
   s.activeCardIds.push(id);
   s.cardInstances[id]={instanceId:id,cardDefId,polishLevel:0,specialEffectId:null};
  }
  used.add(id);
  return {cardInstanceId:id,selection:selection[i]?{formId:selection[i],fixedTense:true}:selectionId};
 });
 if(rune){
  s.runes.orderedInstanceIds=['qa.amethyst'];
  s.runes.instances={'qa.amethyst':{instanceId:'qa.amethyst',runeId:'rune.gerund',level:1}};
 }
 c._state=s;
 assignPiles(c,{sentence:slots});
 if(punctuation.length)checked(c,{type:'SET_COMMA',afterCardInstanceId:slots[punctuation[0].gapIndex-1].cardInstanceId});
 const r=checked(c,{type:'SUBMIT'}).resolution;
 assert.equal(c.dispatch({type:'SUBMIT'}).ok,false);
 checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok,false);
 return r;
}

const count=(r,id)=>r.scoreTimeline.filter(e=>e.sourceId===id).length;
for(const d of [1,2]){
 test('0915 D'+d+' • real tense versus recovered tense, all three golem parts',()=>{
  for(const [text,grade,bonus] of [['I smile','FULL',1],['He run','MINOR',1],['I happy','LOCAL',0]]){
   const r=fire(battle(d,3),text);
   assert.equal(r.credit.grade,grade);
   assert.equal(count(r,'stage.01'),bonus);
  }
  const part=d===1?200:260,c=battle(d,12);
  const bad=fire(c,'I had seen book',{selection:{1:'form.have.pp'}});
  assert.equal(bad.credit.grade,'LOCAL');
  assert.ok(bad.preBossScore>0);
  assert.equal(bad.zeroReason,'BOSS_BLOCKED');
  assert.equal(bad.actualHpLoss,0);
  assert.equal(bad.bossStateAfter.activePhase,0);
  for(const [i,text] of ['I had seen the book','I am carefully reading the good book','I will carefully read the good book'].entries()){
   const r=fire(c,text);
   assert.equal(r.actualHpLoss,part);
   assert.equal(r.bossStateAfter.activePhase,i+1);
   assert.equal(r.enemyHpAfter,part*(2-i));
   assert.ok(validateTimeGolem(c.getState().combat.enemyState));
  }
  const zero=fire(battle(d,12),'book book book');
  assert.equal(zero.finalPower,0);
  assert.notEqual(zero.zeroReason,'BOSS_BLOCKED');
 });

 test('0915 D'+d+' • functional words and clauses, gerund roles and physical seal',()=>{
  for(const [text,release] of [
   ['I like books and games',d===1],['I like books and',false],
   ['I see the dog that runs',true],['I see the book you made',true],
   ['I know what he wants',true],['I like books and she like games',true]
  ]){
   const r=fire(battle(d,17),text);
   assert.equal(r.bossStateAfter.active,!release,text);
   assert.equal(r.finalPower,release?r.preBossScore:Math.floor(r.preBossScore/2),text);
  }
  for(const [text,role] of [
   ['Remembering deeply is important','SUBJECT'],
   ['He enjoys carefully reading the book','OBJECT'],
   ['Her hobby is carefully solving problems','SUBJECT_COMPLEMENT'],
   ['I am good at carefully reading the book','PREPOSITION_OBJECT'],
   ['He is quickly running',null],['The student reading a book is happy',null]
  ]){
   const c=battle(d,22),s=c.getState(),id=s.combat.enemyState.bossMechanic.sealedCardId;
   assert.ok(s.combat.handIds.includes(id));
   assert.equal(c.dispatch({type:'ADD_CARD',cardId:id}).ok,false);
   const r=fire(c,text,{rune:true});
   assert.equal(count(r,'stage.05'),Number(!!role),text);
   assert.equal(count(r,'rune.gerund'),Number(!!role),text);
   if(role)assert.equal(r.analysis.nonfinitePhrases[0].function,role);
  }
  const invalid=fire(battle(d,22),'I can reading a book',{rune:true});
  assert.equal(invalid.credit.grade,'MINOR');
  assert.equal(count(invalid,'stage.05')+count(invalid,'rune.gerund'),0);
 });

 test('0915 D'+d+' • ice counts actual copies only, including a usable modifier in a minor attack',()=>{
  const c=battle(d,27),before=c.getState(),b=before.combat,required=d===1?4:5;
  assert.equal(fire(battle(d,27),'I am as good as you').bossStateAfter.crystalsRemaining,required);
  const first=fire(c,'I am as good as you',{ice:true});
  assert.equal(first.bossStateAfter.crystalsRemaining,required-2);
  assert.equal(new Set(first.bossStateAfter.brokenCardIds).size,2);
  assert.ok(first.bossStateAfter.brokenCardIds.every(id=>b.temporaryCardIds.includes(id)));
  const replay=resolveFrostCrystalLock(first.analysis,first.preBossScore,c.getState().combat.enemyState,{
   attackId:'duplicate-copies',submittedCards:first.cardScoringSnapshot,temporaryCardMeta:b.temporaryCardMeta});
  assert.equal(replay.brokenCrystalCount,0);
  const second=fire(c,'She run too',{ice:true});
  assert.equal(second.credit.grade,'MINOR');
  assert.equal(second.bossStateAfter.crystalsRemaining,required-3);
  const third=fire(c,'I am older than you',{ice:true});
  assert.equal(third.bossStateAfter.crystalsRemaining,required-4);
  if(d===2)assert.equal(fire(c,'I am old enough',{ice:true}).bossStateAfter.crystalsRemaining,0);
 });

 test('0915 D'+d+' • black dust cannot enter a sentence, valid ING releases once after credit and runes',()=>{
  for(const [text,release] of [
   ['I helped you',false],['Seeing you, I smiled',true],['The student reading a book is happy',true],
   ['I enjoy reading books',true],['He will reading books',false],['He enjoy reading books',true]
  ]){
   const c=battle(d,32),s=c.getState(),dust=s.combat.temporaryCardIds;
   assert.equal(dust.length,5);
   assignPiles(c,{hand:[dust[0]]});
   assert.equal(c.dispatch({type:'ADD_CARD',cardId:dust[0]}).ok,false);
   const r=fire(c,text,{rune:true});
   assert.equal(r.bossStateAfter.active,!release,text);
   assert.equal(r.finalPower,release?r.preBossScore:Math.floor(r.preBossScore/4),text);
   if(r.credit.grade==='MINOR'&&release){
    const events=r.scoreTimeline.map(e=>e.phase);
    assert.deepEqual(events.filter(e=>['ACCURACY','RUNES','BOSS'].includes(e)),['ACCURACY','RUNES','BOSS']);
    assert.equal(count(r,'rune.gerund'),1);
    assert.equal(fire(c,'I run').bossEffects.length,0);
   }
  }
 });

 test('0915 D'+d+' • same battle vs same sentence, library regeneration and suppression',()=>{
  const c=battle(d,37);
  assert.equal(fire(c,'I see a dog that runs').bossStateAfter.unlocked,false);
  const saved=JSON.parse(JSON.stringify(c.getState()));
  assert.ok(validateRelativeSealReceipt(saved));
  c._state=saved;
  assert.equal(fire(c,'I see the book you made').bossStateAfter.unlocked,d===1);
  for(const text of ['A dog that likes me sees a child I know','A child who runs like a book I made'])
   assert.equal(fire(battle(d,37),text).bossStateAfter.unlocked,true);
  for(const [text,stops] of [
   ['I know what he wants',true],['I remember where he lives',true],
   ['I like the book that you gave me',false],['I know what he want',false],['He know what I want',true]
  ]){
   const library=battle(d,42),r=fire(library,text);
   assert.equal(r.turnEndReceipt.suppressed,stops,text);
   assert.equal(r.turnEndReceipt.actualHeal,stops?0:Math.min(d===1?600:1000,r.actualHpLoss));
   assert.ok(validateLibraryTurnEnds(library.getState()));
  }
 });

 test('0915 D'+d+' • counterfactual evidence, no-if route and serialized thread state',()=>{
  for(const [text,threads] of [
   ['If I have time, I will read',[]],['She would be happy',[]],['She would is happy',[]],
   ['If I had time, I would read',['COUNTERFACTUAL']],
   ['Having a dog, she is happy',['PARTICIPIAL']],
   ['Having a dog, she would be happy',['PARTICIPIAL','COUNTERFACTUAL']]
  ]){
   const {controller,resolution:r}=attack(d,47,text,{returnController:true});
   assert.deepEqual(r.clauseThreadResult.unlockedThreads,threads,text);
   const saved=JSON.parse(JSON.stringify(controller.getState()));
   assert.ok(validateBossPolicy(saved));
   assert.deepEqual(saved.combat.enemyState.bossMechanic.threads,r.bossStateAfter.threads);
  }
 });
}
