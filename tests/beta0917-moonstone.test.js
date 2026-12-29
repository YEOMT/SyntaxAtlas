import test from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {runeForVersion} from '../src/data/runes.js';
import {runeDescription,runeUpgrade} from '../src/ui/models.js';
import {grading0916,gradingRegistry} from '../src/data/language/index.js';
import {start} from './helpers/starter096.js';

function check(text,indices,{difficulty=1,battle=17,runes=['moonstone'],grade='FULL',solo=false,level=3}={}){
 const r=attack(difficulty,battle,text,{runes,inspectEdit(c){c._state.runes.instances.moonstone.level=level;}});
 const events=r.scoreTimeline.filter(e=>e.phase==='RUNES');
 const moon=events.filter(e=>e.sourceId==='rune.moonstone');
 assert.equal(r.analysis.credit.grade,grade,text);
 assert.equal(moon.length,indices.length,text);
 assert.deepEqual(moon.map(e=>e.highlightCardIds),indices.map(i=>['fixture.'+i]),text);
 for(const [index,e] of moon.entries()){
  assert.equal(e.operation,'MULTIPLY');
  assert.equal(e.runeOrdinal,index+1);
  assert.equal(e.runeCount,indices.length);
  assert.equal(e.evidenceRefs.length,1);
  const hit=r.analysis.grammarHits.find(h=>h.id===e.evidenceRefs[0]);
  assert.equal(hit.validity,'VALID');
  assert.equal(hit.headCardId,e.highlightCardIds[0]);
  const rate=(solo?[150,190,235]:index>=2?[110,115,120]:[130,150,170])[level-1];
  assert.equal(e.operand.num*100,rate*e.operand.den);
  assert.equal(e.after,Math.floor(e.before*rate/100));
  if(index)assert.equal(e.before,moon[index-1].after);
 }
 return events.map(e=>e.runeInstanceId);
}

for(const difficulty of [1,2]){
 test('0917 Moonstone D'+difficulty+' · each physical head in order, slot reversed, no artificial cap',()=>{
  const text='The smiling student reading a story written by a teacher sees a running dog and a smiling child.';
  for(const level of [1,2,3]){
   check(text,[1,3,6,12,16],{difficulty,level});
   check('I smile, reading a book.',[2],{difficulty,level,solo:true});
  }
  for(const runes of [['moonstone','unrealPresent','pinkDiamond'],['pinkDiamond','unrealPresent','moonstone']]){
   const events=check('Seeing a smiling child, I smile.',[0,2],{difficulty,runes});
   assert.deepEqual(events,runes.flatMap(id=>id==='moonstone'?[id,id]:id==='pinkDiamond'?[]:[id]));
  }
 });
 test('0917 Moonstone D'+difficulty+' · complements, state and activity from region one, protect unrelated valid work',()=>{
  for(const [text,heads,grade] of [
   ['He is gone.',[2]],['I go running.',[2]],['I have seen him running.',[4]],
   ['I saw him running and smiling.',[3,5]],['I am reading a book written by him.',[5]],
   ['I enjoy reading books written by my teacher.',[4]],['He was seen running.',[3]],
   ['I am tired.',[]],['I am reading books.',[]],['I saw he running.',[],'MINOR'],
   ['The smiling child saw they running and smiling.',[1],'MINOR'],
   ['I enjoys reading a book written by him.',[5],'MINOR']
  ])check(text,heads,{difficulty,battle:1,grade});
  const events=check('I enjoy reading books written by my teacher.',[4],{difficulty,runes:['gerund','moonstone']});
  assert.deepEqual(events,['gerund','moonstone']);
 });
}

test('0917 Moonstone · rates and descriptions respect the expedition policy',()=>{
 const run=start('traveler').getState();
 const old=runeForVersion('rune.moonstone',{...run,gradingPolicy:grading0916.gradingPolicy});
 const latest=runeForVersion('rune.moonstone',run);
 assert.equal(run.gradingPolicy,gradingRegistry.gradingPolicy);
 assert.deepEqual(latest.soloValues,old.levelValues);
 assert.equal(old.soloValues,undefined);
 assert.equal(latest.rarity,old.rarity);
 assert.match(runeDescription(latest,3,run),/현재분사·과거분사마다 ×1.70 · 셋째부터 ×1.20/);
 assert.match(runeUpgrade(latest,2,3,run),/×1.50.*×1.15.*×1.90.*×1.70.*×1.20.*×2.35/);
});
