// Run with the #99 and #100 merge checkouts as arguments. The old code
// creates the snapshots. Nothing in this probe rewrites a stored policy.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {RunController} from '../src/game/runController.js';
import {registryForReceipt,submissionRegistry,gradingRegistry} from '../src/data/language/index.js';
import {analyzeSentence} from '../src/engine/grammar/index.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {send} from './helpers/starter096.js';

const dirs=process.argv.slice(2);
assert.equal(dirs.length,2);
const copy=x=>JSON.parse(JSON.stringify(x));
function load(state,profile){
 const c=new RunController({profile:copy(profile)});
 send(c,'RESUME_RUN',{state:copy(state)});
 const restored=c.getState(),expected=copy(state);
 if(expected.stats.totalPower===undefined&&expected.stats.attacks)
  expected.stats.totalPower=expected.stats.history.reduce((total,r)=>total+r.finalPower,0);
 assert.deepEqual(copy(restored),expected);
 assert.deepEqual(copy(c.getProfile()),copy(profile));
 assert.equal(submissionRegistry(restored).gradingPolicy,state.gradingPolicy);
 return c;
}
for(const [i,dir] of dirs.entries()){
 const original=p=>import(pathToFileURL(resolve(dir,p)));
 const {APP_VERSION}=await original('src/appVersion.js');
 assert.equal(APP_VERSION,'0.90.'+(16+i));
 const {start,submit}=await original('tests/helpers/grammar0244.js');
 const policy='grading.09'+(16+i)+'.v1';
 for(const [text,grade] of [['I remember the day I met him.','FULL'],['I know when and where to go.','FULL'],['I like music I like books.','MINOR'],['He helps the smiling student.','FULL']]){
  const prior=start();
  const {r,saved,before}=submit(text,prior);
  const after=load(saved,prior.getProfile());
  const old=registryForReceipt(saved,r);
  assert.equal(old.gradingPolicy,policy);
  assert.deepEqual(copy(analyzeSentence(r.sentenceSnapshot,old)),copy(r.analysis));
  const practice=createPractice(learningRecord(r)).check();
  assert.equal(practice.analysis.credit.policy,gradingRegistry.gradingPolicy);
  assert.equal(practice.analysis.credit.grade,grade);
  const resumed=load(before,prior.getProfile());
  const next=send(resumed,'SUBMIT').resolution;
  for(const key of ['sentenceSnapshot','analysis','finalPower','actualHpLoss','scoreTimeline'])
   assert.deepEqual(copy(next[key]),copy(r[key]),key+' '+text);
  send(resumed,'FINISH_PRESENTATION',{attackId:next.attackId});
  assert.equal(resumed.dispatch({type:'FINISH_PRESENTATION',attackId:next.attackId}).ok,false);
  assert.equal(resumed.getState().stats.totalPower,r.finalPower);
  assert.deepEqual(copy(after.getState().stats.history),copy(saved.stats.history));
  console.log(policy,text,r.analysis.credit.grade,r.finalPower,practice.analysis.credit.grade);
 }
}
