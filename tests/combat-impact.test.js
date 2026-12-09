import test from 'node:test';
import assert from 'node:assert/strict';
import {impactProfile} from '../src/engine/impactProfile.js';
import {buildPresentationTimeline,playAttack} from '../src/engine/presentation.js';

const receipt=(power=5000,extra={})=>({attackId:'impact.fixture',scoreTimeline:[],finalPower:power,enemyHpBefore:10000,enemyHpAfter:10000-power,actualHpLoss:power,killed:false,overkill:0,visualBasis:{enemyMaxHp:10000},...extra});
test('impact: bounded energy follows committed power at every boundary without mutating the receipt',()=>{
 const values=[1,99,100,299,300,599,600,999,1000,1999,2000,4999,5000,10000,Number.MAX_SAFE_INTEGER];
 const tiers=[0,0,1,1,2,2,3,3,4,4,5,5,6,6,6];
 for(const [i,power]of values.entries()){
  const r=receipt(power,{actualHpLoss:100}),before=structuredClone(r),p=impactProfile(r);
  assert.equal(p.tier,tiers[i]);assert.equal(p.power,power);assert.equal(p.actualHpLoss,100);
  assert.ok(p.particles<=48&&p.hitStop<=110&&p.shake<=8&&p.layers<=4);assert.deepEqual(r,before);
 }
});
test('impact: high power does not pretend HP1/defended/grammar zero is a bodily hit or a kill',()=>{
 for(const [extra,kind]of [[{enemyHpAfter:1,preventedDamage:5000},'protected'],[{zeroReason:'FORESIGHT'},'blocked'],[{finalPower:0,zeroReason:'ACCURACY_ZERO'},'grammar']]){
  const p=impactProfile(receipt(5000,{actualHpLoss:0,killed:false,...extra}));
  assert.equal(p.kind,kind);assert.equal(p.hitStop,0);assert.equal(p.shake,0);assert.equal(p.particles,0);assert.equal(p.recoil,0);assert.equal(p.duckGain,1);assert.equal(p.killed,false);
 }
 assert.equal(impactProfile(receipt(5000,{phaseBreak:{phaseId:'past'}})).kind,'phase');
 assert.equal(impactProfile(receipt(5000,{phaseBreak:{},killed:true,overkill:4500})).kind,'kill');
});
test('impact: almost-dead monster preserves energy but uses actual HP loss for bodily recoil',()=>{
 const full=impactProfile(receipt()),last=impactProfile(receipt(5000,{enemyHpBefore:1,enemyHpAfter:0,actualHpLoss:1,killed:true,overkill:4999}));
 assert.equal(full.tier,last.tier);assert.equal(full.layers,last.layers);assert.ok(last.recoil<full.recoil);assert.equal(last.overkill,4999);
});
test('impact: device budgets and static settings do not alter the committed result',()=>{
 const r=receipt(),mobile=impactProfile(r,{mobile:true}),short=impactProfile(r,{mobile:true,shortLandscape:true});
 assert.equal(mobile.particles,24);assert.equal(short.particles,12);assert.ok(mobile.shake<=4&&short.shake<=2);
 for(const options of [{effectsOff:true},{reducedMotion:true}]){const p=impactProfile(r,options);assert.equal(p.particles,0);assert.equal(p.hitStop,0);assert.equal(p.recoil,0);assert.equal(p.compression,0);assert.equal(p.power,5000);}
});
test('impact: existing clock owns hold then recoil at all speeds, once, with unchanged receipt',async()=>{
 for(const speed of [1,1.5,2]){
  const r=receipt(),before=structuredClone(r),steps=buildPresentationTimeline(r,{speed}),calls=[];
  assert.equal(steps.find(s=>s.kind==='IMPACT').duration,Math.round(110/speed));
  const result=await playAttack(r,{charge(){calls.push('charge');},lunge(){calls.push('lunge');},impact(){calls.push('hold');},recoil(){calls.push('release');},finish(){calls.push('finish');}},{speed,wait:()=>Promise.resolve()});
  assert.equal(result.status,'FINISHED');assert.deepEqual(calls,['charge','lunge','hold','release','finish']);assert.deepEqual(r,before);
 }
});

test('impact: returned DOM work is bounded credit; active wait watchdog is not enlarged',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});let time=0,done=false;
 const r=receipt(300),planned=buildPresentationTimeline(r).reduce((n,s)=>n+s.duration,0);
 const run=playAttack(r,{begin(){time+=700;}},{clock:{now:()=>time}}).then(result=>{done=true;return result;});
 for(let i=0;i<120&&!done;i++){time+=50;t.mock.timers.tick(50);await Promise.resolve();await Promise.resolve();}
 const result=await run;assert.equal(result.status,'FINISHED');assert.equal(result.viewWorkMs,700);
 assert.equal(result.watchdogMs,planned+Math.max(2000,Math.round(planned*.35)));
});
test('impact: an excessive view callback cannot acquire unlimited credit or bypass timeout cleanup',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});let time=0,impacts=0,finished=0;
 const run=playAttack(receipt(300),{begin(){time+=10000;},impact(){impacts++;},finish(){finished++;}},{clock:{now:()=>time}});
 t.mock.timers.tick(10000);await Promise.resolve();await Promise.resolve();
 const result=await run;assert.equal(result.status,'FAST_FORWARDED');assert.equal(result.reason,'timeout');
 assert.equal(result.viewWorkMs,1000);assert.equal(impacts,1);assert.equal(finished,1);
});
