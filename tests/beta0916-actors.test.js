import test from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {learningRecord} from '../src/engine/learningRecords.js';

const runes=['gerund','svoc','progressive'];
const triggers=r=>r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId);
const cases=[
 ['Their making a plan is important','SUBJECT',0,'frame.svc.adj'],
 ['His helping the children makes me happy','SUBJECT',0,'frame.svoc'],
 ['Her quickly reading the book is important','SUBJECT',0,'frame.svc.adj'],
 ['My problem is his reading my story','SUBJECT_COMPLEMENT',3,'frame.svc.np'],
 ['My problem is him reading my story','SUBJECT_COMPLEMENT',3,'frame.svc.np'],
 ['I find his reading the story interesting','OBJECT',2,'frame.svoc'],
 ['I find him helping the teacher useful','OBJECT',2,'frame.svoc'],
 ['I want their reading to be interesting','OBJECT',2,'frame.svoc'],
 ['I see their helping my friends as a good idea','OBJECT',2,'frame.svoc'],
 ['We make their playing games difficult','OBJECT',2,'frame.svoc'],
 ['I enjoy them playing games with my friends','OBJECT',2,'frame.svo'],
 ['I am tired of him carefully reading the book','PREPOSITION_OBJECT',4,'frame.svc.adj']
];
for(const d of [1,2])test('0916 · explicit actors stay inside the activity in each licensed argument D'+d,()=>{
 for(const [text,role,index,frame] of cases){
  const r=attack(d,1,text,{runes}),a=r.analysis;
  assert.equal(a.credit.grade,'FULL',text);
  assert.equal(a.mainFrameId,frame,text);
  const main=a.clauses.find(c=>c.id===a.mainClauseId);
  const phrases=a.nonfinitePhrases.filter(n=>n.interpretation==='GERUND');
  assert.equal(phrases.length,1,text);
  const [activity]=phrases;
  assert.equal(activity.function,role,text);
  const node=id=>a.nodes.find(n=>n.id===id);
  const actor=r.sentenceSnapshot.orderedTokens[index].cardInstanceId;
  assert.deepEqual(node(activity.controllerNodeId).cardIds,[actor],text);
  assert.deepEqual(node(activity.parentNodeId).cardIds,[actor,...activity.cardIds],text);
  if(role!=='PREPOSITION_OBJECT')assert.equal(activity.parentNodeId,
   {SUBJECT:main.subjectNodeId,SUBJECT_COMPLEMENT:main.subjectComplementNodeId,OBJECT:main.objectNodeId}[role],text);
  assert.deepEqual(triggers(r),frame==='frame.svoc'?['rune.gerund','rune.svoc']:['rune.gerund'],text);
  if(role==='OBJECT'&&frame==='frame.svoc'){
   const cards=node(main.objectNodeId).cardIds;
   const phrase=r.sentenceSnapshot.orderedTokens.filter(t=>cards.includes(t.cardInstanceId)).map(t=>t.surface).join(' ');
   assert.ok(a.credit.praiseKo.includes(phrase+' 전체가 목적어'),text);
   assert.equal(createPractice(learningRecord(r)).check().analysis.credit.praiseKo,a.credit.praiseKo,text);
  }
 }
});

test('0916 · actor case, singular activity agreement and missing article stay local',()=>{
 for(const [text,index,issue,explanation] of [
  ['Their making a plan are important',4,'SUBJECT_VERB_AGREEMENT',/한 가지 활동.*is/],
  ['I enjoy they playing games with my friends',2,'PRONOUN_CASE',/them.*their/],
  ['I am tired of he playing a game',4,'PRONOUN_CASE',/him.*his/],
  ['I am tired of them quickly playing game',7,'DETERMINER_REQUIRED',/game/]
 ]){
  const r=attack(1,1,text,{runes}),a=r.analysis;
  assert.equal(a.credit.grade,'MINOR',text);
  assert.deepEqual(a.issues.map(i=>i.code),[issue],text);
  assert.deepEqual(a.issues[0].cardIds,[r.sentenceSnapshot.orderedTokens[index].cardInstanceId],text);
  assert.match(a.issues[0].messageKo,explanation,text);
  if(issue==='SUBJECT_VERB_AGREEMENT')assert.deepEqual(triggers(r),[],text);
 }
});

test('0916 · do not award activities for participants, perception, invalid forms or progressive verbs',()=>{
 for(const text of ['I find him reading a story','I saw her reading a story','She pictures him teaching children',
  'I make him play a game','I want them to read stories','They are making a plan']){
  const r=attack(2,1,text,{runes});
  assert.equal(r.analysis.credit.grade,'FULL',text);
  assert.ok(!triggers(r).includes('rune.gerund'),text);
  assert.ok(!r.analysis.nonfinitePhrases.some(p=>p.interpretation==='GERUND'),text);
 }
 for(const text of ['I enjoy them plays games with my friends','I am tired of him play a game','He is his reading a story']){
  const r=attack(2,1,text,{runes,expectedZero:true});
  assert.equal(r.analysis.credit.grade,'ZERO',text);
  assert.deepEqual(triggers(r),[],text);
 }
});

test('0916 · distinguish an uninflected causative from a transfer with a modified noun',()=>{
 for(const text of ['She makes me a running game','She makes me a gift','She makes me a good game']){
  const r=attack(1,1,text,{runes:['svoo','svoc','gerund']});
  assert.equal(r.analysis.mainFrameId,'frame.svoo',text);
  assert.equal(r.analysis.credit.grade,'FULL',text);
  assert.deepEqual(triggers(r),['rune.svoo'],text);
 }
 for(const [text,form] of [['I make him reading a story','read'],['She makes me writing a story','write'],
   ['He makes him cleaning the room','clean']]){
  const r=attack(1,1,text,{runes}),a=r.analysis;
  assert.equal(a.credit.grade,'MINOR',text);
  assert.deepEqual(a.issues.map(i=>i.code),['INFINITIVE_BASE_REQUIRED'],text);
  assert.equal(a.issues[0].expected,form,text);
  assert.match(a.issues[0].messageKo,/동사원형/);
  assert.doesNotMatch(a.issues[0].messageKo,/to부정사/);
  assert.ok(!triggers(r).includes('rune.gerund'),text);
 }
});
