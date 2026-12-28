import test from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {verdict} from '../src/engine/verdict.js';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';

const runes=['gerund','svoc','svoo'];
const pulses=r=>r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId);
function submit(d,text,grade,options={}){
 const r=attack(d,1,text,{runes,expectedZero:grade==='ZERO',...options});
 assert.equal(r.analysis.credit.grade,grade,text);
 const row=learningRecord(r);
 assert.equal(verdict(row).grade,grade,text);
 const retry=createPractice(row).check();
 assert.equal(retry.analysis.credit.grade,grade,text);
 assert.deepEqual(retry.analysis.issues.map(i=>i.code),r.analysis.issues.map(i=>i.code),text);
 return r;
}

for(const d of [1,2]){
 test('0916 · relative objects bind once inside real gerund arguments D'+d,()=>{
  for(const text of [
   'I enjoy reading the book that I find interesting',
   'She enjoys reading a story she finds useful',
   'We like playing the game that he made easy',
   'They enjoy reading the book that my friend finds useful',
   'I enjoy reading the books she found very interesting',
   'I like reading books I find useful'
  ]){
   const r=submit(d,text,'FULL'),a=r.analysis;
   assert.equal(a.mainFrameId,'frame.svo',text);
   const rel=a.clauses.find(c=>c.role==='RELATIVE');
   assert.equal(rel.internalFrameId,'frame.svoc.adj',text);
   const inner=a.clauses.find(c=>c.id===rel.parentClauseId);
   assert.ok(inner.objectNodeId,text);
   assert.equal(rel.objectNodeId,inner.objectNodeId,text);
   assert.ok(rel.objectComplementNodeId,text);
   assert.equal(a.relativeClauses.length,1,text);
   assert.deepEqual(a.grammarHits.filter(h=>h.tag==='CLAUSE.GERUND').map(h=>h.cardIds),
    [r.sentenceSnapshot.orderedTokens.slice(2).map(t=>t.cardInstanceId)],text);
   assert.deepEqual(pulses(r),['rune.gerund'],text);
  }
  const wh=submit(d,'She remembers what I find interesting','FULL');
  assert.deepEqual(pulses(wh),[]);
  for(const text of ['I enjoy reading the book that I find it interesting','I enjoy making a plan is','I enjoy my friends to play the']){
   assert.deepEqual(pulses(submit(d,text,'ZERO')),[],text);
  }
 });

 test('0916 · one local mistake, one repair, no credit from a hypothetical activity D'+d,()=>{
  for(const [text,grade,code,at,expected,selections] of [
   ['I enjoy reading books my teacher find useful','MINOR','SUBJECT_VERB_AGREEMENT',6,'finds'],
   ['She enjoy helping her friends','MINOR','SUBJECT_VERB_AGREEMENT',1,'enjoys',{3:'form.she.possessive'}],
   ['I finished making an gift','MINOR','ARTICLE_FORM',3,'a'],
   ['I like reading a books','MINOR','DETERMINER_NUMBER_AGREEMENT',4,'book'],
   ['I make my friend reading a story','MINOR','INFINITIVE_BASE_REQUIRED',4,'read'],
   ['I make the children reading a book','MINOR','INFINITIVE_BASE_REQUIRED',4,'read'],
   ['I enjoy them to play the game','LOCAL','GERUND_REQUIRED',3,'playing'],
   ['She enjoys him play the game','LOCAL','GERUND_REQUIRED',3,'playing'],
   ['We enjoy him to read a book','LOCAL','GERUND_REQUIRED',3,'reading'],
   ['I enjoy them to work','LOCAL','GERUND_REQUIRED',3,'working'],
   ['I enjoy my friend to play a game','LOCAL','GERUND_REQUIRED',4,'playing']
  ]){
   const r=submit(d,text,grade,{selections});
   assert.deepEqual(r.analysis.issues.map(i=>i.code),[code],text);
   const [issue]=r.analysis.issues;
   assert.equal(issue.position,at,text);
   assert.equal(issue.expected,expected,text);
   assert.ok(r.finalPower>0,text);
   if(grade==='LOCAL'){
    assert.deepEqual(pulses(r),[],text);
    assert.deepEqual(r.analysis.grammarHits,[],text);
    assert.deepEqual(r.analysis.nonfinitePhrases??[],[],text);
   }
  }
  for(const text of ['I like my friends to help me','She makes a good teacher','I make my friend read a story',
   'I make a teacher working at school happy','They are reading books','Running dogs are fast']){
   assert.ok(!pulses(submit(d,text,'FULL')).includes('rune.gerund'),text);
  }
 });

 test('0916 · a complete participial modifier does not consume the gift at the harbor D'+d,()=>{
  for(const [text,positions] of [
   ['I make him reading stories',[3]],
   ['She makes me reading stories and playing games',[3,6]],
   ['I make the students reading books and playing games',[4,7]],
   ['I make him reading a book and playing a game',[3,7]],
   ['She makes me read stories and play games',[]]
  ]){
   const r=attack(d,7,text,{runes});
   assert.equal(r.analysis.credit.grade,['FULL','MINOR','LOCAL'][positions.length],text);
   assert.deepEqual(r.analysis.issues.map(i=>i.position).sort((a,b)=>a-b),positions,text);
   assert.equal(r.bossStateAfter.active,true,text);
   assert.deepEqual(pulses(r),['rune.svoc'],text);
  }
  for(const text of ['I make him a reading book','I make the students reading a book a gift','I make the children playing a game a gift',
   'We made the teacher reading books a story','I make the students running at school a gift']){
   const r=attack(d,7,text,{runes});
   assert.equal(r.analysis.credit.grade,'FULL',text);
   assert.equal(r.analysis.mainFrameId,'frame.svoo',text);
   assert.equal(r.bossStateAfter.active,false,text);
   assert.deepEqual(pulses(r),['rune.svoo'],text);
   assert.deepEqual(r.analysis.nonfinitePhrases.map(p=>p.function),['NOUN_MODIFIER'],text);
  }
 });

 test('0916 · possessive and object homographs retain the selected case D'+d,()=>{
  const text='She enjoys helping her friends';
  const wrong=submit(d,text,'MINOR',{selections:{3:'form.she.object'}});
  const [issue]=wrong.analysis.issues;
  assert.deepEqual(wrong.analysis.issues.map(i=>i.code),['PRONOUN_CASE']);
  assert.equal(issue.position,3);
  assert.equal(issue.expectedFormId,'form.she.possessive');
  assert.match(issue.messageKo,/소유격/);
  submit(d,text,'FULL',{selections:{3:issue.expectedFormId}});
  submit(d,'I enjoyed watching her play','FULL',{selections:{3:'form.she.object'}});
 });

 test('0916 · explicit past and participle use the same spelling but different evidence D'+d,()=>{
  for(const [text,i] of [
   ['I have found working with children interesting',2],
   ['He has enjoyed helping his friends',2],
   ['She had finished writing the story',2],
   ['We will have made teaching easy',3]
  ]){
   const snap=snapshotFromText(text,{registry});
   const unlocked=analyzeSentence(snap,registry);
   assert.equal(unlocked.credit?.grade,'FULL',text);
   const token=snap.orderedTokens[i];
   assert.ok(unlocked.formUses.some(f=>f.formCardId===token.cardInstanceId&&f.function==='PERFECT'&&
    f.resolvedMorphology==='PP'&&f.validity==='VALID'),text);
   const forms=registry.lexemeById[token.lexemeId].formIds.map(k=>registry.formById[k]);
   for(const tense of ['PAST','PAST_PARTICIPLE']){
    const match=forms.find(f=>f.surface===token.surface&&f.grammaticalFeatures.tense===tense);
    const pp=tense==='PAST_PARTICIPLE';
    const r=submit(d,text,pp?'FULL':'MINOR',{selections:{[i]:match.id}});
    const {orderedTokens:cards}=r.sentenceSnapshot;
    assert.equal(cards[i].selectionId,match.id);
    assert.equal(cards[i].fixedTense,true);
    assert.deepEqual(r.analysis.issues.map(e=>e.code),pp?[]:['AUXILIARY_FORM_REQUIRED']);
    if(!pp){
     assert.deepEqual(r.analysis.issues[0].cardIds,[cards[i].cardInstanceId]);
     assert.match(r.analysis.issues[0].messageKo,/과거분사/);
    }
    assert.equal(pulses(r).filter(x=>x==='rune.gerund').length,1,text);
   }
  }
 });
}
