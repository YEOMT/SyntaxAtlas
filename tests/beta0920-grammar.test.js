import assert from 'node:assert/strict';
import test from 'node:test';
import {gradingRegistry as registry,grading0918,makeToken} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {attack} from './helpers/attack098.js';
import {rows} from './beta0920-grammar-cases.js';

function assess(sentence,language,forms){
 const input=snapshotFromText(sentence,{registry:language});
 assert.ok(input.orderedTokens.every(t=>t.cardDefId&&t.selectionId),sentence);
 if(forms)input.orderedTokens=input.orderedTokens.map((t,i)=>makeToken(t.cardInstanceId,t.cardDefId,
  forms[i]?'form.'+forms[i]:t.selectionId,i,language,true));
 const before=structuredClone(input);
 const a=analyzeSentence(input,language);
 assert.deepEqual(input,before);
 assert.ok(a.credit,sentence+' '+a.status);
 return a;
}

for(const [group,...examples] of rows)test('0920 · three complete and two local errors · '+group,()=>{
 for(const [i,entry] of examples.entries()){
  const [text,forms={}]=Array.isArray(entry)?entry:[entry];
  const expected=i<3?'FULL':'MINOR';
  for(const choices of [undefined,forms]){
   const a=assess(text,registry,choices);
   assert.equal(a.credit.grade,expected,text);
   assert.equal(a.issues.length,i<3?0:1,text);
   if(i>=3){
    assert.ok(a.issues[0].cardIds.length&&a.issues[0].messageKo,text);
    continue;
   }
   const has=tag=>a.grammarHits.some(h=>h.validity==='VALID'&&h.tag===tag);
   if(group.startsWith('gerund'))assert.ok(has('CLAUSE.GERUND'),text);
   if(group==='passive')assert.ok(has('VOICE.PASSIVE'),text);
   if(group==='dative')assert.ok(has('FRAME.SVOO'),text);
   if(group==='causative / perception')assert.ok(has('FRAME.SVOC'),text);
   if(group==='progressive')assert.ok(has('TIME.PROGRESSIVE')&&!has('CLAUSE.GERUND'),text);
   if(group==='obligation')assert.ok(!has('TIME.PERFECT')&&!has('CLAUSE.INFINITIVE'),text);
   if(group==='unreal')assert.ok(has('CORRIDOR.UNREAL_PRESENT')||has('CORRIDOR.UNREAL_PAST'),text);
   if(group==='relative')assert.ok(has('CLAUSE.RELATIVE.SUBJECT')||has('CLAUSE.RELATIVE.OBJECT'),text);
  }
 }
});

test('0920 · competing readings retain only the selected role',()=>{
 const activity=assess('Reading stories makes children happy.',registry);
 const noun=assess('Reading stories make children happy.',registry);
 assert.equal(noun.credit.grade,'FULL');
 assert.ok(noun.grammarHits.some(h=>h.tag==='PARTICIPLE.PRESENT'));
 assert.ok(!noun.grammarHits.some(h=>h.tag==='CLAUSE.GERUND'));
 assert.ok(activity.grammarHits.some(h=>h.tag==='CLAUSE.GERUND'));
 const content=assess('The child reads books and her friend write stories.',registry);
 assert.equal(content.credit.grade,'FULL');
 assert.equal(content.clauses[0].internalFrameId,'frame.svo.content');
 assert.ok(content.grammarHits.some(h=>h.linkRole==='PHRASE_COORDINATION'));
});

test('0920 · exact spelling does not transfer a passive, tense or frame to the wrong choice',()=>{
 for(const [sentence,i,lemma,target] of [
  ['The game was played by us.',3,'play','pp'],
  ['The book has been finished.',4,'finish','pp'],
  ['The student was helped by my teacher.',3,'help','pp'],
  ['We will read a book.',2,'read','present'],
  ['She likes to read a story.',3,'read','present'],
  ['They had to read books.',3,'read','present'],
  ['My friend makes me read books.',4,'read','present']
 ]){
  const old=assess(sentence,grading0918,{[i]:lemma+'.past'});
  const now=assess(sentence,registry,{[i]:lemma+'.past'});
  assert.equal(old.credit.grade,'MINOR',sentence);
  assert.equal(now.credit.grade,'MINOR',sentence);
  assert.equal(now.issues.length,1);
  const [issue]=now.issues;
  assert.equal(issue.expectedFormId,'form.'+lemma+'.'+target,sentence);
  assert.equal(issue.position,i);
  assert.match(issue.messageKo,target==='pp'?/철자는 같아요.*과거분사/:/철자는 같아요.*원형/);
  assert.ok(!now.grammarHits.some(h=>h.tag==='VOICE.PASSIVE'&&h.validity==='VALID'));
  const corrected=assess(sentence,registry,{[i]:lemma+'.'+target});
  assert.equal(corrected.credit.grade,'FULL',sentence);
  if(target==='pp')assert.ok(corrected.grammarHits.some(h=>h.tag==='VOICE.PASSIVE'));
 }
 // No BE + passive correction where the active verb still needs its object.
 assert.match(assess('I was played games.',registry,{2:'play.past'}).issues[0].messageKo,/playing/);
});

test('0920 · a fixed p.p. sharing a present form needs the entire sentence to work',()=>{
 for(const [text,i,lemma] of [['I run.',1,'run'],['They often come home.',2,'come'],
  ['The children become happy.',2,'become'],['My friends run and we read books.',2,'run'],
  ['If they run, I will help them.',2,'run']]){
  const forms={[i]:lemma+'.pp'};
  assert.equal(assess(text,grading0918,forms).credit.grade,'ZERO');
  const a=assess(text,registry,forms);
  assert.equal(a.credit.grade,'MINOR');
  assert.deepEqual(a.issues.map(x=>x.code),['FINITE_PRESENT_REQUIRED']);
  assert.equal(a.issues[0].expectedFormId,'form.'+lemma+'.present');
  assert.ok(!a.grammarHits.some(h=>h.cardIds.includes('fixture.'+i)));
  assert.equal(assess(text,registry,{[i]:lemma+'.present'}).credit.grade,'FULL');
 }
 for(const [text,i] of [['A run.',1],['The book the teacher run.',4]])
  assert.equal(assess(text,registry,{[i]:'run.pp'}).credit.grade,'ZERO');
 const r=attack(1,1,'They come home.',{runes:['past','presentPerfect','passive'],selections:{1:'form.come.pp'}});
 assert.ok(r.finalPower>0);
 assert.equal(r.preRuneScore,r.postRuneScore);
 const p=createPractice(learningRecord(r));
 assert.equal(p.check().analysis.credit.grade,'MINOR');
 assert.ok(p.setForm(p.state.slots[1].cardInstanceId,'form.come.present'));
 assert.equal(p.check().analysis.credit.grade,'FULL');
 assert.equal(r.sentenceSnapshot.orderedTokens[1].selectionId,'form.come.pp');
});
