// Assigned cards, actual submission and boss evaluation. No save files or network.
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';

const cases=[
 ['I have a dream that I will become a teacher','NOMINAL'],
 ['I have a dream that I remember','RELATIVE','OBJECT'],
 ['I have a dream that makes me happy','RELATIVE','SUBJECT']
];
for(const battle of [17,32,37,42,47]){
 for(const [text,role,gap] of cases){
  const r=attack(1,battle,text,{runes:['svoc','svo','adverbs']});
  const {analysis:a,bossStateAfter:boss}=r;
  const events=r.scoreTimeline.map(e=>e.sourceId);
  assert.equal(a.credit.grade,'FULL');
  assert.deepEqual(a.clauses.map(c=>c.role),['MAIN',role]);
  assert.deepEqual(a.hits.map(h=>h.tag).filter(t=>t.startsWith('CLAUSE.RELATIVE')),
   gap?['CLAUSE.RELATIVE.'+gap]:[]);
  assert.deepEqual(libraryTargetEvidence(a).map(n=>n.kind),gap?[]:['NOMINAL_THAT']);
  assert.deepEqual(r.scoreTimeline.filter(e=>e.sourceType==='RUNE').map(e=>e.sourceId),['rune.svo']);
  if(battle===17)assert.equal(boss.active,false);
  if(battle===32)assert.ok(events.includes('boss.emberScale.reduce'));
  if(battle===37)assert.equal(boss.unlocked,false);
  if(battle===42)assert.equal(events.includes('stage.09'),!gap);
  if(battle===47){
   assert.equal(boss.rememberedFrame,'SVO');
   assert.deepEqual(boss.threads,{PARTICIPIAL:null,COUNTERFACTUAL:null});
  }
  console.log('PASS',battle,gap??role,r.finalPower);
 }
}
