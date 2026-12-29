import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {assignedWaterways,assignSentence} from './helpers/waterways-state.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {grading0917,gradingRegistry} from '../src/data/language/index.js';
import {validateRelativeSealReceipt} from '../src/engine/dualRelativeSeal.js';

const cases=[
 ['We need books','they like games'],
 ['She helped the student','I like the new book'],
 ['I like music','she enjoys books'],
 ['They play games','we need help'],
 ['I like the teacher','the students know him'],
 ['He needs money','the teacher likes games'],
];
const procs=r=>r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId);
const relative=r=>r.analysis.relativeClauses.filter(row=>row.validity==='VALID'&&row.bonusEligible);
const grade=(text,registry)=>analyzeSentence(snapshotFromText(text,{registry}),registry);

for(const d of [1,2]){
 test('0918 · D'+d+' · a missing connector only costs the boundary, with or without equipment',()=>{
  for(const [left,right] of cases){
   const raw=left+' '+right,correct=left+' and '+right;
   const joined=attack(d,37,correct,{runes:['relative']});
   const r=attack(d,37,raw,{runes:['relative']});
   const bare=attack(d,37,raw);
   assert.equal(joined.credit.grade,'FULL',correct);
   assert.equal(r.credit.grade,'MINOR',raw);
   assert.equal(r.finalPower,bare.finalPower,raw);
   assert.ok(r.finalPower>0&&r.finalPower<=joined.finalPower,raw);
   const gap=left.split(' ').length;
   assert.deepEqual(r.analysis.issues.map(i=>[i.code,i.gap,i.expected]),[['CLAUSE_CONNECTOR_REQUIRED',gap,'and']],raw);
   assert.deepEqual(r.analysis.credit.examples,[correct+'.']);
   assert.match(r.analysis.issues[0].messageKo,/사이에 and/);
   assert.deepEqual(r.analysis.coverage.unlicensedCardIds,[]);
   assert.deepEqual(r.analysis.credit.clauses.map(c=>c.grade),['FULL','MINOR']);
   assert.equal(r.analysis.nodes.some(n=>n.cardIds.includes(null)),false);
   assert.equal(r.analysis.grammarHits.some(h=>/RELATIVE|LINK\.CLAUSE/.test(h.tag)),false);
   assert.deepEqual(procs(r),[]);
   assert.equal(r.scoreTimeline.some(e=>e.phase==='REGION'),false);
   assert.equal(r.runeEvidence['rune.relative'].eligible,false);
   assert.equal(r.runeEvidence['rune.clauseLink'].eligible,false);
   assert.deepEqual(r.bossStateAfter.roleEvidence??{},{});
   assert.equal(r.bossStateAfter.unlocked,false);
  }
 });

 test('0918 · D'+d+' · original independent evidence survives, a repaired relative cannot score',()=>{
  const independent=attack(d,37,'The book I read is good she reads books',{runes:['relative']});
  assert.equal(independent.credit.grade,'MINOR');
  assert.deepEqual(relative(independent).map(x=>x.relativeRole),['OBJECT']);
  assert.deepEqual(procs(independent),['rune.relative']);
  assert.ok(independent.scoreTimeline.some(e=>e.phase==='REGION'));
  const perfect=attack(d,37,'I enjoy music he has helped you',{selections:{5:'form.help.pp',6:'form.you.object'},runes:['relative','presentPerfect']});
  assert.deepEqual(procs(perfect),['rune.presentPerfect']);
  const broken=attack(d,37,'I like the student who who likes music',{runes:['relative']});
  assert.equal(broken.credit.grade,'MINOR');
  assert.deepEqual(relative(broken),[]);
  assert.deepEqual(procs(broken),[]);
  assert.equal(broken.scoreTimeline.some(e=>e.phase==='REGION'),false);
  assert.deepEqual(broken.bossStateAfter.roleEvidence??{},{});
  assert.equal(broken.bossStateAfter.unlocked,false);
 });
 test('0918 · D'+d+' · rank each side of a missing link as an intact clause',()=>{
  for(const [text,gap] of [['He likes music I remember the time we met',3],['I remember the day we met she likes books',6]]){
   const r=attack(d,37,text,{runes:['relative']});
   assert.equal(r.credit.grade,'MINOR');
   assert.deepEqual(r.analysis.issues.map(i=>[i.code,i.gap]),[['CLAUSE_CONNECTOR_REQUIRED',gap]]);
   assert.deepEqual(relative(r).map(c=>c.relativeRole),['ADVERBIAL']);
   assert.deepEqual(r.bossStateAfter.roleEvidence??{},{});
  }
  const p=attack(d,37,'I like music we have really read books',{selections:{6:'form.read.pp'},runes:['presentPerfect','moonstone']});
  assert.deepEqual(procs(p),['rune.presentPerfect']);
  const like=attack(d,37,'The teacher makes them like homework she likes books',{selections:{4:'form.like.auto'}});
  assert.equal(like.analysis.mainFrameId,'frame.svoc');
 });

 test('0918 · D'+d+' · a run-on cannot complete the guard seal after restore',()=>{
  // Assigned cards test the same combat instance. Normal journeys are replayed separately.
  const c=assignedWaterways({round:4,difficulty:d,version:'0.14.0'});
  assert.equal(c.getState().config.difficulty,d);
  const restore=()=>{
   const state=JSON.parse(JSON.stringify(c.getState()));
   assert.ok(validateRelativeSealReceipt(state));
   const result=c.dispatch({type:'RESUME_RUN',state});
   assert.ok(result.ok,result.message);
   assert.deepEqual(c.getState(),state);
   return state.combat.enemyState.bossMechanic;
  };
  const submit=text=>{
   assignSentence(c,text);
   const r=c.dispatch({type:'SUBMIT'});
   assert.ok(r.ok,r.message);
   const cmd={type:'FINISH_PRESENTATION',attackId:r.resolution.attackId};
   assert.equal(c.dispatch({type:'SUBMIT'}).ok,false);
   assert.equal(c.dispatch(cmd).ok,true);
   const prior=c.getState();
   assert.equal(c.dispatch(cmd).ok,false);
   assert.deepEqual(c.getState(),prior);
   return r.resolution.bossStateAfter;
  };
  const first=submit('I see the student who runs');
  const initial=restore();
  if(d===1)assert.equal(initial.roleEvidence.SUBJECT.attackId,first.appliedAttackIds[0]);
  const rejected=submit('I play games she likes books');
  assert.deepEqual(rejected.roleEvidence,initial.roleEvidence);
  assert.equal(rejected.unlocked,false);
  assert.deepEqual(restore(),rejected);
  const valid=submit('I see the book they read');
  assert.equal(valid.unlocked,d===1);
  if(d===2)assert.ok(submit('A dog that likes me sees a child I know').unlocked);
  assert.ok(validateRelativeSealReceipt(c.getState()));
 });
}
test('0918 · omitted relatives do not absorb a result clause across punctuation',()=>{
 for(const s of ['Had she time, they would have met us','I remember the time, they played games']){
  const a=grade(s,gradingRegistry);
  assert.notEqual(a.credit.grade,'FULL',s);
  assert.equal(a.grammarHits.some(h=>h.tag.startsWith('CLAUSE.RELATIVE.')||h.tag.startsWith('CORRIDOR.UNREAL')),false);
 }
 const inverted=grade('Had she had time, they would have met us',gradingRegistry);
 assert.equal(inverted.credit.grade,'FULL');
 assert.ok(inverted.grammarHits.some(h=>h.tag==='CORRIDOR.UNREAL_PAST'));
 const withRelative=grade('If I remember the day we met, I will be happy',gradingRegistry);
 assert.equal(withRelative.credit.grade,'FULL');
 assert.deepEqual(withRelative.relativeClauses.map(r=>r.relativeRole),['ADVERBIAL']);
});

test('0918 · authentic omitted object, old evidence, and explicit duplicate remain distinct',()=>{
 const prior=grade('I like music I like books',grading0917);
 assert.ok(prior.relativeClauses.some(x=>x.relativeRole==='OBJECT'&&x.bonusEligible));
 const actual=grade('I like the book they read',gradingRegistry);
 assert.equal(actual.credit.grade,'FULL');
 assert.equal(actual.relativeClauses[0].relativeRole,'OBJECT');
 for(const input of ['I like the book that you read it','I like music and he','I like music, he likes books']){
  const invalid=grade(input,gradingRegistry);
  assert.notEqual(invalid.credit.grade,'FULL',input);
  assert.equal(invalid.relativeClauses?.some(r=>r.bonusEligible)??false,false);
 }
});
