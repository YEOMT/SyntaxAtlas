import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {attack} from './helpers/attack098.js';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';

const source=new URL('./fixtures/beta0910-student.tsv',import.meta.url);
const rows=readFileSync(source,'utf8').trim().split(/\r?\n/).slice(1).map(line=>{
 const [id,battle,expected,text,forms,family]=line.split('\t');
 const selections={},cardChoices={};
 for(const pair of forms.split(' ').filter(Boolean)){
  const [n,form]=pair.split('=');
  selections[n-1]='form.'+form;
  if(form==='well.comparative')cardChoices[n-1]='card.well';
 }
 return {id,battle:Number(battle),expected,text,selections,cardChoices,family};
});
const parse=text=>analyzeSentence(snapshotFromText(text,{registry}),registry);
const issueGroups={
 ARTICLE_COUNTABILITY_MISMATCH:'Complement-14',
 DETERMINER_REQUIRED:'Complement-16 Complement-17',
 UNFINISHED_CLAUSE:'Complement-15 Cross-15 Cross-16 Ambiguity-8 Ambiguity-10',
 GERUND_REQUIRED:'Verb-11 Verb-12 Selection-11 Selection-18 Selection-21 Cross-10',
 MISSING_COPULA:'Local-1 Local-2 Local-3 Local-4 Local-5 Local-6 Cross-12',
 MANNER_ADVERB_REQUIRED:'Local-10 Local-11 Local-12',
 SUBJECT_VERB_AGREEMENT:'Cross-5 Cross-6 Number-25 Ambiguity-25 Number-27',
 DETERMINER_NUMBER_AGREEMENT:'Number-1 Number-2 Number-3 Number-4 Number-5 Number-6 Number-7 Number-8 Number-9 Number-10 Number-11 Number-12 Number-26 Number-27',
 AUXILIARY_FORM_REQUIRED:'Person-1 Person-2 Person-3 Person-4 Person-5 Ambiguity-7',
 PASSIVE_TO_REQUIRED:'Person-6 Person-7 Person-8 Person-9 Person-10 Cross-11 Ambiguity-13',
 BARE_COMPLEMENT_REQUIRED:'Selection-1 Selection-2 Selection-3 Selection-4 Selection-5 Selection-22 Cross-20 Ambiguity-3 Ambiguity-4',
 MISSING_INFINITIVE_TO:'Selection-12 Selection-13 Selection-19'
};
const desiredRoles={
 'Verb-13':'NOUN','Verb-14':'NOUN VERB ADVERB','Verb-16':'VERB NOUN','Verb-19':'VERB PREPOSITION',
 'Verb-22':'VERB','Verb-23':'VERB','Verb-24':'VERB VERB','Verb-25':'VERB',
 'Selection-6':'NOUN','Selection-14':'ADJECTIVE NOUN','Selection-15':'NOUN',
 'Cross-1':'NOUN','Cross-7':'VERB ADVERB',
 'Number-18':'VERB NOUN','Number-19':'NOUN VERB','Number-20':'VERB','Number-21':'NOUN',
 'Number-22':'VERB VERB ADVERB','Number-23':'VERB VERB'
};

function verify({id,battle,expected,text,selections,cardChoices},difficulty){
 const r=attack(difficulty,battle,text,{selections,cardChoices,expectedZero:expected==='ZERO',
  runes:['svoo','svoc','passive']});
 const a=r.analysis,ts=r.sentenceSnapshot.orderedTokens,ids=new Set(ts.map(t=>t.cardInstanceId));
 const tags=a.grammarHits.map(h=>h.tag),events=r.scoreTimeline.map(e=>e.sourceId);
 assert.equal(ids.size,ts.length);
 assert.ok(a.grammarHits.every(h=>h.cardIds.every(cid=>ids.has(cid))));
 if(expected==='ZERO'){
  assert.equal(a.credit.grade,'ZERO');
  assert.equal(r.actualHpLoss,0);
  return;
 }
 const issues=expected==='TRANSFER'?['DATIVE_ORDER']:Object.keys(issueGroups).filter(code=>issueGroups[code].split(' ').includes(id));
 assert.deepEqual(a.issues.map(i=>i.code).sort(),issues.sort());
 if(['PART','TRANSFER','EMBED_ERROR','NOT_FULL'].includes(expected)){
  assert.ok(issues.length);
  const fragment=issues.includes('UNFINISHED_CLAUSE');
  const local=['GERUND_REQUIRED','PASSIVE_TO_REQUIRED','BARE_COMPLEMENT_REQUIRED','MISSING_INFINITIVE_TO','MISSING_COPULA'];
  assert.equal(a.credit.grade,fragment?'FRAGMENT':issues.length>1||local.includes(issues[0])?'LOCAL':'MINOR');
  for(const i of a.issues){
   assert.ok(i.messageKo&&i.cardIds.length&&i.cardIds.every(cid=>ids.has(cid)));
   assert.equal(i.displayPosition,i.position+1);
  }
  if(!fragment)assert.ok(a.credit.examples.length,'missing correction');
  for(const line of a.credit.examples)assert.equal(parse(line).credit.grade,'FULL',line);
  if(issues.some(i=>local.includes(i)||i==='MANNER_ADVERB_REQUIRED')){
   assert.ok(!events.some(k=>['rune.svoo','rune.svoc','rune.passive'].includes(k)));
   assert.ok(!tags.some(k=>['VOICE.PASSIVE','FRAME.SVOC','CLAUSE.INFINITIVE','CLAUSE.GERUND'].includes(k)));
  }
  if(expected==='EMBED_ERROR'){
   assert.equal(r.turnEndReceipt.suppressed,false);
   assert.equal(a.credit.clauses[0].grade,'FULL');
   assert.equal(a.credit.clauses.find(c=>c.role==='CONTENT_OBJECT').grade,'LOCAL');
   assert.ok(!r.scoreTimeline.some(e=>e.phase==='REGION'));
  }
 }else{
  assert.equal(a.credit.grade,'FULL');
  if(desiredRoles[id])assert.equal(a.resolvedTokenRoles.map(t=>t.selectedPos).filter(Boolean).join(' '),desiredRoles[id]);
 }
 if(battle===7){
  const ok=expected==='SVOO_OK';
  assert.equal(tags.includes('FRAME.SVOO'),ok);
  assert.equal(events.includes('rune.svoo'),ok);
  assert.equal(r.scoreTimeline.filter(e=>e.phase==='REGION').length,Number(ok));
  assert.equal(r.bossStateAfter.active,!ok);
 }
 if(['Verb-21','Verb-22','Verb-23','Verb-24','Verb-25'].includes(id)){
  assert.ok(a.clauses.some(c=>c.internalFrameId==='frame.svoc.bare'));
  assert.ok(!a.clauses.some(c=>c.internalFrameId==='frame.svoo'));
  assert.ok(tags.includes('CONSTRUCTION.CAUSATIVE'));
 }
 if(id==='Ambiguity-14')assert.equal(events.filter(k=>k==='rune.passive').length,1);
 if(id==='Verb-22')assert.equal(events.filter(k=>k==='rune.svoc').length,1);
}

assert.equal(new Set(rows.map(r=>r.text)).size,216);
for(const difficulty of [1,2])for(const family of new Set(rows.map(r=>r.family))){
 test('0910 student review · '+family+' D'+difficulty,()=>{
  const errors=[];
  for(const row of rows.filter(r=>r.family===family)){
   try{verify(row,difficulty);}catch(error){errors.push(row.id+' '+row.text+' '+error.message);}
  }
  assert.deepEqual(errors,[]);
 });
}

test('0910 a degree modifier does not hide an action, take over a noun or manufacture a perception bonus',()=>{
 for(const text of ['I like very hard work.','I need help very quickly.','They finished work very quickly.',
  'She wants to work very hard.','We enjoy working too hard.','I enjoy her work.']){
  assert.equal(parse(text).credit.grade,'FULL',text);
 }
 for(const [text,code] of [
  ['I enjoy work very hard.','GERUND_REQUIRED'],['She wants work too hard.','MISSING_INFINITIVE_TO'],
  ['I know that he enjoys work very hard.','GERUND_REQUIRED'],['I saw him to work very hard.','BARE_COMPLEMENT_REQUIRED']
 ]){
  const a=parse(text);
  assert.equal(a.credit.grade,'LOCAL',text);
  assert.deepEqual(a.issues.map(x=>x.code),[code]);
  assert.ok(a.credit.examples.length);
  for(const line of a.credit.examples)assert.equal(parse(line).credit.grade,'FULL',line);
 }
 const text='I watched her work.';
 assert.equal(parse('I watched her work very hard.').mainFrameId,'frame.svoc');
 for(const [choice,action] of [['form.she.object',true],['form.she.possessive',false]]){
  const r=attack(1,42,text,{selections:{2:choice},runes:['svoc']});
  assert.equal(r.analysis.credit.grade,'FULL');
  assert.equal(r.analysis.mainFrameId,action?'frame.svoc':'frame.svo');
  assert.equal(r.scoreTimeline.some(e=>e.sourceId==='rune.svoc'),action);
 }
});

test('0910 implicit homographs do not borrow a modifier or a hidden tense',()=>{
 for(const [text,code] of [
  ['I enjoy read books.','GERUND_REQUIRED'],['She wants read stories.','MISSING_INFINITIVE_TO'],
  ['He is read stories.','AUXILIARY_FORM_REQUIRED'],['I watched my friend to read.','BARE_COMPLEMENT_REQUIRED']
 ]){
  const a=parse(text);
  assert.deepEqual(a.issues.map(i=>i.code),[code],text);
  assert.ok(!a.grammarHits.some(h=>h.tag==='PARTICIPLE.PAST'));
 }
 assert.ok(parse('I have read stories.').grammarHits.some(h=>h.tag==='TIME.PERFECT'));
});
