import test from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {resume} from './helpers/starter096.js';
import {gradingRegistry,grading0922,submissionRegistry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {bossReview,relativeExplanations} from '../src/engine/bossReview.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {resolveDualRelativeSeal} from '../src/engine/dualRelativeSeal.js';
const parse=(text,registry=gradingRegistry)=>analyzeSentence(snapshotFromText(text,{registry}),registry);
const runes=['gerund','presentPerfect','moonstone'];
const triggers=r=>r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId);
const samples={
 SUBJECT:['Feeling will be useful','Feeling happy is important','Reading carefully is useful','Reading books makes me happy',
  'Reading has been useful','Writing stories will be important','Reading and writing are important',
  'Giving and taking are important','Their creating is important','Feeling deeply helps them','Making a plan will be useful'],
 OBJECT:['I enjoy reading','I find reading books difficult','I like their feeling deeply','I find feeling deeply important'],
 SUBJECT_COMPLEMENT:['My hobby is reading','My hobby is creating'],
 PREPOSITION_OBJECT:['He is good at writing stories','She is good at giving']
};
for(const d of [1,2]){
 test('0923 · actual gerunds in four roles, physical cards, tags, region and damage D'+d,()=>{
  for(const [role,texts] of Object.entries(samples))for(const text of texts){
   const r=attack(d,22,text,{runes});
   assert.equal(r.analysis.credit.grade,'FULL',text);
   assert.ok(r.analysis.nonfinitePhrases.some(n=>n.function===role&&n.interpretation==='GERUND'),text);
   assert.deepEqual(triggers(r).filter(x=>x==='rune.gerund'||x==='rune.moonstone'),['rune.gerund'],text);
   assert.ok(r.scoreTimeline.some(e=>e.phase==='REGION'&&e.sourceId==='stage.05'&&e.after>e.before),text);
   assert.equal(r.actualHpLoss,r.enemyHpBefore-r.enemyHpAfter);
   assert.equal(r.actualHpLoss,Math.min(r.finalPower,r.enemyHpBefore));
   assert.ok(learningRecord(r).scoreableTags.includes('CLAUSE.GERUND'),text);
  }
  const r=attack(d,32,'Feeling has been useful',{runes});
  assert.deepEqual(triggers(r),['rune.gerund','rune.presentPerfect']);
  assert.match(r.bossEffects[0].labelKo,/동명사/);
  assert.equal(r.bossStateAfter.active,false);
 });
 test('0923 · previous attacks keep their verdict and old saves stay on 0922 D'+d,()=>{
  const text='Feeling will be useful';
  const {resolution,controller}=attack(d,1,text,{expectedZero:true,returnController:true,inspectEdit(c){
   c._state.gradingPolicy=c._state.contentManifest.gradingPolicy=grading0922.gradingPolicy;
   resume(c);
  }});
  const old=controller.getState();
  assert.equal(resolution.practiceContext.appVersion,'0.90.22');
  assert.equal(resolution.analysis.credit.grade,'ZERO');
  assert.equal(submissionRegistry(old),grading0922);
  resume(controller);assert.deepEqual(controller.getState(),old);
  assert.equal(createPractice(learningRecord(resolution)).check().analysis.credit.grade,'FULL');
  assert.deepEqual(controller.getState(),old);
 });
 test('0923 · seal evidence is relative-clause local, including omissions and repeated roles D'+d,()=>{
  const first=attack(d,37,'You improved questions that created habits');
  const next=attack(d,37,'The solution that gives them purposes will be valid');
  const enemy={id:first.battleId,hp:1,bossMechanic:first.bossStateAfter};
  const result=resolveDualRelativeSeal(next.analysis,next.preBossScore,enemy,{attackId:'second',submittedCards:next.cardScoringSnapshot});
  const rec=learningRecord({...next,...result,bossStateBefore:enemy.bossMechanic,zeroReason:'BOSS_BLOCKED'});
  assert.match(rec.bossReview.headline,/주격 관계대명사 인정/);
  assert.match(rec.bossReview.notes.join(' '),d===1?/이미 해제.*목적격 관계대명사/:/한 문장에 주격과 목적격/);
  assert.match(rec.bossReview.notes.join(' '),/체력 1/);
  assert.match(relativeExplanations(rec)[0],/that은 gives의 주어/);
  const pair=learningRecord(attack(d,37,'A child who runs likes a book I made'));
  assert.match(pair.bossReview.notes.join(' '),/이중 인장을 해제/);
  assert.match(relativeExplanations(pair)[1],/생략된 관계대명사는 made의 목적어/);
  const obj=learningRecord(attack(d,37,'You improved questions that I created'));
  assert.match(relativeExplanations(obj)[0],/that은 created의 목적어/);
  assert.deepEqual(relativeExplanations({}),[]);
 });
}
test('0923 · nominal ellipsis cannot repair a finite predicate or participle',()=>{
 for(const v of ['feeling','giving','taking','making','creating','buying','lending','achieving','discovering','doing']){
  assert.equal(parse(v+' will be useful').credit.grade,'FULL',v);
  assert.equal(parse(v+' will be useful',grading0922).credit.grade,'ZERO',v);
  assert.ok(!parse('I am '+v).hits?.some(h=>h.tag==='CLAUSE.GERUND'),v);
 }
 for(const text of ['I feel','feeling happy','reading books','giving me is useful','enjoying is important','protecting is useful','allowing will be useful','solving is important','becoming is important'])
  assert.notEqual(parse(text).credit?.grade,'FULL',text);
 for(const text of ['Feeling are useful','Feeling have been useful','Reading and writing is important'])
  assert.equal(parse(text).credit.grade,'MINOR',text);
 for(const text of ['I am feeling happy','He is reading books','I see him reading']){
  const r=attack(1,1,text,{runes});
  assert.equal(r.analysis.credit.grade,'FULL');
  assert.ok(!triggers(r).includes('rune.gerund'));
 }
});
test('0923 · armor, phases, recovery and floor are distinct from grammar penalties',()=>{
 for(const [n,pattern] of [[7,/보호 장막/],[12,/과거/],[17,/연결 보호막/],[27,/빙결핵/],[32,/검댕 비늘/],[42,/회복/],[47,/남은 실/]]){
  for(const d of [1,2]){
   const r=attack(d,n,'I run',{expectedZero:n===12});
   assert.equal(r.analysis.credit.grade,'FULL');
   assert.match(bossReview(r).notes.join(' '),pattern);
   assert.equal(bossReview({...r,preBossScore:0}),null);
  }
 }
});

test('0923 · on the last turn an unlocked seal allows a kill but does not guarantee one',()=>{
 for(const d of [1,2])for(const lowHealth of [true,false]){
  const {controller,resolution:r}=attack(d,37,'A child who runs likes a book I made',{
   returnController:true,inspectEdit(c){
    c._state.combat.turnsRemaining=1;
    if(lowHealth)c._state.combat.enemyState.hp=1;
   }});
  assert.ok(r.bossStateAfter.unlocked);
  assert.equal(controller.getState().status,lowHealth?'REWARD':'DEFEAT');
  assert.equal(r.actualHpLoss,Math.min(r.finalPower,r.enemyHpBefore));
  assert.equal(r.preventedDamage,0);
  assert.match(bossReview(r).notes.join(' '),/해제했어요/);
 }
});
