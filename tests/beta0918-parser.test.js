import test from 'node:test';
import assert from 'node:assert/strict';
import {grading0917,gradingRegistry as registry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';
import {attack} from './helpers/attack098.js';

function parse(text,policy=registry){
 const snapshot=snapshotFromText(text,{registry:policy});
 for(const t of snapshot.orderedTokens){
  assert.ok(t.cardDefId&&t.selectionId,text+' '+t.surface);
  if(t.surface==='like')t.selectionId='form.like.auto';
  if(t.surface==='it')t.selectionId='form.it.object';
 }
 const analysis=analyzeSentence(snapshot,policy);
 assert.ok(analysis.credit,text+' '+analysis.status);
 return {analysis,tokens:snapshot.orderedTokens};
}
const temporal=[
 'We like the days our friends come home.',
 'The time that my friend came was important.',
 'He remembers the good day the dog ran home.',
 'They will remember the times we helped our teacher.',
 'I remembered the day the children quickly solved the problem.',
 'She knows the day that he will visit us.',
 'This is the time you often read stories.',
 'The day we bought a gift was beautiful.',
 'The time that I needed money was difficult.'
];
const objects=[
 'He remembered the time she really needed.',
 'The time we gave him was important.',
 'I like the story that he wrote.',
 'She knows the school they went to.',
 'We know the teacher she invited.'
];
test('0918 · time adjuncts require a full clause, object gaps remain distinct',()=>{
 for(const text of [...temporal,...objects]){
  const {analysis:a,tokens}=parse(text);
  assert.equal(a.credit.grade,'FULL',text);
  assert.equal(a.relativeClauses.length,1,text);
  const [rel]=a.relativeClauses;
  const adjunct=temporal.includes(text);
  assert.equal(rel.relativeRole,adjunct?'ADVERBIAL':'OBJECT',text);
  assert.equal(rel.adverbKind,adjunct?'TIME':null,text);
  assert.equal(rel.bonusEligible,true,text);
  assert.equal(rel.markerOmitted,!text.includes(' that '),text);
  assert.deepEqual(rel.markerCardIds,tokens.filter(t=>t.surface==='that').map(t=>t.cardInstanceId),text);
  assert.deepEqual(a.coverage.consumedCardIds,tokens.map(t=>t.cardInstanceId),text);
  assert.equal(new Set(a.resolvedTokenRoles.map(r=>r.cardInstanceId)).size,tokens.length,text);
 }
});

const Q='NOMINAL_QUESTION',T='EMBEDDED_WH_INFINITIVE';
const questions=[
 ['My teacher knows where and when they will play.',[Q],1],
 ['She remembered when and where he went home.',[Q],1],
 ['I want to know where and when the children will play games.',[Q],1],
 ['The students know where and when to visit me.',[T],1],
 ['We will remember when and where to give him a gift.',[T],1],
 ['They know when and where they can help us.',[Q],1],
 ['I know when and where you are happy.',[Q],1],
 ['He knows where and when he can go and where she can go.',[Q,Q],1],
 ['They know when we work and where we work.',[Q,Q],0],
 ['I know when and where she can meet me and my teacher knows where and when to bring a new book to the children.',[Q,T],2]
];
test('0918 · coordinate wh adverbs share one predicate, not two nominal clauses',()=>{
 for(const [text,kinds,pairs] of questions){
  const {analysis:a,tokens}=parse(text);
  assert.equal(a.credit.grade,'FULL',text);
  assert.deepEqual(libraryTargetEvidence(a).map(n=>n.kind),kinds,text);
  assert.equal(a.embeddedQuestions.length,kinds.length,text);
  assert.equal(new Set(a.embeddedQuestions.map(q=>q.predicateHeadCardId)).size,kinds.length,text);
  assert.equal(a.embeddedQuestions.filter(q=>q.whCardIds.length===2).length,pairs,text);
  assert.deepEqual(a.embeddedQuestions.flatMap(q=>q.whCardIds),
   tokens.filter(t=>['where','when'].includes(t.surface)).map(t=>t.cardInstanceId),text);
  const shared=tokens.filter((t,i)=>t.surface==='and'&&['when','where'].includes(tokens[i-1]?.surface));
  for(const linker of shared){
   const id=linker.cardInstanceId;
   assert.equal(a.resolvedTokenRoles.find(r=>r.cardInstanceId===id).role,'PHRASE_CONNECTOR',text);
   assert.deepEqual(a.grammarHits.filter(h=>h.connectorCardIds?.includes(id)).map(h=>h.tag),['LINK.PHRASE'],text);
  }
  assert.equal(a.coverage.consumedCardIds.length,tokens.length,text);
  assert.ok(a.diagnostics.candidateCount<a.diagnostics.limits.candidates,text);
  assert.ok(a.diagnostics.workUnits<a.diagnostics.limits.work,text);
 }
 assert.equal(parse(questions.at(-1)[0]).tokens.length,24);
});

const predicate=[
 'The teacher makes them like homework.',
 'The dog made us like the park.',
 'We will make him like the new story.',
 'You often make the students like games.',
 'I help them like the book.',
 'We saw her like the story.',
 'He wants me to like his idea.',
 'I know that the teacher makes us like books.'
];
test('0918 · prefer a licensed bare action over optional PP attachment in auto mode',()=>{
 for(const text of [...predicate,'She looks like the teacher.','He is like my friend.']){
  const {analysis:a,tokens}=parse(text);
  const t=tokens.find(t=>t.selectionId==='form.like.auto');
  assert.equal(a.credit.grade,'FULL',text);
  const pos=a.resolvedTokenRoles.find(r=>r.cardInstanceId===t.cardInstanceId).selectedPos;
  assert.equal(pos,predicate.includes(text)?'VERB':'PREPOSITION',text);
  assert.equal(a.mainFrameId==='frame.svoc',predicate.includes(text)&&!text.includes(' that '),text);
 }
});

test('0918 · malformed clauses and locked non-base forms are never full answers',()=>{
 for(const text of [
  'I remember the time we wanted a book it.',
  'She remembers the day they.',
  'We know the day when they needed.',
  'He knows when and where his teacher.',
  'He knows when and where will they go.',
  'They know when and where to give.',
  'She makes they like games.',
  'He makes me likes the dog.',
  'They know where and when the teacher play.',
  'We remember the day the teacher gave me a dog it.'
 ]){
  const {analysis:a}=parse(text);
  assert.notEqual(a.credit.grade,'FULL',text);
  assert.deepEqual(libraryTargetEvidence(a),[],text);
 }
});

test('0918 · locative WH infinitives and selected bare predicates fill only their own slot',()=>{
 for(const text of ['We know when and where to be.','He knows where and when to be.','I know where to be.']){
  const {analysis:a}=parse(text);
  assert.equal(a.credit.grade,'FULL',text);
  assert.deepEqual(libraryTargetEvidence(a).map(n=>n.kind),[T],text);
 }
 for(const text of ['She likes the books she makes them like.','I like the story they made me read.',
  'I like the game you watched them play.','We remember the gift you helped him buy.']){
  const {analysis:a}=parse(text);
  assert.equal(a.credit.grade,'FULL',text);
  assert.deepEqual(a.relativeClauses.map(r=>r.relativeRole),['OBJECT'],text);
  assert.equal(a.nonfinitePhrases.filter(n=>n.gapRole==='OBJECT').length,1,text);
 }
 for(const text of ['I know when to be.','I know when and where to need.',
  'We know when and where to was.','I like the game she watched us play it.',
  'I like the story he made me write it.','I like the story they made him go.']){
  const {analysis:a}=parse(text);
  assert.notEqual(a.credit.grade,'FULL',text);
  assert.equal(a.relativeClauses?.filter(r=>r.bonusEligible).length??0,0,text);
  assert.deepEqual(libraryTargetEvidence(a),[],text);
 }
});

const runeCount=(r,id)=>r.scoreTimeline.filter(e=>e.phase==='RUNES'&&e.sourceId==='rune.'+id).length;
for(const d of [1,2])test('0918 · accepted roles reach the right creature, score and record D'+d,()=>{
 const time=attack(d,37,temporal[2],{runes:['relative']});
 assert.equal(time.credit.grade,'FULL');
 assert.equal(runeCount(time,'relative'),1);
 const shield=time.relativeSealResult.bossStateAfter;
 assert.equal(shield.unlocked,false);
 assert.equal(shield.unlockWitness,null);
 assert.deepEqual(shield.roleEvidence,d===1?{}:undefined);
 const {resolution:q,controller}=attack(d,42,questions[3][0],{returnController:true});
 assert.equal(q.credit.grade,'FULL');
 assert.deepEqual(libraryTargetEvidence(q.analysis).map(n=>n.kind),[T]);
 assert.equal(q.scoreTimeline.filter(e=>e.phase==='REGION'&&e.sourceId==='stage.09').length,1);
 const turn=controller.getState().combat.libraryTurnEnds.at(-1);
 assert.equal(turn.suppressed,true);
 assert.equal(turn.actualHeal,0);
 assert.equal(turn.evidenceIds.length,1);
 const neutral=attack(d,1,questions[3][0]);
 assert.deepEqual(neutral.analysis.embeddedQuestions,q.analysis.embeddedQuestions);

 const play=(text,i,mode,runes=['svoc'])=>attack(d,1,text,{selections:{[i]:'form.like.'+mode},runes});
 const auto=play(predicate[0],4,'auto');
 const manual=play(predicate[0],4,'present');
 const prep=play(predicate[0],4,'preposition');
 assert.equal(manual.credit.grade,'FULL');
 assert.equal(auto.finalPower,manual.finalPower);
 assert.equal(runeCount(auto,'svoc'),1);
 assert.equal(runeCount(prep,'svoc'),0);
 assert.equal(prep.analysis.mainFrameId,'frame.svo');
 assert.equal(auto.analysis.mainFrameId,play(predicate[0],4,'auto',[]).analysis.mainFrameId);
 for(const [r,form,pos] of [[auto,'auto','VERB'],[manual,'present','VERB'],[prep,'preposition','PREPOSITION']]){
  const record=learningRecord(r), token=record.sentenceSnapshot.orderedTokens[4];
  assert.equal(token.selectionId,'form.like.'+form);
  assert.equal(record.lexicalUses.find(x=>x.cardInstanceId===token.cardInstanceId).selectedPos,pos);
 }
 const inner=play(predicate.at(-1),7,'auto');
 assert.equal(inner.credit.grade,'FULL');
 assert.equal(inner.analysis.mainFrameId,'frame.svo');
 assert.equal(runeCount(inner,'svoc'),0);
});

test('0918 · earlier receipts retain their historical readings',()=>{
 assert.equal(parse(temporal[2],grading0917).analysis.credit.grade,'ZERO');
 assert.equal(parse(questions[3][0],grading0917).analysis.credit.grade,'ZERO');
 assert.equal(parse(predicate[0],grading0917).analysis.mainFrameId,'frame.svo');
});
