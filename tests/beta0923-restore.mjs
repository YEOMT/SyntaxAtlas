// node tests/beta0923-restore.mjs <source checkout at 01ec710> <school-7 inputs folder>
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {RunController} from '../src/game/runController.js';
import {bossReview} from '../src/engine/bossReview.js';
import * as current from './helpers/starter096.js';

const [previous,inputs,flag]=process.argv.slice(2);
const source=flag==='--from-0923'?'0.90.23':'0.90.22';
assert.equal(JSON.parse(readFileSync(resolve(previous,'package.json'))).version,source);
const old=await import(pathToFileURL(resolve(previous,'tests/helpers/starter096.js')));
const copy=x=>JSON.parse(JSON.stringify(x));
const bosses=[3,7,12,17,22,27,32,37,42,47,48,49,50];
for(const difficulty of [1,2]){
 const runs=[];
 for(const version of [old,current]){
  let c=version.start('traveler',{difficulty,seed:'school-7'});
  const commands=JSON.parse(readFileSync(resolve(inputs,'school-7-'+difficulty+'.json'),'utf8').replaceAll('__RUN__',c.getState().runId));
  let restored=false;
  const scores=[],rows=[];
  for(const cmd of commands){
   const {resolution:r}=current.send(c,cmd.type,cmd);
   if(cmd.type==='SUBMIT'){
    const n=c.getState().progress.battleNumber;
    scores.push([n,r.finalPower,r.actualHpLoss,r.killed]);
    if(version===current&&bosses.includes(n)){
     const review=bossReview(r);
     rows.push({n,power:r.finalPower,loss:r.actualHpLoss,grade:r.analysis.credit.grade,
       reason:r.zeroReason,review:review?.notes,won:r.killed});
     if(r.zeroReason==='BOSS_BLOCKED')assert.ok(review?.notes.length);
    }
   }
   if(version===old&&!restored&&cmd.type==='FINISH_PRESENTATION'&&c.getState().progress.battleNumber===37){
    const state=copy(c.getState());
    assert.ok(state.stats.history.length);
    c=new RunController({profile:copy(c.getProfile())});
    current.send(c,'RESUME_RUN',{state:structuredClone(state)});
    assert.deepEqual(copy(c.getState()),state);
    restored=true;
   }
  }
  assert.equal(c.getState().status,'CONTENT_COMPLETE');
  if(version===old)assert.ok(restored);
  else{
   assert.deepEqual(rows.filter(r=>r.won).map(r=>r.n),bosses);
   console.log(JSON.stringify({difficulty,rows}));
  }
  runs.push(scores);
 }
 assert.deepEqual(runs[0],runs[1]);
 console.log('PASS D'+difficulty+' restored '+source+' #37, all attacks match 0.90.24:',runs[0].length);
}
