import assert from 'node:assert/strict';
import test from 'node:test';
import {gradingRegistry,grading0910} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {verdict} from '../src/engine/verdict.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {attack} from './helpers/attack098.js';

const record=(text,registry=gradingRegistry)=>{
 const sentenceSnapshot=snapshotFromText(text,{registry});
 return learningRecord({sentenceSnapshot,analysis:analyzeSentence(sentenceSnapshot,registry),actualHpLoss:0,finalPower:0});
};
const grade=session=>session.check().analysis.credit?.grade;
const id=(s,i)=>s.state.slots[i].cardInstanceId;

test('P01–02 separate current practice from an old FULL and ZERO',()=>{
 const original=record('It is important to read books and writes stories.',grading0910);
 const json=JSON.stringify(original);
 assert.equal(original.credit.grade,'FULL');
 const p=createPractice(original);
 assert.equal(grade(p),'MINOR');
 assert.equal(p.check().analysis.issues[0].position,7);
 assert.equal(verdict(original).gradingPolicy,'grading.0910.v1');
 assert.equal(verdict(original,p.result).gradingPolicy,'grading.0911.v1');
 assert.ok(p.setForm(id(p,7),'form.write.present'));
 assert.equal(p.result,null);
 assert.equal(grade(p),'FULL');
 assert.equal(JSON.stringify(original),json);
 const zero=record('It is important to read books and to write stories.',grading0910);
 assert.equal(grade(createPractice(zero)),'FULL');
 assert.equal(zero.credit.grade,'ZERO');
 assert.equal(zero.finalPower,0);
});

test('P03–04 practice cannot score, spend, earn, alter a turn or mutate the next draw',()=>{
 for(const [sentence,change] of [
  ['I give a book him',p=>p.move(id(p,4),2)],
  ['She wants to reads books',p=>p.setForm(id(p,3),'form.read.present')]
 ]){
  const {resolution:r,controller:c}=attack(1,42,sentence,{returnController:true});
  const original=learningRecord(r);
  assert.equal(original.practiceContext.battleNumber,42);
  const current=()=>structuredClone([r,original,c.getProfile(),c.getState()]);
  const before=current();
  const p=createPractice(original);
  assert.notEqual(grade(p),'FULL');
  assert.ok(change(p));
  assert.equal(grade(p),'FULL');
  assert.equal(p.check(),p.check());
  assert.equal(p.check().analysis.credit.score,undefined);
  assert.ok(p.undo());
  assert.equal(p.edited,false);
  assert.ok(change(p));assert.ok(p.reset());
  assert.equal(p.edited,false);
  assert.deepEqual(current(),before);
  const twin=attack(1,42,sentence,{returnController:true}).controller;
  for(const x of [c,twin])assert.ok(x.dispatch({type:'PREPARE'}).ok);
  const draw=x=>x.getState().combat.handIds.map(id=>x.getState().cardInstances[id].cardDefId);
  assert.deepEqual(draw(c),draw(twin));
 }
});

test('P05–07 temporary identities, comma boundaries and homographs survive reorder and reset',()=>{
 const p=createPractice(record('She is reading a book that I wrote.'));
 const before=structuredClone(p.state);
 assert.ok(p.move(id(p,2),3));assert.ok(p.move(id(p,1),4));
 assert.ok(p.reset());assert.deepEqual(p.state,before);
 const q=createPractice(record('Seeing you, I help you.'));
 const one=id(q,1),two=id(q,4);
 assert.notEqual(one,two);
 for(const i of [0,3,5]){
  assert.ok(q.setComma(i));
  assert.deepEqual(q.check().sentenceSnapshot.punctuation,[{kind:'COMMA',gapIndex:i}]);
 }
 q.remove(two);q.restore(two,1);assert.equal(id(q,2),one);assert.equal(id(q,1),two);
 q.reset();
 while(q.state.slots.length)q.remove(id(q,0));
 assert.equal(q.check(),null);
 assert.equal(q.state.bank.length,5);
 assert.equal(q.state.anchor,undefined);
 const h=createPractice(record('Having finished reading the book, he went home.'));
 assert.equal(grade(h),'FULL');
 assert.ok(!h.result.analysis.grammarHits.some(g=>g.tag.includes('UNREAL')));
 const like=createPractice(record('I like you.'));
 for(const form of ['form.like.preposition','form.like.present','form.like.auto']){
  like.setForm(id(like,1),form);assert.equal(like.check().sentenceSnapshot.orderedTokens[1].selectionId,form);
 }
 const read=createPractice(record('I read books and you read books.'));
 for(const form of ['form.read.pp','form.read.present','form.read.past']){
  read.setForm(id(read,1),form);
  const t=read.check().sentenceSnapshot.orderedTokens;
  assert.equal(t[1].selectionId,form);assert.equal(t[1].fixedTense,true);assert.equal(t[5].fixedTense,undefined);
 }
});

test('P08/17 unknown cards or a transcript without forms are read only',()=>{
 const r=record('I like you.');
 assert.equal(createPractice({sentence:'I like you.'}),null);
 assert.equal(verdict(r).stageId,null);
 assert.equal(verdict(r).appVersion,null);
 r.sentenceSnapshot.orderedTokens[0].cardDefId='card.obsolete';
 assert.equal(createPractice(r),null);
 assert.equal(verdict(r),null);
});

test('P09,16 24-word ceiling and repeated long reviews never modify the controller',()=>{
 const {controller:c,resolution:r}=attack(1,42,'I give him a book and she gives me a book and you smile',{returnController:true});
 const original=JSON.stringify([c.getState(),c.getProfile()]);
 const p=createPractice(learningRecord(r));
 for(let i=0;i<4;i++){
  assert.equal(grade(p),'FULL');
  p.remove(id(p,0));p.check();p.reset();
 }
 assert.equal(JSON.stringify([c.getState(),c.getProfile()]),original);
 const huge=record('I walk.');
 huge.sentenceSnapshot.orderedTokens=Array.from({length:24},()=>huge.sentenceSnapshot.orderedTokens[0]);
 assert.equal(createPractice(huge).state.slots.length,24);
 huge.sentenceSnapshot.orderedTokens.push(huge.sentenceSnapshot.orderedTokens[0]);
 assert.equal(createPractice(huge),null);
});

test('one proven helper only, after explicit request and only when available',()=>{
 const r=learningRecord(attack(1,42,'She was made work',{selections:{2:'form.make.pp'}}));
 const p=createPractice(r);
 assert.equal(p.check().offer.word,'to');
 assert.equal(p.state.slots.length,4);
 assert.ok(p.addSupport());
 assert.equal(grade(p),'FULL');
 assert.equal(p.addSupport(),false);
 p.remove(id(p,3));assert.equal(p.check().offer,undefined);
 assert.equal(createPractice({...r,practiceContext:null}).check().offer,undefined);
});

test('P11–12 verdict is reconstructible and never echoes untrusted fields or transient ids',()=>{
 const name='student-id@example.test',r=record('Seeing you, I help you.');
 const v=verdict(r);
 assert.equal(v.sentence,'Seeing you, I help you.');
 Object.assign(r,{name,seed:name,attackId:name,recordId:name,feedbackKo:name,grammarHits:[name],practiceContext:{appVersion:name,difficulty:name,stageId:name}});
 r.sentenceSnapshot.orderedTokens[3].cardInstanceId=name;
 r.sentenceSnapshot.orderedTokens[3].surface=name;
 r.issues=[{code:'PRONOUN_CASE',cardIds:[name],messageKo:name},{code:name}];
 const result=verdict(r);
 assert.equal(JSON.stringify(result).includes(name),false);
 assert.deepEqual(result.tokens,v.tokens);
 assert.deepEqual(result.punctuation,v.punctuation);
 assert.deepEqual(result.issues,[{code:'PRONOUN_CASE',positions:[4]}]);
 const practice=verdict(r,createPractice(r).check());
 assert.deepEqual(practice.tokens,result.tokens);
 assert.deepEqual(practice.punctuation,result.punctuation);
 assert.equal('suppressed' in practice,false);
 assert.equal('regionCount' in practice,false);
});
