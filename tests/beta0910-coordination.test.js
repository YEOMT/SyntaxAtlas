import test from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {grading098} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';

// Generated outside the package corpus. Controllers submit every physical form.
const predicates=[],relatives=[];
for(const [subject,singular] of [['My teacher',true],['The students',false],['We',false],['She',true]]){
 const [be,help,wrong,like]=singular?['is','helps','help','likes']:['are','help','helps','liked'];
 const vp=(tail,finite=2,error=null)=>predicates.push({text:subject+' '+tail+'.',finite,error});
 vp(be+' ready but usually '+help+' us');
 vp('can play games and will help my friend');
 vp('will smile and can work with me');
 vp('can write stories but '+like+' books');
 vp('can work and often play games',1);
 vp('worked at school but sometimes '+help+' the teacher');
 vp(be+' happy and usually '+wrong+' us',2,'SUBJECT_VERB_AGREEMENT');
 vp('can play games and can writes stories',2,'AUXILIARY_FORM_REQUIRED');
 vp('worked at school and will gave us a book',2,'AUXILIARY_FORM_REQUIRED');
}
for(const [head,singular] of [['a teacher',true],['my friends',false],['the students',false],['a student',true]]){
 const [help,like,wrong,be]=singular?['helps','likes','help','is']:['help','like','helps','are'];
 const np=(tail,roles,error=null)=>relatives.push({text:'We know '+head+' '+tail+'.',roles,error});
 np('who '+like+' games and who '+help+' us','SS');
 np('who my friend likes and that we admire','OO');
 np('that you admire but who usually '+help+' us','OS');
 np('who '+help+' us and that my teacher likes','SO');
 np('who '+like+' stories and often '+help+' us','S');
 const subject=head[0].toUpperCase()+head.slice(1);
 relatives.push({text:subject+' who '+help+' us and who we like '+be+' kind.',roles:'SO'});
 np('who '+like+' games and who '+wrong+' me','SS','SUBJECT_VERB_AGREEMENT');
 np('who '+help+' us but who we like them',null,'DUPLICATE_OBJECT');
 np('who '+help+' us and who can writes books','SS','AUXILIARY_FORM_REQUIRED');
}
for(const noun of ['picture','book','story']){
 relatives.push({text:'They like the '+noun+' which my teacher likes and that is good.',roles:'OS'});
 relatives.push({text:'The '+noun+' that I like and which we need is good.',roles:'OO'});
}
relatives.push({text:'They know the school where we work and where you play.',roles:'AA'});
relatives.push({text:'We remember the day when she worked and when they played.',roles:'AA'});

const all=predicates.concat(relatives);
assert.equal(new Set(all.map(c=>c.text.toLowerCase())).size,all.length);

function submit(difficulty,battle,{text,error}){
 const zero=error==='DUPLICATE_OBJECT';
 const r=attack(difficulty,battle,text,{expectedZero:zero});
 const a=r.analysis,tokens=r.sentenceSnapshot.orderedTokens;
 assert.ok(tokens.length<=24&&tokens.every(t=>t.cardDefId&&t.selectionId),text);
 assert.equal(new Set(tokens.map(t=>t.cardInstanceId)).size,tokens.length);
 assert.equal(a.credit.grade,zero?'ZERO':error?'MINOR':'FULL',text);
 assert.deepEqual(a.issues.map(i=>i.code),error?[error]:[],text);
 if(!zero){
  const ids=tokens.map(t=>t.cardInstanceId);
  assert.deepEqual(a.coverage.consumedCardIds,ids,text);
  assert.deepEqual(a.resolvedTokenRoles.map(t=>t.cardInstanceId).sort(),ids.sort(),text);
 }
 return r;
}

for(const difficulty of [1,2]){
 test('0910 G3 · 24 shared subjects and 12 incorrect peers · difficulty '+difficulty,()=>{
  for(const row of predicates){
   const r=submit(difficulty,17,row),a=r.analysis;
   assert.equal(a.clauses.length,1,row.text);
   assert.equal(a.verbPhrases.length,2,row.text);
   assert.equal(a.clauses[0].finiteVerbCardIds.length,row.finite,row.text);
   assert.ok(!a.grammarHits.some(h=>h.tag==='LINK.CLAUSE'),row.text);
   assert.equal(r.runeEvidence['rune.clauseLink'].eligible,false,row.text);
   assert.ok(!r.scoreTimeline.some(e=>e.phase==='REGION'),row.text);
   if(!row.error){
    assert.equal(r.bossStateAfter.active,difficulty===2,row.text);
    assert.equal(a.grammarHits.filter(h=>h.tag==='LINK.PHRASE').length,1,row.text);
    const adverbs=a.resolvedTokenRoles.filter(t=>t.role==='ADVERB');
    const hits=a.grammarHits.filter(h=>h.tag==='MODIFIER.ADVERB');
    assert.deepEqual(hits.map(h=>h.headCardId),adverbs.map(t=>t.cardInstanceId),row.text);
   }
  }
 });
 test('0910 G4 · 32 shared antecedents and 12 incorrect peers · difficulty '+difficulty,()=>{
  for(const row of relatives){
   const r=submit(difficulty,37,row),a=r.analysis;
   const rows=a.relativeClauses??[];
   assert.equal(rows.map(rel=>rel.relativeRole[0]).join(''),row.roles??'',row.text);
   assert.equal(!!r.bossStateAfter?.unlocked,['SO','OS'].includes(row.roles),row.text);
   if(!row.roles)continue;
   assert.equal(rows.filter(rel=>rel.bonusEligible).length,rows.length-Number(!!row.error),row.text);
   assert.equal(r.scoreTimeline.filter(e=>e.phase==='REGION').length,1,row.text);
   if(rows.length===2){
    const [first,second]=rows;
    assert.equal(first.antecedentHeadCardId,second.antecedentHeadCardId,row.text);
    assert.equal(first.antecedentNodeId,second.antecedentNodeId,row.text);
    assert.notEqual(first.childClauseId,second.childClauseId,row.text);
    assert.notEqual(first.markerCardId,second.markerCardId,row.text);
    assert.ok(first.cardIds.every(id=>!second.cardIds.includes(id)),row.text);
   }
   if(!row.error){
    assert.equal(r.runeEvidence['rune.clauseLink'].count,rows.length===2?2:0,row.text);
    assert.equal(r.runeEvidence['rune.relative'].eligible,true,row.text);
   }
  }
 });
}

test('0910 peer grammar does not rewrite 098 submissions',()=>{
 for(const text of [predicates[0].text,relatives[0].text]){
  const a=analyzeSentence(snapshotFromText(text,{registry:grading098}),grading098);
  assert.equal(a.credit.grade,'ZERO',text);
 }
});

test('0910 · a shared auxiliary can end before the final finite peer',()=>{
 for(const d of [1,2]){
  for(const text of ['He will read and write and plays games.','They are helping me and playing games and can write stories.']){
   const r=submit(d,17,{text});
   assert.deepEqual(r.analysis.verbPhrases.map(v=>!!v.finiteCardId),[true,false,true]);
   assert.equal(r.analysis.clauses.length,1);
   assert.equal(r.bossStateAfter.active,d===2);
  }
  const r=submit(d,37,{text:'I like the school where we work and in which we play.'});
  assert.deepEqual(r.analysis.relativeClauses.map(c=>c.relativeRole),['ADVERBIAL','OBJECT']);
  assert.equal(r.analysis.relativeClauses[1].objectRole,'PREPOSITION_OBJECT');
  assert.equal(r.bossStateAfter.unlocked,false);
 }
});
