import assert from 'node:assert/strict';
import test from 'node:test';
import {gradingRegistry as registry, grading0911, makeToken} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {verdict} from '../src/engine/verdict.js';
import {attack} from './helpers/attack098.js';

function check(text,grade,picks={},language=registry){
 const input=snapshotFromText(text,{registry:language});
 input.orderedTokens=input.orderedTokens.map((t,i)=>{
  assert.ok(t.cardDefId,text);
  if(!picks[i])return t;
  const picked=makeToken(t.cardInstanceId,t.cardDefId,picks[i],i,language,true);
  assert.equal(t.surface,picked.surface,text);
  return picked;
 });
 const saved=structuredClone(input);
 const result=analyzeSentence(input,language);
 assert.deepEqual(input,saved);
 assert.equal(result.credit?.grade,grade,text);
 assert.ok(result.diagnostics.recoveryTrials<=32);
 return result;
}

test('0915 • locked finite homographs and count nouns cross independently without inventing cards',()=>{
 for(const [subject,verbal,phrase,article] of [
  ['Our teacher','had clearly written','question','a'],
  ['They','had carefully read','old story','an'],
  ['My student','had given the child','idea','an'],
  ['The children','had answered','question','a'],
  ['She','had liked','story','a'],
  ['Reading a book, he','had seen','child','a']
 ]){
  const finite=subject.split(' ').length;
  const gap=finite+verbal.split(' ').length;
  const full=subject+' '+verbal+' '+article+' '+phrase+'.';
  for(const pp of [false,true])for(const missing of [false,true]){
   const picks={[finite]:pp?'form.have.pp':'form.have.past'};
   if(verbal==='had liked')picks[finite+1]='form.like.pp';
   const text=missing?subject+' '+verbal+' '+phrase+'.':full;
   const a=check(text,['FULL','MINOR','LOCAL'][+pp + +missing],picks);
   assert.equal(a.issues.length,+pp + +missing,text);
   if(pp){
    const issue=a.issues.find(i=>i.code==='FINITE_PAST_REQUIRED');
    assert.equal(issue.position,finite,text);
    assert.equal(issue.expectedFormId,'form.have.past');
    assert.match(issue.messageKo,/과거분사 → 과거형/);
    assert.equal(a.mainFrameId,null);
    assert.deepEqual(a.grammarHits,[]);
   }
   if(missing){
    assert.equal(a.issues.find(i=>i.code==='DETERMINER_REQUIRED').gap,gap,text);
    assert.deepEqual(a.credit.examples,[full]);
   }
   const weighted=a.credit.clauses.flatMap(c=>c.cardIds);
   assert.deepEqual([...weighted].sort(),[...a.coverage.consumedCardIds].sort(),text);
  }
 }
 check('He had seen money with book.','ZERO',{1:'form.have.pp'},grading0911);
});

test('0915 • one local cause in each clause, original tense locking, real-word weights and one loss',()=>{
 for(const difficulty of [1,2]){
  for(const [text,selections,weights] of [
   ['She had remembered that they needed story.',{1:'form.have.pp',2:'form.remember.pp'},[3,3]],
   ['They noticed that I liked story.',{1:'form.notice.pp'},[2,3]],
  ]){
   const r=attack(difficulty,37,text,{selections,runes:['past','perfectSentence','clauseLink']});
   assert.equal(r.credit.grade,'MINOR');
   assert.deepEqual(r.credit.clauses.map(c=>[c.weight,c.rate]),weights.map(w=>[w,80]));
   assert.equal(r.credit.preRuneScore,Math.floor(r.credit.base*80/100));
   assert.deepEqual(r.analysis.credit.clauses.map(c=>c.causeIds.length),[1,1]);
   assert.equal(new Set(r.analysis.issues.map(i=>i.clauseId)).size,2);
   assert.equal(r.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,1);
   assert.ok(!r.scoreTimeline.some(e=>e.sourceType==='RUNE'||e.phase==='REGION'));
  }
  const first=attack(difficulty,37,'She smiled and he had written story.',{
   selections:{4:'form.have.pp'},runes:['past','perfectSentence','clauseLink']});
  assert.deepEqual(first.credit.clauses.map(c=>c.rate),[100,65]);
  assert.deepEqual(first.scoreTimeline.filter(e=>e.sourceType==='RUNE').map(e=>e.sourceId),['rune.past']);
  assert.ok(first.credit.floor>0&&first.credit.preRuneScore>=first.credit.floor);
  const last=attack(difficulty,37,'He had written story and she smiled.',{
   selections:{1:'form.have.pp'},runes:['past','perfectSentence','clauseLink']});
  assert.deepEqual(last.credit.clauses.map(c=>c.rate),[65,100]);
  assert.equal(last.credit.floor,first.credit.floor);
  assert.deepEqual(last.scoreTimeline.filter(e=>e.sourceType==='RUNE').map(e=>e.sourceId),['rune.past']);
  assert.equal(last.analysis.verbPhrases[0].finiteIndex,6);
  assert.ok(!last.analysis.mainFrameId&&!last.analysis.grammarHits.some(h=>h.tag==='LINK.CLAUSE'));
 }
});

test('0915 • correct copies in practice, unchanged battle, no recovered golem core or past rune',()=>{
 for(const difficulty of [1,2]){
  const {resolution:r,controller}=attack(difficulty,12,'She had liked story.',{
   returnController:true,selections:{1:'form.have.pp',2:'form.like.pp'},
   runes:['past','perfectSentence','clauseLink'],expectedZero:true});
  const record=learningRecord(r),before=structuredClone(record);
  const state=controller.getState(),profile=controller.getProfile();
  assert.ok(r.credit.preRuneScore>0&&!r.actualHpLoss);
  assert.ok(r.scoreTimeline.some(e=>e.sourceId==='boss.timeGolem.block'));
  assert.ok(!r.scoreTimeline.some(e=>e.sourceType==='RUNE'));
  const session=createPractice(record);
  assert.deepEqual(verdict(record).issues,[
   {code:'FINITE_PAST_REQUIRED',positions:[2]},{code:'DETERMINER_REQUIRED',gapIndex:3}]);
  assert.deepEqual(verdict(record,session.check()).issues,verdict(record).issues);
  assert.ok(session.setForm(session.state.slots[1].cardInstanceId,'form.have.past'));
  assert.equal(session.check().analysis.credit.grade,'MINOR');
  assert.ok(session.addSupport());
  const checked=session.check();
  assert.equal(checked.analysis.credit.grade,'FULL');
  assert.equal(checked.sentenceSnapshot.orderedTokens[2].selectionId,'form.like.pp');
  assert.deepEqual(record,before);
  assert.deepEqual(controller.getState(),state);
  assert.deepEqual(controller.getProfile(),profile);
 }
});

test('0915 • lexical role drives agreement and determiner advice, including an explicit verb reading',()=>{
 const present=check('He answer a question.','MINOR');
 assert.deepEqual(present.credit.examples,['He answers a question.']);
 const bare=check('The teacher smiled with answer.','MINOR');
 assert.equal(bare.issues[0].gap,4);
 assert.deepEqual(bare.credit.examples,['The teacher smiled with an answer.']);
 const locked=check('The teacher smiled with answer.','LOCAL',{4:'form.answer.verb.present'});
 assert.equal(locked.issues[0].code,'GERUND_REQUIRED');
 assert.equal(locked.issues[0].expected,'answering');
 for(const [text,expected] of [
  ['Helping me were important.','Helping me was important.'],
  ['Helping me make her happy.','Helping me makes her happy.']
 ]){
  const result=check(text,'MINOR');
  assert.deepEqual(result.issues.map(i=>i.code),['SUBJECT_VERB_AGREEMENT']);
  assert.match(result.issues[0].messageKo,/Helping me 전체가 한 가지 활동/);
  assert.deepEqual(result.credit.examples,[expected]);
  check(expected,'FULL');
 }
});

test('0915 • recover a second verified local cause, never a missing structure',()=>{
 for(const [text,picks,expected] of [
  ['He helped they.',{1:'form.help.pp'},'He helped them.'],
  ['The child had read an book.',{2:'form.have.pp',3:'form.read.pp'},'The child had read a book.'],
  ['They had saw the teacher.',{1:'form.have.pp'},'They had seen the teacher.']
 ]){
  const result=check(text,'LOCAL',picks);
  assert.equal(result.issues.length,2,text);
  assert.deepEqual(result.credit.examples,[expected]);
  check(expected,'FULL');
 }
 for(const text of ['She had read story with.','She had read book book.']){
  const result=check(text,'ZERO',{1:'form.have.pp',2:'form.read.pp'});
  assert.deepEqual(result.credit.examples,[]);
  assert.deepEqual(result.issues[0].cardIds,[]);
  assert.equal(result.issues[0].displayPosition,undefined);
 }
});
