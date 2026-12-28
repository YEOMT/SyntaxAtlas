import test from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';

function analyze(text){
 const snapshot=snapshotFromText(text,{registry,prefix:'fixture'});
 assert.ok(snapshot.orderedTokens.every(t=>t.cardDefId),text);
 return analyzeSentence(snapshot,registry);
}
const gerunds=a=>a.grammarHits.filter(h=>h.tag==='CLAUSE.GERUND');

for(const d of [1,2])test('0.9.16 D'+d+' coordinated objects keep local GERUND evidence and trigger the rune once',()=>{
 for(const [text,frame,evidence] of [
  ['I enjoy music and solving a problem.','svo',['solving a problem']],
  ['I like music and reading books.','svo',['reading books']],
  ['I enjoy running and books.','svo',['running']],
  ['I like music or running.','svo',['running']],
  ['I find running and music useful.','svoc',['running']],
  ['I find music and reading a story interesting.','svoc',['reading a story']],
  ['I enjoyed him helping me and her helping you.','svo',['helping me','helping you']],
  ['I remember him playing games and her reading a story.','svo',['playing games','reading a story']]
 ]){
  const r=attack(d,42,text,{runes:['gerund','svoc','svoo']});
  const a=r.analysis,main=a.clauses.find(c=>c.id===a.mainClauseId);
  assert.equal(r.credit.grade,'FULL',text);
  assert.equal(a.mainFrameId,'frame.'+frame,text);
  const link=a.grammarHits.find(h=>h.tag==='LINK.PHRASE'&&h.scopeNodeId===main.objectNodeId);
  assert.equal(link?.validity,'VALID',text);
  assert.deepEqual(gerunds(a).map(h=>{
   assert.equal(h.function,'OBJECT',text);
   assert.equal(h.validity,'VALID',text);
   assert.ok(h.cardIds.every(id=>link.cardIds.includes(id)),text);
   return r.sentenceSnapshot.orderedTokens.filter(t=>h.cardIds.includes(t.cardInstanceId)).map(t=>t.surface).join(' ');
  }),evidence,text);
  assert.deepEqual(r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),
   frame==='svoc'?['rune.gerund','rune.svoc']:['rune.gerund'],text);
 }
});

test('0916 · a new nominative owns the missing copula, a valid actor stays in the coordinated object',()=>{
 for(const d of [1,2]){
  const runes=['gerund','svoc','svoo'];
  const clean=attack(d,1,'She likes books',{runes});
  const incomplete=attack(d,1,'She likes books and I writing a story',{runes});
  assert.equal(incomplete.credit.grade,'LOCAL');
  assert.equal(incomplete.credit.floor,clean.preRuneScore);
  assert.deepEqual(incomplete.analysis.issues.map(i=>i.code),['MISSING_COPULA']);
  assert.deepEqual(gerunds(incomplete.analysis),[]);
  assert.ok(!incomplete.scoreTimeline.some(e=>e.phase==='RUNES'));
  const object=attack(d,1,'She likes books and my writing a story',{runes});
  assert.equal(object.credit.grade,'FULL');
  assert.deepEqual(gerunds(object.analysis).map(h=>h.function),['OBJECT']);
 }
});

test('0.9.16 mixed coordination respects object licensing, complements, modifiers and local errors',()=>{
 for(const text of ['I enjoy solving and music.','I enjoy a book and solving.',
  'I find music and solving a problem.','I play music and solving a problem.']){
  const a=analyze(text);
  assert.equal(a.credit.grade,'ZERO',text);
  assert.equal(gerunds(a).length,0,text);
 }
 for(const [text,code] of [['I like music and helping she.','PRONOUN_CASE'],
  ['I like music and solving problem.','DETERMINER_REQUIRED']]){
  const a=analyze(text);
  assert.equal(a.credit.grade,'MINOR',text);
  assert.deepEqual(a.issues.map(i=>i.code),[code],text);
 }
 for(const text of ['I like books and the running student.','I like music and she plays games.']){
  const a=analyze(text);
  assert.equal(a.credit.grade,'FULL',text);
  assert.equal(gerunds(a).length,0,text);
 }
 const shared=analyze('I like reading books and playing games.');
 assert.equal(shared.credit.grade,'FULL');
 assert.equal(gerunds(shared).length,1);
 assert.equal(gerunds(shared)[0].cardIds.length,5);
});
