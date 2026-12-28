import test from 'node:test';
import assert from 'node:assert/strict';
import {playAttack} from '../src/engine/presentation.js';

const receipt={
 attackId:'feedback.916',enemyHpBefore:80,enemyHpAfter:40,finalPower:40,actualHpLoss:40,
 scoreTimeline:Array.from({length:4},(_,i)=>({phase:'CARD_BASE',sourceType:'CARD',
  eventId:'base.'+i,sourceId:'physical.'+i,before:10*i,after:10*(i+1),operation:'ADD',operand:10}))
};

test('916 replay cancellation reports the last delivered score and only one contact',async()=>{
 const signal=new AbortController(),hits=[],locks=[];
 const original=structuredClone(receipt);
 const result=await playAttack(receipt,{
  onScore(e){if(e.eventId==='base.1')signal.abort();},
  impact({silent}){hits.push(silent);},
  setLocked(v){locks.push(v);}
 },{signal:signal.signal,wait:async()=>{}});
 assert.equal(result.status,'FAST_FORWARDED');
 assert.equal(result.reason,'aborted');
 assert.equal(result.lastEventId,'base.1');
 assert.equal(result.phases.SCORE.steps,2);
 assert.deepEqual(hits,[true]);
 assert.deepEqual(locks,[true,false]);
 assert.deepEqual(receipt,original);
});

test('916 replay-local diagnostics are reset even for a pre-cancelled replay',async()=>{
 const abort=new AbortController();abort.abort();
 const first=await playAttack(receipt,{},{wait:async()=>{}});
 const second=await playAttack(receipt,{},{signal:abort.signal});
 assert.equal(first.status,'FINISHED');
 assert.equal(first.lastEventId,'base.3');
 assert.equal(first.phases.SCORE.steps,4);
 assert.equal(first.phases.IMPACT.steps,1);
 assert.equal(second.lastEventId,null);
 assert.deepEqual(second.phases,{});
});
