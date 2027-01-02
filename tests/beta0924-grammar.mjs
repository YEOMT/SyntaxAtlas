// Focused controller audit. No replacement registry or text-only grading.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {gradingRegistry as r,formsForCard} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {attack} from './helpers/attack098.js';
import {resolveDualRelativeSeal} from '../src/engine/dualRelativeSeal.js';

const forms=new Set(r.cards.filter(c=>c.runtimeReady).flatMap(c=>formsForCard(c,{registry:r}))
 .filter(x=>x.id.endsWith('.ing')).map(x=>x.surface));
assert.equal(forms.size,63);
const args={
 being:'happy',having:'a book',doing:'work',liking:'a game',wanting:'a book',needing:'help',
 making:'a plan',giving:'me a book',seeing:'a friend',feeling:'happy',becoming:'a student',
 taking:'a book',keeping:'a book',finding:'a book',showing:'me a book',creating:'a story',
 sending:'me a book',picturing:'a dream',saying:'that I run',enjoying:'a game',allowing:'me to run',
 solving:'a problem',protecting:'a friend',bringing:'me a book',inviting:'a friend',
 admiring:'a friend',rejecting:'a plan',reducing:'work',expecting:'a gift',reading:'books',
 helping:'a friend',answering:'a question',planning:'a game',knowing:'the answer',finishing:'a book',
 watching:'a game',noticing:'a change',remembering:'a story',writing:'a story',meeting:'a friend',
 teaching:'a student',accepting:'a gift',cleaning:'the school',
 discovering:'a book',lending:'me a book',achieving:'a goal',buying:'a gift',visiting:'a friend'
};
const patterns=[
 ['_ will be useful','SUBJECT'],['_ has been useful','SUBJECT'],['I enjoy _','OBJECT'],
 ['He is good at _','PREPOSITION_OBJECT'],['I find _ useful','OBJECT'],['My hobby is _','SUBJECT_COMPLEMENT'],
 ['_ is important','SUBJECT'],['_ makes me happy','SUBJECT']
];
const focus=['Feeling will be useful','Feeling has been purposes','Feeling has been useful','Feeling deeply will be useful',
 'Feeling helps me','I like feeling','Feeling happy is important','Feeling what people think will be useful',
 'Feeling that he is happy will be useful','Reading books makes me happy','Reading a book that he likes will be useful',
 'I find reading books difficult','My hobby is reading','He is good at writing stories','Giving and taking are important'];
const log={grid:0,focus:0,errors:[],objectOnly:[],seals:[],phrases:[]};
function examine(text,role,group){
 try{
  const snapshot=snapshotFromText(text,{registry:r});
  const a=analyzeSentence(snapshot,r);
  assert.equal(a.credit.grade,'FULL');
  const x=attack(1,22,text,{runes:['gerund','moonstone']});
  const y=x.analysis;
  assert.equal(y.credit.grade,a.credit.grade);
  assert.equal(y.mainFrameId,a.mainFrameId);
  assert.deepEqual(y.hits.map(h=>h.tag),a.hits.map(h=>h.tag));
  assert(y.hits.some(h=>h.tag==='CLAUSE.GERUND'));
  const pos=snapshot.orderedTokens.findIndex(t=>forms.has(t.surface.toLowerCase()));
  const physical=x.sentenceSnapshot.orderedTokens[pos].cardInstanceId;
  assert(y.nonfinitePhrases.some(n=>n.interpretation==='GERUND'&&n.function===role&&n.headCardId===physical));
  assert(x.finalPower>0&&x.actualHpLoss>0);
  assert.deepEqual(x.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),['rune.gerund']);
  log[group]++;
 }catch(e){log.errors.push({text,role,detail:e.message.slice(0,180)});}
}
for(const form of forms){
 const phrase=[form,args[form]].filter(Boolean).join(' ');
 log.phrases.push(phrase);
 for(const [pattern,role] of patterns)examine(pattern.replace('_',phrase),role,'grid');
}
for(const [i,text] of focus.entries())examine(text,({5:'OBJECT',11:'OBJECT',12:'SUBJECT_COMPLEMENT',13:'PREPOSITION_OBJECT'})[i]??'SUBJECT','focus');
// Same 14 HP=1 scenarios as 0.9.23, plus two object-only repetitions per difficulty.
const A='You improved questions that created habits';
const B='The solution that gives them purposes will be valid';
const C='You improved questions that I created';
const D='The solution that you improved will be valid';
const E='A child who runs likes a book I made';
const F='You improved questions that created habits I like';
for(const d of [1,2]){
 const inputs=new Map();
 for (const [text,roles] of [[A,['SUBJECT']],[B,['SUBJECT']],[C,['OBJECT']],[D,['OBJECT']],[E,['SUBJECT','OBJECT']],[F,['SUBJECT','OBJECT']]]){
  const t=attack(d,37,text);
  assert.deepEqual(t.analysis.relativeClauses.map(e=>e.relativeRole),roles);
  assert.equal(t.analysis.credit.grade,'FULL');
  inputs.set(text,t);
 }
 for(const [series,shouldUnlock] of [[[A,B],false],[[B,A],false],[[C,B],d===1],[[B,C],d===1],[[A,D],d===1],[[E],true],[[F],true],[[C,D],false],[[D,C],false]]){
  const enemy={id:'battle-fixture',hp:1,bossMechanic:structuredClone(inputs.get(A).bossStateBefore)};
  const steps=[];
  for(const text of series){
   const t=inputs.get(text);
   const result=resolveDualRelativeSeal(t.analysis,t.preBossScore,enemy,{attackId:'trial-'+steps.length,submittedCards:t.cardScoringSnapshot});
   steps.push({text,roles:t.analysis.relativeClauses.map(e=>e.relativeRole),hp:result.enemyHpAfter,unlocked:result.bossStateAfter.unlocked});
   enemy.bossMechanic=result.bossStateAfter;enemy.hp=result.enemyHpAfter;
  }
  const passed=enemy.bossMechanic.unlocked===shouldUnlock&&enemy.hp===(shouldUnlock?0:1);
  const group=series.every(t=>t===C||t===D)?log.objectOnly:log.seals;
  group.push({difficulty:d,policy:enemy.bossMechanic.relativeRoles,steps,shouldUnlock,passed});
  if(!passed)log.errors.push([d,...series]);
 }
}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(log,null,2));
console.log({grid:log.grid,focus:log.focus,seals:log.seals.filter(x=>x.passed).length,errors:log.errors.length},log.errors.slice(0,3));
assert.equal(log.grid,504);assert.equal(log.focus,15);assert.equal(log.seals.length,14);assert.equal(log.objectOnly.length,4);assert.deepEqual(log.errors,[]);
