import test from 'node:test';
import assert from 'node:assert/strict';
import {createEndingSequence} from '../src/ui/endingSequence.js';
import {ENDING_PRESENTATION,ENDING_STAGES} from '../src/ui/endingConfig.js';

function clock(){
 let time=0,id=0;const tasks=new Map();
 return {now:()=>time,schedule:(fn,ms)=>{const key=++id;tasks.set(key,{fn,at:time+ms});return key;},cancel:key=>tasks.delete(key),
  tick(ms){const end=time+ms;let budget=100000;while(true){assert.ok(budget-->0,'single clock must advance');const next=[...tasks].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;time=next[1].at;tasks.delete(next[0]);next[1].fn();}time=end;},pending:()=>tasks.size};
}
test('ending clock presents the nine contracted stages in 107 seconds, completes once and releases timers',()=>{
 const c=clock(),stages=[];let completed=0;
 const seq=createEndingSequence({...c,onStage:s=>stages.push(s),onComplete:()=>completed++});
 let elapsed=0;
 for(const stage of ENDING_STAGES){assert.equal(stages.at(-1),stage);c.tick(ENDING_PRESENTATION.durations[stage]);elapsed+=ENDING_PRESENTATION.durations[stage];}
 assert.deepEqual(stages,ENDING_STAGES);assert.equal(elapsed,107000);assert.equal(completed,1);
 seq.skip();seq.dispose();c.tick(50000);assert.equal(completed,1);assert.equal(c.pending(),0);
});
test('hidden ending pauses remaining reading time and resumes without skipping a stage',()=>{
 const c=clock(),stages=[];let completed=0;
 const seq=createEndingSequence({...c,durations:{fade:100,message:200,credits:300},onStage:s=>stages.push(s),onComplete:()=>completed++});
 c.tick(150);seq.pause();seq.pause();c.tick(10000);assert.deepEqual(stages,['fade','message']);assert.equal(c.pending(),0);
 seq.resume();seq.resume();c.tick(149);assert.equal(stages.at(-1),'message');c.tick(1);assert.equal(stages.at(-1),'credits');c.tick(300);assert.equal(completed,1);
});
test('skip and disposal are idempotent; a disposed old view cannot finish a later replay',()=>{
 const c=clock();let completed=0;const old=createEndingSequence({...c,onComplete:()=>completed++});
 old.dispose();old.skip();c.tick(50000);assert.equal(completed,0);
 const replay=createEndingSequence({...c,onComplete:()=>completed++});replay.skip();replay.skip();replay.pause();replay.resume();c.tick(50000);
 assert.equal(completed,1);assert.equal(c.pending(),0);
});
test('only parade can run at double speed; full sequence then takes 74 seconds',()=>{
 const c=clock();let completed=0;const seq=createEndingSequence({...c,onComplete:()=>completed++});
 assert.equal(seq.setSpeed(2),false);c.tick(10000);assert.equal(seq.current.stage,'parade');assert.equal(seq.setSpeed(2),true);
 c.tick(32999);assert.equal(seq.current.stage,'parade');c.tick(1);assert.equal(seq.current.stage,'sentence');assert.equal(seq.current.speed,1);assert.equal(seq.setSpeed(2),false);
 c.tick(30999);assert.equal(completed,0);c.tick(1);assert.equal(completed,1);assert.equal(c.now(),74000);
});
test('speed changes preserve the current position and never restart cards or actors',()=>{
 const c=clock(),seq=createEndingSequence({...c});c.tick(10000+1100);seq.pause();const first=seq.current.stageTime;
 seq.setSpeed(2);assert.equal(seq.current.stageTime,first);assert.equal(c.pending(),0);seq.resume();c.tick(500);seq.setSpeed(1);assert.equal(seq.current.stageTime,first+1000);
 c.tick(700);seq.pause();assert.equal(seq.current.stageTime,first+1700);seq.dispose();
});
test('manual pause and hidden-tab pause are independent and resume at the same point',()=>{
 const c=clock(),seq=createEndingSequence({...c});c.tick(12000);seq.pause('manual');const paused=seq.current;
 seq.pause('visibility');c.tick(5000);seq.resume('visibility');c.tick(5000);assert.equal(seq.current.stageTime,paused.stageTime);assert.equal(c.pending(),0);
 seq.resume('manual');c.tick(500);seq.pause('visibility');assert.equal(seq.current.stageTime,paused.stageTime+500);
 c.tick(5000);seq.resume('visibility');c.tick(500);seq.pause();assert.equal(seq.current.stageTime,paused.stageTime+1000);seq.dispose();
});
test('every ending stage can skip immediately through exactly one completion callback',()=>{
 for(const target of ENDING_STAGES){const c=clock();let complete=0;const seq=createEndingSequence({...c,onComplete:()=>complete++});
  for(const stage of ENDING_STAGES){if(stage===target)break;c.tick(ENDING_PRESENTATION.durations[stage]);}
  assert.equal(seq.current.stage,target);seq.skip();seq.skip();seq.resume();seq.setSpeed(2);c.tick(200000);assert.equal(complete,1);assert.equal(c.pending(),0);
 }
});
