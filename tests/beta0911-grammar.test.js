import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {attack} from './helpers/attack098.js';
import {grading0910,gradingRegistry as registry} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';

const cases=readFileSync(new URL('fixtures/beta0911.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1).map(line=>line.split('\t'));
assert.equal(new Set(cases.map(t=>t[3])).size,50);
for(const d of [1,2])test('0911 · 50 independent physical submissions D'+d,()=>{
 for(const [id,battle,goal,text,,,position] of cases){
  const r=attack(d,+battle,text);
  const a=r.analysis, tokens=r.sentenceSnapshot.orderedTokens;
  assert.equal(r.sentenceSnapshot.gradingPolicy,'grading.0923.v1');
  assert.equal(new Set(tokens.map(t=>t.cardInstanceId)).size,tokens.length);
  if(goal==='EMBED_ERROR'){
   assert.ok(['MINOR','LOCAL'].includes(a.credit.grade),id);
   assert.deepEqual(a.issues.map(i=>i.code),['INFINITIVE_BASE_REQUIRED'],id);
   assert.equal(a.issues[0].position,+position-1,id);
   assert.deepEqual(a.issues[0].cardIds,[tokens[position-1].cardInstanceId],id);
   assert.equal(r.turnEndReceipt.suppressed,false,id);
   assert.ok(!r.scoreTimeline.some(e=>['stage.09','CLAUSE.INFINITIVE'].includes(e.sourceId)),id);
   assert.ok(a.credit.examples.length,id);
   for(const ex of a.credit.examples)assert.equal(analyzeSentence(snapshotFromText(ex,{registry}),registry).credit.grade,'FULL',id);
  }else{
   assert.equal(a.credit.grade,'FULL',id);
   assert.deepEqual(a.issues,[],id);
   if(goal==='NOM'){
    assert.equal(r.turnEndReceipt.suppressed,true,id);
    assert.equal(r.scoreTimeline.filter(e=>e.sourceId==='stage.09').length,1,id);
   }
  }
 }
});

for(const d of [1,2]){
 test('0911 · infinitive rune and the library use the same physical scope D'+d,()=>{
  for(const [text,triggers,region] of [
   ['It is important to read books and write stories.',1,1],
   ['It is important to read books and to write stories.',1,1],
   ['It is important to read books and writes stories.',0,0],
   ['It is important to read books and to writes stories.',0,0],
   ['It is important to read books and to.',0,0],
   ['It is important to read books and and to write stories.',0,0],
   ['It is important to read books and to give.',0,0],
   ['She wants to reads books and to write stories.',1,0]
  ]){
   const r=attack(d,42,text,{runes:['infinitive'],inspectEdit(c){
    const state=c.getState();
    const s=snapshotFromText(text,{registry});
    const a=analyzeSentence(s,registry);
    assert.deepEqual(analyzeSentence(s,registry),a);
    assert.deepEqual(c.getState(),state);
    assert.equal(c.dispatch({type:'SUBMIT',displayedCards:[]}).ok,false);
    assert.deepEqual(c.getState(),state);
   }});
   const count=key=>r.scoreTimeline.filter(e=>e.sourceId===key).length;
   assert.equal(count('rune.infinitive'),triggers,text);
   assert.equal(count('stage.09'),region,text);
   assert.equal(r.turnEndReceipt.suppressed,!!region,text);
   if(!region){
    assert.equal(r.analysis.issues.length,1,text);
    assert.ok(!['FULL','ZERO'].includes(r.analysis.credit.grade),text);
   }
   if(region)assert.deepEqual(r.analysis.nonfinitePhrases[0].cardIds,r.sentenceSnapshot.orderedTokens.slice(3).map(t=>t.cardInstanceId));
  }
 });
 test('0911 · perfect adjunct with selected gerund releases only its own thread D'+d,()=>{
  for(const tail of ['reading the book','writing the story','solving the problem']){
   const r=attack(d,47,'Having finished '+tail+', he went home.',{runes:['gerund'],selections:{1:'form.finish.pp'}});
   assert.equal(r.analysis.credit.grade,'FULL');
   assert.ok(r.bossStateAfter.threads.PARTICIPIAL);
   assert.equal(r.bossStateAfter.threads.COUNTERFACTUAL,null);
   for(const tag of ['rune.gerund','stage.10','CLAUSE.PARTICIPIAL.ACTIVE'])
    assert.equal(r.scoreTimeline.filter(e=>e.sourceId===tag).length,1);
  }
 });
}
test('0911 · historical policy stays reproducible',()=>{
 const text='It is important to read books and writes stories.';
 for(const [rules,grade] of [[grading0910,'FULL'],[registry,'MINOR']]){
  const analysis=analyzeSentence(snapshotFromText(text,{registry:rules}),rules);
  assert.equal(analysis.credit.policy,rules.gradingPolicy);
  assert.equal(analysis.credit.grade,grade);
 }
});
