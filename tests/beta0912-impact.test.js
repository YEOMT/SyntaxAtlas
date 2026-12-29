import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AudioManager} from '../src/services/audio.js';
import {leadMs} from '../src/services/cueBank.js';
import {impactProfile,IMPACT_THRESHOLDS,CONTACT_THRESHOLDS} from '../src/engine/impactProfile.js';
import {sentenceCue,impactCues,victoryLine} from '../src/ui/sentenceCelebration.js';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {harbor} from './helpers/harbor095.js';
import {assignSentence,checked} from './helpers/waterways-state.js';

test('0912 only FULL + the real completion award stitches once, never a floor',()=>{
 for(const grade of ['FULL','MINOR','PARTIAL','ZERO']){
  const state={},r={analysis:{credit:{grade}},finalPower:grade==='ZERO'?0:31};
  const marks=['STRUCTURE_BASE','INDEPENDENT_CLAUSE_FLOOR','COMPLETE_SENTENCE','COMPLETE_SENTENCE'].map(sourceId=>
    sentenceCue(r,{phase:'COMPLETE_BONUS',sourceId},{actualDurationMs:280},state));
  assert.equal(marks.filter(m=>m.fullLock).length,grade==='FULL'?1:0);
  if(grade==='FULL')assert.equal(marks[2].lockDelayMs,280*.68);
  assert.equal(marks.filter(m=>m.partialNotice).length,['MINOR','PARTIAL'].includes(grade)?1:0);
  assert.ok(!marks[0].fullLock&&!marks[1].fullLock);
 }
});

test('0912 only the actual victory receipt explains the veil, no repeat or stale advice',()=>{
 const c=harbor({RunController,newProfile,assignSentence,checked,current:true});
 const r=checked(c,{type:'SUBMIT'}).resolution;
 assert.deepEqual([r.finalPower,r.actualHpLoss,r.overkill],[798,620,178]);
 const ids=r.analysis.nodes.filter(n=>n.grammaticalRole?.endsWith('_OBJECT')).map(n=>n.cardIds.length);
 assert.deepEqual(ids,[1,2]);
 checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 const state=c.getState(),before=structuredClone(state);
 assert.equal(victoryLine(state),'I give you a book. · 4형식으로 장막 해제');
 assert.deepEqual(state,before);
 state.stats.lastAttack.bossStateBefore.active=false;
 assert.equal(victoryLine(state),'');
 state.stats.lastAttack.bossStateBefore.active=true;
 state.stats.lastAttack.battleId='old';
 assert.equal(victoryLine(state),'');
});

test('0912 body response follows loss across all boundaries and caps, only lethal excess feeds sparks',()=>{
 for(const [i,n] of IMPACT_THRESHOLDS.entries())for(const d of [-1,0,1]){
  for(const opts of [{},{mobile:true},{mobile:true,shortLandscape:true},{reducedMotion:true},{effectsOff:true}]){
   const power=n+d,base={actualHpLoss:power,finalPower:power,enemyHpBefore:6000};
   const p=impactProfile(base,opts);
   assert.equal(p.tier,i+Number(d>=0));assert.equal(p.bodyTier,CONTACT_THRESHOLDS.filter(v=>power>=v).length);
   assert.ok(p.shake<=(opts.shortLandscape?2:opts.mobile?4:8));
   assert.ok(p.particles<=(opts.shortLandscape?12:opts.mobile?24:48));
   assert.equal(p.vibrationMs,opts.effectsOff||opts.reducedMotion?0:[0,0,8,12,16,20,24,30,40][p.bodyTier]);
   if(opts.reducedMotion||opts.effectsOff)assert.equal(p.shake+p.hitStop+p.particles+p.vibrationMs,0);
   assert.equal(impactProfile({...base,overkill:300}).surplus,0);
  }
 }
 const r={actualHpLoss:75,finalPower:177735,killed:true,overkill:177660,enemyHpBefore:75};
 const p=impactProfile(r);
 assert.deepEqual([p.bodyTier,p.tier,p.surplus,p.vibrationMs],[8,6,1,40]);
 for(const id of ['FINALE_SURFACE','FINALE_DEEP','FINALE_UNIVERSAL']){
  const f=impactProfile({...r,bossStateBefore:{id}});
  assert.equal(f.transition,id!=='FINALE_UNIVERSAL');
  assert.equal(f.surplus,Number(!f.transition));
 }
});

test('0912 prevention, exact HP 1, last crystal and group break use independent cues',()=>{
 const r={bossStateBefore:{id:'FROST_CRYSTAL_LOCK',crystalsRemaining:4},bossStateAfter:{id:'FROST_CRYSTAL_LOCK',crystalsRemaining:2},
  frostCrystalResult:{brokenCrystalCount:2},enemyHpAfter:1,finalPower:80,actualHpLoss:80,preventedDamage:0};
 const q=()=>impactCues(r,impactProfile(r));
 assert.equal(q().protection,false);assert.equal(q().crystals,true);
 Object.assign(r,{actualHpLoss:0,preventedDamage:80});
 assert.equal(q().protection,true);
 r.bossStateAfter.crystalsRemaining=0;
 assert.equal(q().crystals,false);assert.equal(q().protection,false);
});

function mockBus(){
 const a=new AudioManager(),record=[];
 a.sfx={gain:{}};
 a.context={state:'running',currentTime:2,
  createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},start(...args){record.push(args);},stop(){}};},
  createGain(){return {connect(dest){assert.equal(dest,a.sfx);},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}};}};
 for(const name of Object.keys(leadMs))a.samples.buffers.set(name,{duration:.9});
 return {a,record};
}
test('0912 50 supplied samples, positive pre-roll, late trim, negative lead and session safety',()=>{
 assert.equal(Object.keys(leadMs).length,50);
 for(const id of Object.keys(leadMs)){
  const b=readFileSync(new URL('../public/assets/sfx/beta0912/'+id+'.wav',import.meta.url));
  assert.equal(b.toString('ascii',0,4),'RIFF');
  assert.deepEqual([b.readUInt16LE(22),b.readUInt32LE(24),b.readUInt16LE(34)],[2,48000,16]);
 }
 const {a,record}=mockBus();
 assert.equal(a.cue('unknown'),false);
 a.cue('topaz',{owner:1,delayMs:320,rate:1.2});
 assert.ok(Math.abs(record[0][0]-(2.32-.160021/1.2))<1e-6);
 a.cue('topaz',{owner:1});
 assert.ok(Math.abs(record[1][1]-.160021)<1e-6);
 a.cue('overkill',{owner:2});
 assert.equal(record[2][0],2.002625);
 a.cancelCues(1);assert.equal(a.samples.voices.size,1);
 a.configure({volume:0});assert.equal(a.samples.voices.size,0);
 a.configure({volume:.5});assert.equal(record.length,3);
 for(let i=0;i<8;i++)a.cue('inspect');
 a.cue('strike');assert.equal(a.samples.voices.size,6);
 assert.ok([...a.samples.voices].some(v=>v.id==='strike'));
 a.configure({muted:true});assert.equal(a.samples.voices.size,0);
});
test('0912 a flight, its landing and repeated callbacks share a single rune voice',()=>{
 const {a,record}=mockBus(),cue={replaySessionId:1,displayEventKey:'e',cueKind:'RUNE'};
 const e={sourceType:'RUNE',sourceId:'rune.svoo',eventId:'e',before:55,after:91};
 a.beginAttack(1);
 for(let i=0;i<2;i++)a.primeRune(e,{cue,delay:30,duration:170});
 a.playScoreCue(e,cue);a.playScoreCue(e,cue);
 assert.equal(record.length,1);
 a.endAttack(1);assert.equal(a.samples.voices.size,0);
 a.playScoreCue(e,cue);assert.equal(record.length,1);
});
