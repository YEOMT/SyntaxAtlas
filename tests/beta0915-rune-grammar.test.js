import test from 'node:test';
import assert from 'node:assert/strict';
import {gradingRegistry as registry,grading0915,registryForReceipt} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {attack,resume,send,start} from './helpers/starter096.js';

const cases=[
 // Two independent variants for each of X007–009 and X011–014.
 [['gerund','adverbs','progressive'],[
  ['She enjoys quickly solving a problem',['gerund','adverbs'],'OBJECT'],
  ['I remember clearly seeing him',['gerund','adverbs'],'OBJECT'],
  ['I was good at quickly making a plan',['gerund','adverbs'],'PREPOSITION_OBJECT'],
  ['He is good at slowly reading a story',['gerund','adverbs'],'PREPOSITION_OBJECT'],
  ['Her dream is slowly making a game',['gerund','adverbs'],'SUBJECT_COMPLEMENT',{0:'form.she.possessive'}],
  ['Their goal was quickly solving the problem',['gerund','adverbs'],'SUBJECT_COMPLEMENT'],
  ['She is slowly making a game',['progressive','adverbs']],
  ['He was quickly solving the problem',['progressive','adverbs']],
 ]],
 [['gerund','adverbs','svoo'],[
  ['Carefully watching allows her a chance',['gerund','adverbs','svoo'],'SUBJECT'],
  ['Thinking carefully allows us time',['gerund','adverbs','svoo'],'SUBJECT'],
 ]],
 [['gerund','svoo','svoc'],[
  ['Running allows him time',['gerund','svoo'],'SUBJECT'],
  ['Reading allows us a chance',['gerund','svoo'],'SUBJECT'],
  ['The teachers allowed the children time',['svoo']],
  ['The teacher allows them more time',['svoo']],
  ['The teacher found us a book',['svoo']],
  ['He finds the children new books',['svoo']],
  ['They found the game interesting',['svoc']],
  ['We find the book useful',['svoc']],
 ]],
];

for(const difficulty of [1,2])for(const restored of [false,true]){
 test('0915 rune roles · D'+difficulty+(restored?' restored, reverse order':' fresh'),()=>{
  for(const [order,examples] of cases)for(const [text,expected,role,forms={}] of examples){
   const c=start('traveler',{difficulty,seed:'qa-rune-915',vocabularyMode:'FREE'});
   send(c,'START_BATTLE');
   if(restored)resume(c);
   // Assign kit and hand only. Form selection, scoring and settlement use the real commands.
   const s=c.getState(),slots=restored?order.toReversed():order;
   s.runes.orderedInstanceIds=slots.map(key=>{
    const id='qa.'+key;
    s.runes.instances[id]={runeId:'rune.'+key,level:1,instanceId:id};
    return id;
   });
   const {orderedTokens}=snapshotFromText(text,{registry});
   const {handIds,drawIds}=s.combat;
   if(handIds.length<orderedTokens.length)handIds.push(...drawIds.splice(0,orderedTokens.length-handIds.length));
   const sentence=orderedTokens.map(({cardDefId,selectionId},i)=>{
    const id=s.combat.handIds[i];
    assert.ok(id&&cardDefId,text);
    s.cardInstances[id].cardDefId=cardDefId;
    return {cardInstanceId:id,selection:{formId:forms[i]??selectionId}};
   });
   c._state=s;
   const r=attack(c,sentence);
   assert.equal(r.credit?.grade,'FULL',text+' '+r.analysis?.issues?.map(i=>i.code));
   const events=r.scoreTimeline.filter(e=>e.phase==='RUNES');
   assert.deepEqual(events.map(e=>e.sourceId.slice(5)),slots.filter(k=>expected.includes(k)),text);
   assert.ok(events.every(e=>e.highlightCardIds.length&&e.highlightCardIds.every(id=>sentence.some(s=>s.cardInstanceId===id))),text);
   const gerunds=r.analysis.grammarHits.filter(h=>h.tag==='CLAUSE.GERUND');
   assert.deepEqual(gerunds.map(h=>h.function),role?[role]:[],text);
   if(expected.includes('svoo'))assert.equal(r.analysis.mainFrameId,'frame.svoo',text);
   if(expected.includes('svoc'))assert.equal(r.analysis.mainFrameId,'frame.svoc',text);
  }
 });
}

function grade(text,rules=registry){
 return analyzeSentence(snapshotFromText(text,{registry:rules}),rules);
}

test('0915 rune roles · trailing and leading modifiers belong to different predicates',()=>{
 for(const [text,role] of [
  ['I enjoy writing quickly and carefully reading books','OBJECT'],
  ['We enjoy solving problems quickly and carefully helping our friends','OBJECT'],
  ['She is good at reading quickly and slowly solving problems','PREPOSITION_OBJECT'],
 ]){
  const a=grade(text);
  assert.equal(a.credit.grade,'FULL',text);
  const ids=tag=>a.grammarHits.filter(h=>h.tag===tag);
  assert.deepEqual(ids('CLAUSE.GERUND').map(h=>h.function),[role],text);
  assert.equal(new Set(ids('MODIFIER.ADVERB').map(h=>h.headCardId)).size,2,text);
 }
 assert.equal(grade('I enjoy reading quickly and carefully').credit.grade,'FULL');
});

test('0915 rune roles · beneficiary case errors remain local to the selected pronoun',()=>{
 for(const text of ['They allow he a chance','He allows I a chance','She finds he a story','He found they a chance']){
  const a=grade(text);
  assert.equal(a.mainFrameId,'frame.svoo',text);
  assert.equal(a.credit.grade,'MINOR',text);
  assert.deepEqual(a.issues.map(i=>i.code),['PRONOUN_CASE'],text);
 }
 assert.equal(grade('She allows the book a chance').credit.grade,'ZERO');
 assert.equal(grade('She finds the book a gift').mainFrameId,'frame.svoc');
});

test('0915 rune roles · independent activities agree in the plural, no invented comma',()=>{
 for(const [subject,singular,plural] of [
  ['Reading books and writing stories','is important','are important'],
  ['Reading books and writing stories','allows her a chance','allow her a chance'],
  ['Running and reading','is important','are important'],
 ]){
  assert.equal(grade(subject+' '+plural).credit.grade,'FULL',subject);
  const a=grade(subject+' '+singular);
  assert.equal(a.credit.grade,'MINOR',subject);
  assert.deepEqual(a.issues.map(i=>i.code),['SUBJECT_VERB_AGREEMENT'],subject);
  assert.equal(a.grammarHits.filter(h=>h.tag==='CLAUSE.GERUND'&&h.function==='SUBJECT').length,2);
 }
 assert.equal(grade('Reading and writing books is important').credit.grade,'FULL');
});

test('0915 rune roles · replay uses the analysis active before the rune patch',()=>{
 const run=start('traveler').getState();
 const snapshot={gradingPolicy:'grading.0915.v1'};
 const old=registryForReceipt(run,{sentenceSnapshot:snapshot});
 const revised=registryForReceipt(run,{sentenceSnapshot:{...snapshot,runePolicy:'rune.0915.v1'}});
 assert.equal(old.gradingPolicy,grading0915.gradingPolicy);
 assert.equal(revised,grading0915);
 assert.equal(grade('They allow he a chance',revised).credit.grade,'MINOR');
 assert.equal(grade('She finds he a story',revised).mainFrameId,'frame.svoo');
 assert.equal(grade('Running and reading is important',revised).credit.grade,'MINOR');
 assert.equal(old.runePolicy,undefined);
 assert.equal(grade('They allow he a chance',old).credit.grade,'ZERO');
 assert.equal(grade('She finds he a story',old).mainFrameId,'frame.svoc');
 assert.equal(grade('Running and reading is important',old).credit.grade,'FULL');
});
