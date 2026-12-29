import test from 'node:test';
import assert from 'node:assert/strict';
import {impactProfile} from '../src/engine/impactProfile.js';
import * as fx from '../src/ui/combatImpact.js';
import {APP_VERSION,versionLabel} from '../src/appVersion.js';
import {AudioManager} from '../src/services/audio.js';

test('0913 labels retain the original verdict version',()=>{
 assert.equal(APP_VERSION,'0.90.19');
 for(const n of [10,11,12,13,14,15,16,17,18])assert.equal(versionLabel('0.90.'+n),'0.9.'+n+' 베타');
});

test('0913 spend existing particle slots on a killing ray without changing same-power body response',()=>{
 for(const options of [{},{mobile:true},{mobile:true,shortLandscape:true},{lowBudget:true}]){
  for(const loss of [1,75,99,100,620]){
   const hit=power=>impactProfile({actualHpLoss:loss,enemyHpBefore:loss,killed:true,finalPower:power,overkill:power-loss},options);
   const exact=hit(loss),large=hit(loss===620?798:177735);
   for(const p of [exact,large]){
    const full=impactProfile({finalPower:p.power,actualHpLoss:p.power,enemyHpBefore:p.power,killed:true},options);
    for(const key of ['bodyTier','shake','compression','vibrationMs','particles','recoil'])assert.equal(p[key],full[key]);
   }
   assert.equal(fx.streakCount(exact,2),0);
   assert.equal(fx.streakCount(large,0),0);
   assert.equal(fx.streakCount(large,2),1);
   assert.equal(fx.streakCount(large,12),4);
   for(const change of [{actualHpLoss:0},{killed:false},{overkill:0},{transition:true},{surplus:0}]){
    assert.equal(fx.streakCount({...large,...change},2),0);
   }
  }
 }
});
test('0913 native rune flash starts one sound at actual arrival, not a stale prediction',()=>{
 const a=new AudioManager(),played=[];
 a.cue=(id,opts)=>{played.push([id,opts]);return true;};
 const event={sourceType:'RUNE',sourceId:'rune.svoo',eventId:'e',before:5,after:9};
 const cue={displayEventKey:'e',replaySessionId:'r',arrivalAt:performance.now()+170};
 a.beginAttack('r');
 a.primeRune(event,{cue,delay:10,duration:160});
 assert.equal(played.length,0);
 a.playScoreCue(event,cue);
 a.playScoreCue(event,cue);
 assert.equal(played.length,1);
 assert.equal(played[0][0],'topaz');
 a.endAttack('r');
});
