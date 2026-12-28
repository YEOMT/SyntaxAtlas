import test from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {runeReadiness} from '../src/ui/runes.js';
import {BETA_POLICY} from '../src/data/betaPolicy.js';
import {resolveAttack} from '../src/engine/stage.js';
import {getEncounter} from '../src/data/stages.js';

test('Compatible beta expeditions do not advertise locked attack runes',()=>{
 const old={version:'0.14.0',eligibility:{runStartUnlockBaseline:[],runOwnUnlocks:[]}};
 assert.match(runeReadiness('rune.gerund',old),/배우면/);
 assert.equal(runeReadiness('rune.gerund',{...old,betaPolicy:BETA_POLICY}),'');
});

for(const difficulty of [1,2]){
 test('Submitted slots only, no utility, fired rune or fabricated history · '+difficulty,()=>{
  const {controller,resolution}=attack(difficulty,37,'I am reading a book.',{
   runes:['progressive','gerund','malachite'],returnController:true});
  const before=structuredClone(resolution);
  const record=learningRecord(resolution);
  assert.deepEqual(record.inactiveRunes.map(r=>r.runeId),['rune.gerund']);
  assert.match(record.inactiveRunes[0].messageKo,/reading.*진행/);
  assert.deepEqual(record.inactiveRunes[0].cardIds,['fixture.1','fixture.2']);
  assert.deepEqual(resolution,before);
  controller._state.runes.instances.gerund.level=1;
  controller._state.runes.orderedInstanceIds=['progressive'];
  assert.deepEqual(learningRecord(controller.getState().stats.history[0]).inactiveRunes,record.inactiveRunes);
  delete before.equippedRuneSnapshot;
  assert.equal(learningRecord(before).inactiveRunes,undefined);
 });
 test('Explanations come from actual morphology, phrase ownership and unique families · '+difficulty,()=>{
  const review=(text,rune,selections)=>learningRecord(attack(difficulty,37,text,{runes:[rune],selections})).inactiveRunes[0];
  const past=review('I have finished my work.','presentPerfect',{2:'form.finish.past'});
  assert.match(past.messageKo,/finished.*과거형.*과거분사/);
  assert.deepEqual(past.cardIds,['fixture.1','fixture.2']);
  const agreement=review('Reading a book are important.','gerund');
  assert.match(agreement.messageKo,/주어.*동사.*수/);
  assert.ok(agreement.cardIds.includes('fixture.3'));
  assert.match(review('I like reading a book.','pinkDiamond').messageKo,/다른 종류/);
  assert.match(review('I like books.','longSentence').messageKo,/3장.*5장/);
  assert.match(review('I like books.','svoo').messageKo,/3형식.*4형식/);
 });
 test('A shield blocking damage does not cancel applied runes · '+difficulty,()=>{
  const r=attack(difficulty,12,'I read a book.',{runes:['short','longSentence'],expectedZero:true});
  assert.equal(r.zeroReason,'BOSS_BLOCKED');
  assert.deepEqual(learningRecord(r).inactiveRunes.map(row=>row.runeId),['rune.longSentence']);
 });
 test('Deep seal and same-attack release remain distinct · '+difficulty,()=>{
  const input=attack(difficulty,37,'I like books.',{runes:['short']});
  for(const [target,released] of [['PRESENT_PERFECT',false],['PRESENT_SIMPLE',true]]){
   const enemy=getEncounter('stage.final',1,'0.14.0');
   Object.assign(enemy.bossMechanic,{sealedRuneInstanceId:'short',activeTask:{type:'TENSE',target},
    orderedSealTargets:input.equippedRuneSnapshot,completedRuneSeals:0,appliedAttackIds:[]});
   const r=resolveAttack({...input,policyVersion:'0.14.0',cards:input.cardScoringSnapshot,
    equippedRunes:input.equippedRuneSnapshot,enemy});
   assert.equal(r.deepRelease.unsealedNow,released);
   if(released)assert.equal(learningRecord(r).inactiveRunes,undefined);
   else assert.match(learningRecord(r).inactiveRunes[0].messageKo,/봉인/);
  }
 });
}
