import test from 'node:test';
import assert from 'node:assert/strict';
import {grading0916,gradingRegistry as registry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {recordGrammarLabel} from '../src/data/grammarGuideData.js';
import {verdict} from '../src/engine/verdict.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {attack} from './helpers/attack098.js';

const heads=a=>a.grammarHits.filter(h=>h.validity==='VALID'&&
 (h.tag.startsWith('PARTICIPLE.')||h.tag.startsWith('CLAUSE.PARTICIPIAL.')));
const show=(a,t)=>heads(a).map(h=>{
 const i=t.findIndex(c=>c.cardInstanceId===h.headCardId);
 const fn=h.function??'ADVERBIAL_ADJUNCT';
 const use=a.formUses.find(u=>u.formCardId===h.headCardId&&u.function===fn);
 assert.ok(use&&use.validity==='VALID',t[i].surface+' '+fn);
 return [i,fn,t.findIndex(c=>c.cardInstanceId===use.targetHeadCardId)];
}).sort((x,y)=>x[0]-y[0]);
const A='ADVERBIAL_ADJUNCT',O='OBJECT_COMPLEMENT',N='NOUN_MODIFIER';
const pulses=r=>r.scoreTimeline.filter(e=>e.phase==='RUNES'&&e.sourceId==='rune.moonstone');
const sentences=[
 ['Watching my friend writing a story, we smile.',[[0,A,6],[3,O,2]]],
 ['Seeing the game made by my friend, we smile.',[[0,A,7],[3,N,2]],{3:'form.make.pp'}],
 ['We smile, seeing them reading a story.',[[2,A,0],[4,O,3]]],
 ['They smile, helped by a working student.',[[2,A,0],[5,N,6]],{2:'form.help.pp'}],
 ['Being helped by a child, she reads a book.',[[0,A,5]],{1:'form.help.pp'}],
 ['Having been invited by a working teacher, he smiles.',[[0,A,7],[5,N,6]],{2:'form.invite.pp'}],
 ['I watch the student playing and smiling.',[[4,O,3],[6,O,3]]],
 ['I watch them solving and creating problems.',[[3,O,2],[5,O,2]]],
 ['The dog running and playing is happy.',[[2,N,1],[4,N,1]]],
 ['The game made and played by him is good.',[[2,N,1],[4,N,1]],{2:'form.make.pp',4:'form.play.pp'}],
 ['She reads a book, smiling and looking at me.',[[4,A,0],[6,A,0]]],
 ['Writing a story and reading a book, they smile.',[[0,A,7],[4,A,7]]],
 ['I see a smiling child, watching a smiling dog.',[[3,N,4],[5,A,0],[7,N,8]]],
 ['The running and smiling student looks happy.',[[1,N,4],[3,N,4]]],
 ['We watch the smiling and working child.',[[3,N,6],[5,N,6]]],
 ['I see him running and quickly smiling and playing.',[[3,O,2],[6,O,2],[8,O,2]]],
 ['She smiles, having read and written books.',[[2,A,0]],{3:'form.read.pp'}],
 ['Having finished a game and seeing my friends, I smile.',[[0,A,8],[5,A,8]],{1:'form.finish.pp'}],
 ['Having finished a book and written a story, I smile.',[[0,A,8]],{1:'form.finish.pp'}]
];

for(const difficulty of [1,2])test('0917 · nested, coordinated and postposed participles retain each real controller D'+difficulty,()=>{
 for(const [text,expected,selections] of sentences){
  const r=attack(difficulty,17,text,{selections,runes:['moonstone','unrealPresent','pinkDiamond']});
  const a=r.analysis,t=r.sentenceSnapshot.orderedTokens;
  assert.equal(a.credit.grade,'FULL',text);
  assert.deepEqual(a.issues,[],text);
  assert.deepEqual(show(a,t),expected,text);
  const main=a.clauses.find(c=>c.id===a.mainClauseId);
  const matrix=a.nodes.find(n=>n.id===main.nodeId);
  const root=a.nodes.find(n=>n.id===a.rootNodeId);
  const adjuncts=expected.filter(([,role])=>role===A);
  assert.equal(a.participialAdjuncts.length,adjuncts.length,text);
  for(const p of a.participialAdjuncts){
   assert.equal(p.controllerSubjectNodeId,main.subjectNodeId,text);
   assert.equal(p.mainClauseId,main.id,text);
   assert.equal(p.bonusEligible,true,text);
   const gap=r.sentenceSnapshot.punctuation[0].gapIndex;
   assert.equal(p.commaBoundary.gapIndex,gap,text);
   const preposed=p.adjunctWordRange[1]<=gap;
   assert.equal(root.children[preposed?1:0],matrix.id,text);
   assert.ok((p.connectionRange??p.adjunctWordRange).includes(gap),text);
   assert.deepEqual(matrix.cardIds,(preposed?t.slice(gap):t.slice(0,gap)).map(c=>c.cardInstanceId),text);
  }
  assert.deepEqual(pulses(r).map(e=>e.highlightCardIds),expected.map(([i])=>[t[i].cardInstanceId]),text);
  assert.equal(r.scoreTimeline.filter(e=>e.sourceId==='rune.unrealPresent').length,Number(!!adjuncts.length),text);
  const record=learningRecord(r);
  assert.deepEqual(record.participialAdjuncts,a.participialAdjuncts,text);
  const retry=createPractice(record).check();
  assert.deepEqual(show(retry.analysis,retry.sentenceSnapshot.orderedTokens),expected,text);
  assert.equal(record.credit.praiseKo,retry.analysis.credit.praiseKo,text);
  for(const [head,role,target] of expected){
   const label=({[A]:'생략된 주어',[O]:'설명하는 목적어',[N]:'꾸미는 명사'})[role];
   assert.ok(record.credit.praiseKo.includes(t[head].surface),text);
   assert.ok(record.credit.praiseKo.includes(label+'는 '+t[target].surface),text);
   const use=a.formUses.find(u=>u.formCardId===t[head].cardInstanceId&&u.function===role);
   const siblings=expected.filter(([,f,c])=>f===role&&c===target);
   for(const [i] of siblings)assert.equal(use.phraseCardIds.includes(t[i].cardInstanceId),i===head,text);
  }
 }
});

test('0917 · auxiliary chains, incomplete parallels, and explicit subjects are not free roles',()=>{
 const analyze=text=>analyzeSentence(snapshotFromText(text,{registry}),registry);
 for(const text of ['I enjoy writing a story and reading books.','I am helping and teaching my friends.',
  'They have written a story and read a book.','The students are invited by the teacher.']){
  const a=analyze(text);
  assert.equal(a.credit.grade,'FULL',text);
  assert.deepEqual(heads(a),[],text);
 }
 for(const text of ['I smile, he reads a book.','We smile, solving.','The dog running, we smile.',
  'Reading a story, it is good to smile.','I saw him running and solving.',
  'Solving a problem and seeing the, she smiles.','Seeing a teacher, help me.', 'The student smiles, I reading a book.']){
  const a=analyze(text);
  assert.notEqual(a.status,'ENGINE_ERROR',text);
  assert.notEqual(a.credit?.grade,'FULL',text);
  assert.ok(!heads(a).some(h=>h.tag.startsWith('CLAUSE.PARTICIPIAL.')),text);
 }
});

test('0917 · a missing comma takes exactly one punctuation deduction, only the independent inner participle earns a pulse',()=>{
 for(const d of [1,2]){
  const r=attack(d,17,'Seeing him running I smile',{runes:['moonstone','unrealPresent']});
  assert.equal(r.analysis.status,'VALID_WITH_ISSUES');
  assert.deepEqual(r.analysis.issues.map(i=>i.code),['COMMA_MISSING']);
  const [penalty]=r.scoreTimeline.filter(e=>e.phase==='ACCURACY');
  assert.equal(r.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,1);
  assert.equal(penalty.sourceId,'PUNCTUATION.COMMA');
  assert.equal(penalty.after,Math.floor(penalty.before*9/10));
  assert.ok(r.finalPower>0);
  assert.deepEqual(heads(r.analysis).map(h=>h.function),['OBJECT_COMPLEMENT']);
  const copy=verdict(learningRecord(r));
  assert.deepEqual(copy.participles.map(p=>[p.position,p.target,p.valid]),[[1,4,false],[3,2,true]]);
  assert.deepEqual(pulses(r).map(e=>e.highlightCardIds),[[r.sentenceSnapshot.orderedTokens[2].cardInstanceId]]);
  assert.ok(!r.scoreTimeline.some(e=>e.sourceId==='rune.unrealPresent'));
 }
});

test('0917 · only roles governed by the pronoun case error lose evidence',()=>{
 const text='The smiling child saw they running and smiling.';
 for(const d of [1,2]){
  const r=attack(d,17,text,{runes:['moonstone']});
  const a=r.analysis,t=r.sentenceSnapshot.orderedTokens;
  assert.equal(a.credit.grade,'MINOR');
  assert.deepEqual(a.issues.map(i=>[i.code,i.cardIds]),[['PRONOUN_CASE',[t[4].cardInstanceId]]]);
  assert.deepEqual(show(a,t),[[1,N,2]]);
  const dependents=a.formUses.filter(u=>u.function===O);
  assert.equal(dependents.length,2);
  for(const use of dependents){
   assert.equal(use.validity,'RECOVERED');
   assert.deepEqual(use.excludedCardIds,[t[4].cardInstanceId]);
  }
  assert.deepEqual(pulses(r).map(e=>e.highlightCardIds),[[t[1].cardInstanceId]]);
 }
});

test('0917 · causative vs. genuine recipient with multiple modifiers at the harbor',()=>{
 for(const difficulty of [1,2]){
  const runes=['moonstone','svoc','svoo'];
  for(const [text,positions] of [
   ['The teachers make the students reading books and writing stories.',[5,8]],
   ['We make the children reading stories and playing games.',[4,7]]
  ]){
   const r=attack(difficulty,7,text,{runes});
   assert.equal(r.analysis.credit.grade,'LOCAL',text);
   assert.equal(r.analysis.mainFrameId,'frame.svoc',text);
   assert.deepEqual(r.analysis.issues.map(i=>i.position).sort((a,b)=>a-b),positions,text);
   assert.equal(r.bossStateAfter.active,true,text);
   assert.deepEqual(pulses(r),[],text);
  }
  const r=attack(difficulty,7,'We make the children reading stories and playing games a gift.',{runes});
  assert.equal(r.analysis.credit.grade,'FULL');
  assert.equal(r.analysis.mainFrameId,'frame.svoo');
  assert.deepEqual(show(r.analysis,r.sentenceSnapshot.orderedTokens),[[4,N,3],[7,N,3]]);
  assert.equal(r.bossStateAfter.active,false);
  assert.equal(pulses(r).length,2);
 }
});

test('0917 · a receipt preserves its grammar version, form conflict and passive reading',()=>{
 const text='We smile, seeing them reading a story.';
 const snap=snapshotFromText(text,{registry:grading0916});
 assert.equal(analyzeSentence(snap,grading0916).status,'UNSUPPORTED');
 assert.equal(analyzeSentence(snapshotFromText(text,{registry}),registry).status,'VALID');
 const passive=learningRecord(attack(1,17,'Being helped by my teacher, I smile.',{selections:{1:'form.help.pp'}}));
 assert.equal(recordGrammarLabel('CLAUSE.PARTICIPIAL.PASSIVE',passive),'수동 분사구문');
 const past=learningRecord(attack(1,17,'Helped by my teacher, I smile.',{selections:{0:'form.help.pp'}}));
 assert.equal(recordGrammarLabel('CLAUSE.PARTICIPIAL.PASSIVE',past),'과거분사 분사구문');
 for(const [policy,label] of [[grading0916,'과거분사 분사구문'],[registry,'완료형 수동 분사구문']]){
  const sentence=snapshotFromText('Having been helped by my teacher, I smile.',{registry:policy});
  const a=analyzeSentence(sentence,policy);
  assert.equal(a.credit.grade,'FULL');
  assert.equal(recordGrammarLabel('CLAUSE.PARTICIPIAL.PASSIVE',a),label);
 }
 const letter=attack(1,17,'I have invited my friend.',{selections:{2:'form.invite.past'},runes:['moonstone']});
 assert.equal(letter.analysis.credit.grade,'MINOR');
 assert.equal(letter.analysis.issues[0].position,2);
 assert.match(letter.analysis.issues[0].messageKo,/철자는 같아요.+과거분사/);
 assert.deepEqual(pulses(letter),[]);
});
