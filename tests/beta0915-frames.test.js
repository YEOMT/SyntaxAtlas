import test from 'node:test';
import assert from 'node:assert/strict';
import {gradingRegistry as registry, grading0911} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';

function analyze(text,harborTarget=false){
 const snapshot=snapshotFromText(text,{registry});
 assert.ok(snapshot.orderedTokens.every(t=>t.cardDefId),text);
 const result=analyzeSentence({...snapshot,harborTarget},registry);
 assert.notEqual(result.status,'UNSUPPORTED',text);
 return {result,tokens:snapshot.orderedTokens};
}
function valid(text,frame,harbor=false){
 const {result,tokens}=analyze(text,harbor);
 assert.equal(result.credit?.grade,'FULL',text);
 assert.equal(result.status,'VALID',text);
 assert.equal(result.clauses.find(c=>c.role==='MAIN')?.internalFrameId,'frame.'+frame,text);
 assert.deepEqual(new Set(result.coverage.consumedCardIds),new Set(tokens.map(t=>t.cardInstanceId)),text);
 return result;
}

test('0.9.15 • independent probes for each new binding, including homographs and embedded contexts',()=>{
 for(const [text,frame] of [
  ['When I was a child, I remembered clearly','sv'],['Can she see?','sv'],
  ['They looked carefully','sv'],['The students noticed quickly','sv'],
  ['My friends visited often','sv'],['The students will accept','sv'],
  ['The children planned for the game','sv'],['They plan on reading the story','sv'],
  ['She had allowed him the chance','svoo'],['The students allow reading books','svo.gerund'],
  ['We allow them to go','svoc.to'],['She ran the school','svo'],['The game goes bad','svc.adj'],
  ['He found me a new picture','svoo'],['The teachers make good friends','svc.np'],
  ['We know the teachers to be kind','svoc.to'],
  ['They see me as their teacher','svoc.np'],['She pictured her friend as a teacher','svoc.np'],
  ['She pictured me working','svoc.ing'],['I want him playing the game','svoc.ing'],
  ['She liked him quickly reading the book','svo.gerund'],['They dreamed of home','sv']
 ])valid(text,frame);
 const previous=analyzeSentence(snapshotFromText('I remember deeply',{registry:grading0911}),grading0911);
 assert.notEqual(previous.credit?.grade,'FULL');
});

test('0.9.15 • no blanket object omission, transfer frame, bare count noun or adjective',()=>{
 for(const text of ['They remember us a game','He visits us a book','She pictured him a teacher',
  'The book goes kind','They dream of book','She allows him run','They allow to play',
  'The students lend','They go the game','He runs a teacher','We know him reading',
  'I like him run','They want him run','They can reading the book','They allow him to reading the book']){
  const {result}=analyze(text);
  assert.notEqual(result.credit?.grade,'FULL',text);
 }
});

test('0.9.15 • modifier and licensed internal object belong to exactly one gerund phrase',()=>{
 const rows=[
  ['Quickly solving a problem gives her a chance','svoo','SUBJECT',0,1,4],
  ['She liked him quickly reading the book','svo.gerund','OBJECT',3,4,7],
  ['I think that she enjoys slowly reading the book','svo.content','OBJECT',5,6,9],
  ['My friend helped us by carefully reading the story','svo','PREPOSITION_OBJECT',5,6,9],
  ['Our plan was carefully helping the children','svc.np','SUBJECT_COMPLEMENT',3,4,7],
  ['My dream is slowly improving my skill','svc.np','SUBJECT_COMPLEMENT',3,4,7],
 ];
 for(const [text,frame,role,start,head,end] of rows){
  const result=valid(text,frame);
  const ids=result.coverage.consumedCardIds;
  const [hit,...others]=result.grammarHits.filter(h=>h.tag==='CLAUSE.GERUND');
  assert.equal(others.length,0,text);
  assert.equal(hit?.function,role,text);
  assert.equal(hit.headCardId,ids[head],text);
  assert.deepEqual(hit.cardIds,ids.slice(start,end),text);
  assert.equal(result.grammarHits.filter(h=>h.tag==='MODIFIER.ADVERB'&&h.cardIds.includes(ids[start])).length,1,text);
  assert.ok(!result.grammarHits.some(h=>['TIME.PROGRESSIVE','PARTICIPLE.PRESENT'].includes(h.tag)),text);
 }
 for(const [text,frame] of [
  ['My friend was carefully reading a story','svo'],
  ['The students want him quickly solving a problem','svoc.ing'],
  ['She saw him carefully reading a book','svoc.ing'],
  ['Reading a book, he is happy','svc.adj']
 ])assert.ok(!valid(text,frame).grammarHits.some(h=>h.tag==='CLAUSE.GERUND'),text);
});

test('0.9.15 • a shared gerund object owns both coordinated activities beyond the PP',()=>{
 for(const text of ['She liked going to school and working','They enjoy living in the room and reading books']){
  const result=valid(text,'svo.gerund');
  const gerunds=result.nonfinitePhrases.filter(n=>n.interpretation==='GERUND');
  assert.ok(gerunds.every(n=>n.function==='OBJECT'),text);
  assert.ok(gerunds.some(n=>n.cardIds.includes(result.coverage.consumedCardIds.at(-1))),text);
 }
 const plural=valid('Reading a book and running are important','svc.adj');
 assert.equal(plural.nonfinitePhrases.filter(n=>n.function==='SUBJECT').length,2);
 for(const [text,issue] of [
  ['Helping she is important','PRONOUN_CASE'],
  ['Reading the story are important','SUBJECT_VERB_AGREEMENT']
 ]){
  const {result}=analyze(text);
  assert.equal(result.credit.grade,'MINOR',text);
  assert.deepEqual(result.issues.map(i=>i.code),[issue],text);
  assert.equal(result.nonfinitePhrases[0]?.function,'SUBJECT',text);
 }
});

test('0.9.15 • harbor changes only a proved ambiguous matrix pair, never a child clause',()=>{
 const text='She found me a good teacher';
 for(const harbor of [false,true]){
  const result=valid(text,harbor?'svoo':'svoc.np',harbor);
  const choice=result.interpretation;
  assert.deepEqual(choice.objectRanges,[[2,3],[3,6]]);
  assert.equal(choice.selected,harbor?'SVOO':'SVOC');
  assert.equal(choice.alternative,harbor?'SVOC':'SVOO');
  assert.equal(choice.context,harbor?'HARBOR':'GENERAL');
  assert.equal(result.grammarHits.filter(h=>h.tag==='FRAME.SVOC'||h.tag==='FRAME.SVOO').length,1);
  for(const [sentence,frame] of [
   ['I made him a friend','svoc.np'],['My friend makes the children teachers','svoc.np'],
   ['She makes the gift a book','svoc.np'],['The teacher makes them a new game','svoo']
  ])assert.equal(valid(sentence,frame,harbor).interpretation.alternative,null,sentence);
  const embedded=valid('I think that she found me a good teacher','svo.content',harbor);
  assert.equal(embedded.interpretation,undefined);
  assert.ok(embedded.clauses.some(c=>c.internalFrameId==='frame.svoc.np'));
 }
});
