import test from 'node:test';
import assert from 'node:assert/strict';
import {versionLabel} from '../src/appVersion.js';
import {GRADING_0918,GRADING_0920,GRADING_POLICY,canFollowGrading} from '../src/data/betaPolicy.js';
import {grading0918,grading0920,gradingRegistry,submissionRegistry} from '../src/data/language/index.js';
import {attack} from './helpers/attack098.js';
import {resume} from './helpers/starter096.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {learningRecord} from '../src/engine/learningRecords.js';

test('0921 · checkpoint and receipt retain the saved grammar, practice uses a detached current view',()=>{
 assert.equal(GRADING_0920,'grading.0920.v1');
 assert.equal(versionLabel('0.90.20'),'0.9.20 베타');
 assert.ok(canFollowGrading(GRADING_0918,GRADING_0920));
 assert.ok(canFollowGrading(GRADING_0920,GRADING_POLICY));
 assert.ok(!canFollowGrading(GRADING_POLICY,GRADING_0920));
 for(const registry of [grading0918,grading0920,gradingRegistry]){
  const current=registry===gradingRegistry;
  const {controller:c,resolution:r}=attack(1,1,'Come home.',{
   selections:{0:'form.come.pp'},returnController:true,expectedZero:!current,
   inspectEdit(c){
    c._state.gradingPolicy=c._state.contentManifest.gradingPolicy=registry.gradingPolicy;
    resume(c);
    assert.equal(submissionRegistry(c.getState()),registry);
   }
  });
  const before=c.getState();
  assert.equal(r.sentenceSnapshot.gradingPolicy,registry.gradingPolicy);
  assert.equal(r.analysis.credit.grade,current?'MINOR':'ZERO');
  resume(c);
  const row=c.getState().stats.history.at(-1);
  assert.equal(row.finalPower,r.finalPower);
  const p=createPractice(learningRecord(row));
  assert.equal(p.check().analysis.credit.grade,'MINOR');
  assert.equal(p.check().analysis.credit.policy,GRADING_POLICY);
  assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok,false);
  assert.deepEqual(c.getState(),before);
 }
});

test('0921 · distinguish subject-linked participles from gerunds, progressives and independent adjuncts',()=>{
 for(const [text,runes,thread=false] of [
  ['We went home reading a story.',['moonstone']],
  ['She came home feeling happy.',['moonstone']],
  ['He came home very happy.',[]],
  ['He is smiling.',[]],
  ['He enjoys smiling.',['gerund']],
  ['He came home, smiling.',['moonstone','unrealPresent'],true],
  ['Smiling, he came home.',['moonstone','unrealPresent'],true]
 ]){
  const r=attack(2,47,text,{runes:['moonstone','gerund','unrealPresent']});
  assert.equal(r.analysis.credit.grade,'FULL',text);
  assert.deepEqual(r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),runes.map(v=>'rune.'+v),text);
  assert.deepEqual(r.bossEffects.flatMap(e=>e.unlockedThreads),thread?['PARTICIPIAL']:[],text);
 }
});

test('0921 · bare action does not invent a TO and its object and subject are checked',()=>{
 for(const prep of ['','to ']){
  const r=attack(1,42,'What the children have to do is '+prep+'help us.');
  assert.equal(r.analysis.credit.grade,'FULL');
  assert.equal(r.analysis.grammarHits.filter(h=>h.tag==='CLAUSE.INFINITIVE').length,Number(!!prep));
  const action=r.analysis.nonfinitePhrases.find(n=>n.function==='SUBJECT_COMPLEMENT');
  assert.equal(action.formKind,prep?'TO_INFINITIVE':'BARE');
 }
 const bad=attack(1,42,'What he wants to do is writes a story.');
 assert.equal(bad.analysis.credit.grade,'MINOR');
 assert.deepEqual(bad.analysis.credit.examples,['What he wants to do is write a story.']);
});

// S06: these are intentionally injected mistakes on physical copies. They
// are never included in the expedition sample or treated as player rates.
const mistakes=[
 ['perfect','She has visited him.', 'She has visited him.',{2:'form.visit.past'},{2:'form.visit.pp'}],
 ['agreement','The teacher helps me.', 'The teacher help me.'],
 ['article','She has an idea.', 'She has a idea.'],
 ['adverb','We often read books.', 'We read often books.'],
 ['missing-object','They solved the problem.','They solved.'],
 ['missing-complement','He became happy.', 'He became.'],
 ['imperative','Read this story.', 'Read this story.',{0:'form.read.pp'}],
 ['comma','Seeing me, he smiled.', 'Seeing me he smiled.'],
 ['swap','My friend likes the game.', 'My friend likes game the.']
];
const expected={
 perfect:['MINOR','AUXILIARY_FORM_REQUIRED',2,'form.visit.pp'],
 agreement:['MINOR','SUBJECT_VERB_AGREEMENT',2,'form.help.third'],
 article:['MINOR','ARTICLE_FORM',2,'form.a.an'],
 adverb:['MINOR','MISPLACED_ADVERB',2,1],
 'missing-object':['FRAGMENT','UNFINISHED_CLAUSE'],
 'missing-complement':['ZERO','MISSING_REQUIRED_COMPLEMENT'],
 imperative:['MINOR','IMPERATIVE_BASE_REQUIRED',0,'form.read.present'],
 comma:['FULL','COMMA_MISSING'],
 swap:['ZERO','MISSING_REQUIRED_COMPLEMENT',4,3]
};
for(const [kind,correct,wrong,selections,original] of mistakes)test('0921 · S06 · '+kind,()=>{
 const [grade,cause,index,target]=expected[kind];
 const good=attack(2,47,correct,{selections:original});
 assert.equal(good.analysis.credit.grade,'FULL');
 assert.deepEqual(good.analysis.issues,[]);
 const {resolution:r,controller:c}=attack(2,47,wrong,{selections,returnController:true,expectedZero:grade==='ZERO'});
 const before=c.getState(),profile=c.getProfile();
 const p=createPractice(learningRecord(r));
 assert.equal(r.analysis.credit.grade,grade);
 assert.deepEqual(r.analysis.issues.map(i=>i.code),[cause]);
 assert.equal(p.check().analysis.credit.grade,grade);
 assert.deepEqual(p.check().analysis.issues.map(i=>i.code),[cause]);
 assert.ok(r.finalPower<good.finalPower);
 if(index!==undefined){
  const id=p.state.slots[index].cardInstanceId;
  assert.ok(typeof target==='number'?p.move(id,target):p.setForm(id,target));
 }else if(kind==='comma')assert.ok(p.setComma(2));
 else{
  // Practice cannot borrow a missing lexical object or complement.
  assert.equal(p.offer,undefined);
  assert.ok(!p.addSupport());
 }
 if(p.edited){
  const retry=p.check().analysis;
  assert.equal(retry.credit.grade,'FULL');
  assert.deepEqual(retry.issues,[]);
  assert.ok(p.undo());
  assert.deepEqual(p.check().analysis.issues.map(i=>i.code),[cause]);
 }
 assert.deepEqual(c.getState(),before);
 assert.deepEqual(c.getProfile(),profile);
});

test('0921 · unsupported attachment rejected twice, no state or profile debits',()=>{
 let rejected=0;
 assert.throws(()=>attack(1,47,'Reading a story, it is good to smile.',{inspectEdit(c){
  const before=c.getState(),profile=c.getProfile();
  for(let i=0;i<2;i++){
   const result=c.dispatch({type:'SUBMIT'});
   assert.equal(result.ok,false);
   assert.match(result.message,/아직 판정하지/);
   assert.deepEqual(c.getState(),before);
   assert.deepEqual(c.getProfile(),profile);
   rejected++;
  }
 }}),/SUBMIT .*아직 판정하지/);
 assert.equal(rejected,2);
});
