import test from 'node:test';
import assert from 'node:assert/strict';
import {impactProfile} from '../src/engine/impactProfile.js';
import {buildPresentationTimeline} from '../src/engine/presentation.js';
import {contactVoicePlan,AudioManager} from '../src/services/audio.js';

const receipt=(power,loss)=>({
  finalPower:power,actualHpLoss:loss,killed:!!loss,overkill:power-loss,enemyHpBefore:loss,
  enemyHpAfter:0,visualBasis:{enemyMaxHp:50000,enemyBefore:{stageId:'stage.06'}},
  attackId:'contact',scoreTimeline:[],
});

test('0917 contact uses final power only after HP moves, quake strength is bounded on all screens',()=>{
  for(const [power,level,down,ms] of [[2999,0,0,20],[3000,1,7,24],[4999,1,7,24],[5000,2,9,30],[9999,2,9,30],[10000,3,12,40],[999999,3,12,40]]){
    const p=impactProfile(receipt(power,1));
    assert.deepEqual([p.quake,p.drop,p.vibrationMs],[level,down,ms]);
    assert.equal(p.stageId,'stage.06');
    assert.equal(p.bodyTier,impactProfile(receipt(power,power)).bodyTier);
    const m=impactProfile(receipt(power,1),{mobile:true});
    assert.ok(m.drop<=4&&m.recoil<=2&&m.particles<=24);
    for(const quiet of [{reducedMotion:true},{effectsOff:true},{}]){
      const q=impactProfile(receipt(power,Object.keys(quiet).length?1:0),quiet);
      assert.equal(q.drop+q.recoil+q.hitStop+q.compression+q.particles+q.vibrationMs+q.shake,0);
    }
  }
});

test('0917 low-end contact starts on one beat and cannot make a second strike',()=>{
  const a=new AudioManager();
  for(const power of [3000,5000,10000]){
    const p=impactProfile({...receipt(power,1),killed:false}),tones=contactVoicePlan(p);
    const calls=[];
    a.cue=id=>{calls.push(id);return true;};
    a.playAttackTones=plan=>{calls.push(plan);return ()=>{};};
    a.playImpact(p)();
    assert.deepEqual(calls,['strike',tones]);
    assert.equal(tones.length,2);
    const [mid,bass]=tones;
    assert.ok(mid.frequency>=140&&mid.frequency<=240);
    assert.ok(bass.frequency>=60&&bass.frequency<=95);
    assert.ok(bass.duration>=.3&&bass.duration<=.6);
    assert.ok(mid.gain+bass.gain<=.16);
    assert.equal(mid.delay+bass.delay,0);
    assert.deepEqual(contactVoicePlan(impactProfile(receipt(power,0))),[]);
  }
});

test('0917 replays preserve old hold timing while showing the same power as new attacks',()=>{
  const r=receipt(108601,3800);
  for(const [gradingPolicy,duration] of [['grading.0910.v1',90],['grading.0916.v1',90],['grading.0917.v1',110]]){
    const p=impactProfile({...r,sentenceSnapshot:{gradingPolicy}});
    assert.deepEqual([p.hitStop,p.bodyTier,p.vibrationMs],[duration,8,40]);
  }
});

test('0917 one repeated multiplier slot carries each event, flight and cue on the shorter cadence',()=>{
  const r=receipt(160,160);r.sentenceSnapshot={gradingPolicy:'grading.0917.v1'};
  r.scoreTimeline=[1,2,3,4].map((i)=>({eventId:'event.'+i,sourceId:'rune.moonstone',
    runeInstanceId:'slot.1',runeCount:4,runeOrdinal:i,phase:'RUNE',sourceType:'RUNE',
    operation:'MULTIPLY',operand:{num:2,den:1},before:5*2**i,after:10*2**i}));
  const timeline=buildPresentationTimeline(r);
  const steps=timeline.filter(e=>e.kind==='SCORE');
  assert.deepEqual(steps.map(s=>s.duration),[320,260,220,200]);
  assert.deepEqual(steps.map(s=>s.cue.repeatIndex),[1,2,3,4]);
  assert.deepEqual(steps.map(s=>s.event),r.scoreTimeline);
  assert.equal(timeline.filter(s=>s.kind==='RUNE_FLIGHT'||s.flight).length,4);
});
