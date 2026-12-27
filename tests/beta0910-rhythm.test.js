import test from 'node:test';
import assert from 'node:assert/strict';
import {buildScoreCrescendoPlan} from '../src/engine/scoreCrescendo.js';
import {buildPresentationTimeline,chargeSigil,playAttack} from '../src/engine/presentation.js';
import {AudioManager,scoreVoicePlan} from '../src/services/audio.js';
import {runeFxProfile} from '../src/ui/runeFxProfiles.js';

const receipt=(events,gradingPolicy='grading.0910.v1')=>({
 sentenceSnapshot:{gradingPolicy},scoreTimeline:events,attackId:'chain',enemyHpBefore:3800,
 enemyHpAfter:0,actualHpLoss:3800,finalPower:108601,killed:true,overkill:104801
});
const add=(i,instance='jade')=>({
 phase:'RUNES',sourceType:'RUNE',sourceId:'rune.adverbs',runeInstanceId:instance,eventId:'event.'+i,
 operation:'ADD',operand:80,before:100+80*i,after:180+80*i,runeCount:23,highlightCardIds:['card.'+i],
});
const multiplier=i=>({...add(i),operation:'MULTIPLY',operand:{num:2,den:1},sourceId:'rune.longSentence'});

test('0910 · only residual pierced resistance loses the failure cue, retaining score and dwell',()=>{
 const pierced={phase:'RESISTANCE',breakthrough:'PIERCE',before:562,after:449,operation:'MULTIPLY',percent:20};
 const cue=(e,policy)=>buildScoreCrescendoPlan(receipt([e],policy))[0];
 const current=cue(pierced);
 assert.equal(current.cueKind,'PIERCE');
 assert.equal(current.baseDurationMs,480);
 assert.deepEqual(scoreVoicePlan(pierced,current),[]);
 const complete=cue({...pierced,after:562,breakthrough:'BREAK',percent:0});
 assert.equal(complete.cueKind,'NEUTRAL');
 assert.equal(complete.baseDurationMs,0);
 for(const event of [{...pierced,breakthrough:null},{...pierced,phase:'BOSS'},{...pierced,phase:'ACCURACY',sourceType:'GRAMMAR'}]){
  assert.equal(cue(event).cueKind,'LOSS');
  assert.ok(scoreVoicePlan(event,cue(event)).length);
 }
 assert.equal(cue(pierced,'grading.098.v1').cueKind,'LOSS');
});

test('0910 · only consecutive positive ADDs of the same equipped instance accelerate',()=>{
 const events=[add(1),add(2),add(2),add(3),add(4),add(5),add(6,'other'),multiplier(7),add(8),
  {...add(9),sourceType:'GRAMMAR'},add(10),{...add(11),after:add(11).before},add(12),
  add(13,null),add(14,null)];
 const snapshot=structuredClone(events);
 const plan=buildScoreCrescendoPlan(receipt(events));
 assert.deepEqual(plan.map(c=>c.baseDurationMs),[320,260,0,220,200,200,360,360,360,295,360,0,360,360,360]);
 assert.deepEqual(plan.filter(c=>c.repeatIndex).map(c=>[c.repeatIndex,c.repeatTotal]),[[1,5],[2,5],[3,5],[4,5],[5,5]]);
 assert.deepEqual(buildScoreCrescendoPlan(receipt(events,'grading.098.v1')).slice(0,6).map(c=>c.baseDurationMs),[320,360,0,360,360,360]);
 assert.deepEqual(events,snapshot);
});

test('0910 · single speed scaling, matching flight, tone and display identities through a 6+6 chain',()=>{
 const events=Array.from({length:12},(_,i)=>i<6?{...add(i,'rose'),sourceId:'rune.roseQuartz'}:add(i));
 events.push(multiplier(12),multiplier(13));
 const r=receipt([{phase:'CARD_BASE',before:0,after:100},...events]);
 for(const speed of [1,1.5,2]){
  const plan=buildPresentationTimeline(r,{speed});
  const runes=plan.filter(s=>s.event?.sourceType==='RUNE');
  assert.deepEqual(runes.map(s=>s.duration),[320,260,220,200,200,200,360,260,220,200,200,200,360,360].map(n=>Math.round(n/speed)));
  assert.deepEqual(plan.filter(s=>s.flight).map(s=>s.flight.runeEvent),events);
  for(const step of runes){
   const tones=scoreVoicePlan(step.event,{...step.cue,speed,actualDurationMs:step.duration,runeProfile:runeFxProfile(step.event.sourceId)});
   assert.ok(tones.length&&tones.every(t=>(t.delay+t.duration)*1000<=step.duration-9.99));
  }
 }
});

test('0910 · 100k signature follows power with real HP loss only and cannot extend hit stop',()=>{
 const base=receipt([add(0)]);
 assert.equal(chargeSigil(base),runeFxProfile('rune.adverbs').color);
 for(const [power,loss,shown] of [[99999,1,false],[100000,1,true],[100000,0,false],[108601,3800,true]]){
  const r={...base,finalPower:power,actualHpLoss:loss};
  assert.equal(Boolean(chargeSigil(r)),shown);
  assert.ok(buildPresentationTimeline(r).find(s=>s.kind==='IMPACT').duration<=90);
 }
 assert.equal(chargeSigil(receipt([add(0)],'grading.098.v1')),null);
 const manager=new AudioManager(),played=[];
 manager.playAttackTones=tones=>{played.push(tones);return true;};
 manager.beginAttack('session');
 assert.equal(manager.playChargeEcho('session',225),true);
 assert.equal(manager.playChargeEcho('session',225),false);
 assert.ok(played.length===1&&played[0].every(t=>(t.delay+t.duration)*1000<=215.01));
});

test('0910 · guide stops before first flight, cancellation applies one silent final frame',async()=>{
 const events=[{phase:'CARD_BASE',before:0,after:100},add(0),add(1),add(2)];
 const order=[];
 const r=receipt(events);
 const guide=await playAttack(r,{flyRune:e=>order.push(e.eventId),impact:()=>order.push('hit')},
  {guided:true,lowBudget:true,speed:2,wait:async()=>{},waitForGate:({cueId})=>order.push(cueId)});
 assert.equal(guide.status,'FINISHED');
 assert.deepEqual(order,['T26','event.0','event.1','event.2','T28','hit']);
 for(const reason of ['hidden','aborted']){
  const controller=new AbortController(),hits=[];
  if(reason==='aborted')controller.abort();
  const done=await playAttack(r,{impact:({silent})=>hits.push(silent),flyRune:()=>hits.push('flight')},
   {document:{hidden:reason==='hidden'},signal:controller.signal});
  assert.equal(done.reason,reason);
  assert.deepEqual(hits,[true]);
 }
});
