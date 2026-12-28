// node tests/beta0915-legacy.mjs ../beta0915-base ../beta0915-spec/QA/flow [local-only output for beta0912-finale-browser]
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {RunController} from '../src/game/runController.js';
import {canSaveRun} from '../src/services/localStore.js';
import {send,resume,start} from './helpers/starter096.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {verdict} from '../src/engine/verdict.js';
const [old,inputs,out]=process.argv.slice(2);
const legacy=file=>import(pathToFileURL(resolve(old,file)));
assert.equal((await legacy('src/appVersion.js')).APP_VERSION,'0.90.14');
const original=await legacy('tests/helpers/starter096.js');
const commandsFor=(c,d)=>JSON.parse(readFileSync(resolve(inputs,'school-7-'+d+'.json'),'utf8').replaceAll('__RUN__',c.getState().runId));
const copy=s=>JSON.parse(JSON.stringify(s));
function load(c){
 const s=copy(c.getState());
 assert.ok(canSaveRun(s));
 const next=new RunController({profile:copy(c.getProfile())});
 assert.ok(next.restoreRun(s).ok);
 assert.deepEqual(next.getState(),s);
 assert.deepEqual(next.getProfile(),copy(c.getProfile()));
 return next;
}
for(const difficulty of [1,2]){
 const params={seed:'school-7',difficulty};
 const c=original.start('traveler',params),commands=commandsFor(c,difficulty);
 let restored=0;
 const saved=new Set();
 for(const cmd of commands){
  const {type}=cmd;
  if(type==='SUBMIT'){
   const state=c.getState(),n=state.progress.battleNumber;
   if(!saved.has(n)){
    saved.add(n);
    const next=load(c);
    const {resolution:r}=send(next,type,cmd);
    assert.equal(r.sentenceSnapshot.gradingPolicy,'grading.0915.v1');
    send(next,'FINISH_PRESENTATION',{attackId:r.attackId});
    assert.equal(next.getState().gradingPolicy,'grading.0911.v1');
    for(const receipt of next.getState().stats.history){
     const prev=state.stats.history.find(x=>x.attackId===receipt.attackId);
     if(prev)assert.deepEqual(receipt,prev);
    }
    resume(next);
    restored++;
   }
  }
  original.send(c,type,cmd);
 }
 const end=load(c);
 const last=end.getState().stats.lastAttack;
 assert.equal(verdict(last).appVersion,'0.90.14');
 assert.equal(verdict(last,createPractice(last).check()).appVersion,'0.90.15');
 assert.equal(end.getState().progress.contentBoundary,'FINAL50_CLEAR');
 assert.equal(restored,50);
 console.log({difficulty,restored,ending:end.getState().progress.contentBoundary});
}
if(out){
 mkdirSync(out,{recursive:true});
 const c=start('traveler',{seed:'school-7'});
 let i=0;
 for(const cmd of commandsFor(c,1)){
  const state=cmd.type==='SUBMIT'?c.getState():null;
  const profile=state?c.getProfile():null;
  const {resolution:r}=send(c,cmd.type,cmd);
  if(!state)continue;
  const n=state.progress.battleNumber;
  if(n>=48||[3,7,12,17,22,27,32,37,42,47].includes(n)){
   const expected={n,killed:r.killed,power:r.finalPower,loss:r.actualHpLoss};
   writeFileSync(resolve(out,'traveler1-submit-'+String(++i).padStart(3,'0')+'.json'),JSON.stringify({profile,state,expected}));
  }
 }
 console.log('Local campaign presentation inputs:',i);
}
