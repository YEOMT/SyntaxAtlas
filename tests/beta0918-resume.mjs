// Compare production-generated rewards, the shop and an intact
// role seal from two earlier checkouts. The old command tape has no overrides.
// Arguments: #99 checkout, #100 checkout, path to QA/flow/school-7-1.json.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {RunController} from '../src/game/runController.js';
import {send} from './helpers/starter096.js';

const [v16,v17,tape]=process.argv.slice(2);
const source=readFileSync(tape,'utf8');
const copy=value=>JSON.parse(JSON.stringify(value));
for(const [i,dir] of [v16,v17].entries()){
 const {start,send:play}=await import(pathToFileURL(resolve(dir,'tests/helpers/starter096.js')));
 // The natural tape earns both roles in one attack. Test preservation of
 // an incomplete seal separately on historically generated assigned cards.
 const {assignedWaterways,assignSentence}=await import(pathToFileURL(resolve(dir,'tests/helpers/waterways-state.js')));
 const partial=assignedWaterways({round:4,version:'0.14.0'});
 assignSentence(partial,'I see the teacher who runs');
 const record=play(partial,'SUBMIT').resolution;
 play(partial,'FINISH_PRESENTATION',{attackId:record.attackId});
 const saved=partial.getState();
 const restored=new RunController({profile:copy(partial.getProfile())});
 send(restored,'RESUME_RUN',{state:copy(saved)});
 const sealOf=c=>c.getState().combat.enemyState.bossMechanic;
 assert.deepEqual(Object.keys(sealOf(restored).roleEvidence),['SUBJECT']);
 assert.deepEqual(copy(sealOf(restored)),copy(sealOf(partial)));
 console.log(saved.gradingPolicy,'partial role restored');
 const old=start('traveler',{seed:'school-7'});
 const {runId,gradingPolicy}=old.getState();
 assert.equal(gradingPolicy,'grading.09'+(16+i)+'.v1');
 const commands=JSON.parse(source.replaceAll('__RUN__',runId));
 const checked=new Set();
 let compare;
 for(const cmd of commands){
  const result=play(old,cmd.type,cmd);
  if(compare){
   const next=send(compare,cmd.type,cmd);
   assert.deepEqual(copy(next.resolution??{}),copy(result.resolution??{}));
   compare=null;
  }
  const s=old.getState(),n=s.progress.battleNumber;
  const seal=s.combat?.enemyState?.bossMechanic;
  const key=s.status==='REWARD'&&n===3?'reward':s.status==='SHOP'?'shop':
   n===27&&s.status==='BATTLE'&&s.combat.phase==='EDIT'?'snow':
   n===37&&s.status==='BATTLE'&&s.combat.phase==='EDIT'&&!seal.unlocked?'seal':null;
  if(!key||checked.has(key))continue;
  const profile=copy(old.getProfile()),current=new RunController({profile:copy(profile)});
  send(current,'RESUME_RUN',{state:copy(s)});
  const expected=copy(s);
  if(i===0&&s.stats.attacks){
   // 0.9.17's existing behavior for incomplete power histories.
   if(s.stats.attacks>s.stats.history.length){
    expected.stats.powerStartAttack=s.stats.attacks;
    expected.stats.totalPower=0;
   }else expected.stats.totalPower=s.stats.history.reduce((v,r)=>v+r.finalPower,0);
  }
  assert.deepEqual(copy(current.getState()),expected);
  assert.deepEqual(copy(current.getProfile()),profile);
  checked.add(key);
  console.log(gradingPolicy,n,key,Object.keys(seal?.roleEvidence??{}));
  compare=current;
  if(key==='seal'){
   for(const next of commands.slice(commands.indexOf(cmd)+1)){
    const before=play(old,next.type,next),after=send(current,next.type,next);
    if(next.type==='SUBMIT'){
     // A newly submitted attack identifies the running app for practice.
     // Its language, actual choices, score, and boss evidence are inherited.
     const expectedAttack=copy(before.resolution);
     assert.equal(expectedAttack.practiceContext.appVersion,'0.90.'+(16+i));
     expectedAttack.practiceContext.appVersion='0.90.22';
     assert.deepEqual(copy(after.resolution),expectedAttack);
     assert.equal(after.resolution.bossStateAfter.unlocked,true);
     checked.add('released');
     break;
    }
   }
   break;
  }
 }
 assert.deepEqual([...checked],['reward','shop','snow','seal','released']);
}
