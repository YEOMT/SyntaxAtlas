// Physical copies, repeated lemmas, one comma, all three slots and the full 24-word tray.
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {buildScoreCrescendoPlan} from '../src/engine/scoreCrescendo.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {verdict} from '../src/engine/verdict.js';

const text='Reading a story written by a smiling teacher, the smiling student reading a book sees a running dog and a smiling child playing games.';
const heads=[0,3,6,9,11,16,20,22];
for(const difficulty of [1,2])for(const level of [1,2,3]){
 const r=attack(difficulty,17,text,{
  runes:['moonstone','unrealPresent','pinkDiamond'],
  inspectEdit(c){c._state.runes.instances.moonstone.level=level;}
 });
 const tokens=r.sentenceSnapshot.orderedTokens;
 assert.equal(new Set(tokens.map(t=>t.cardInstanceId)).size,24);
 assert.deepEqual(r.sentenceSnapshot.punctuation.map(p=>p.gapIndex),[8]);
 assert.equal(r.analysis.credit.grade,'FULL');
 const slots=r.scoreTimeline.filter(e=>e.sourceType==='RUNE');
 assert.deepEqual(slots.map(e=>e.runeInstanceId),[...Array(8).fill('moonstone'),'unrealPresent','pinkDiamond']);
 const plan=buildScoreCrescendoPlan(r);
 for(const [i,n] of heads.entries()){
  const e=slots[i],cue=plan[r.scoreTimeline.indexOf(e)];
  assert.deepEqual([cue.repeatIndex,cue.repeatTotal],[i+1,8]);
  assert.equal(e.runeOrdinal,i+1);
  assert.equal(e.runeCount,8);
  assert.equal(e.after,Math.floor(e.before*(i<2?[130,150,170]:[110,115,120])[level-1]/100));
  assert.deepEqual(e.highlightCardIds,[tokens[n].cardInstanceId]);
  if(i)assert.equal(e.before,slots[i-1].after);
 }
 const saved=learningRecord(r),copy=verdict(saved);
 assert.deepEqual(copy.participles.map(p=>p.position-1).sort((a,b)=>a-b),heads);
 assert.ok(copy.participles.every(p=>p.valid&&p.target));
 assert.equal(saved.finalPower,r.finalPower);
 if(difficulty===1&&level===3)assert.equal(r.finalPower,83244);
 console.log(difficulty,level,r.finalPower,r.actualHpLoss,r.overkill);
}
