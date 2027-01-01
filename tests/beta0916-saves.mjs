// node tests/beta0916-saves.mjs <#97 worktree> <#98 worktree>
// Each original build authors its own receipts. Only the second probe uses
// assigned cards, through that build's classroom fixture.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {RunController} from '../src/game/runController.js';
import {registryForReceipt,registryForVersion,submissionRegistry} from '../src/data/language/index.js';
import {analyzeSentence} from '../src/engine/grammar/index.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {learningRecord,displayLearningRecord} from '../src/engine/learningRecords.js';
import {verdict} from '../src/engine/verdict.js';
import {canSaveRun,validateRunState} from '../src/services/localStore.js';
import {send,start,attack} from './helpers/starter096.js';

const old='grading.0915.v1',fresh='grading.0916.v1',marker='rune.0915.v1';
const copy=value=>JSON.parse(JSON.stringify(value));
const versions=await Promise.all(process.argv.slice(2).map(async dir=>{
 const load=file=>import(pathToFileURL(resolve(dir,file)));
 assert.equal((await load('src/appVersion.js')).APP_VERSION,'0.90.15');
 return {
  Controller:(await load('src/game/runController.js')).RunController,
  starter:await load('tests/helpers/starter096.js'),
  classroom:await load('tests/helpers/grammar0244.js')
 };
}));
assert.equal(versions.length,2,'Supply the PR #97 and #98 worktrees in order');
const [first,second]=versions;

function resume(source,Controller=RunController){
 const s=copy(source.getState()),profile=copy(source.getProfile());
 assert.ok(canSaveRun(s));
 assert.ok(validateRunState(s,registryForVersion(s)));
 const next=new Controller({profile:copy(profile)});
 send(next,'RESUME_RUN',{state:copy(s)});
 if(Controller===RunController&&s.stats.attacks&&s.stats.totalPower===undefined){
  assert.equal(s.stats.history.length,s.stats.attacks);
  s.stats.totalPower=s.stats.history.reduce((n,r)=>n+r.finalPower,0);
 }
 assert.deepEqual(next.getState(),s);
 assert.deepEqual(next.getProfile(),profile);
 return next;
}

function read(run,r,policy,runePolicy){
 const registry=registryForReceipt(run,r);
 assert.equal(registry.gradingPolicy,policy);
 assert.equal(registry.runePolicy,runePolicy);
 assert.equal(!!registry.syntax0916,policy===fresh);
 assert.equal(r.sentenceSnapshot.gradingPolicy,policy);
 assert.equal(r.sentenceSnapshot.runePolicy,runePolicy);
 const check=analyzeSentence(r.sentenceSnapshot,registry);
 assert.deepEqual(copy(check),copy(r.analysis));
 const record=learningRecord(r);
 assert.equal(displayLearningRecord(record),record);
 assert.equal(record.finalPower,r.finalPower);
 assert.equal(record.actualHpLoss,r.actualHpLoss);
 const original=verdict(record);
 assert.equal(original.gradingPolicy,policy);
 assert.equal(original.appVersion,policy===fresh?'0.90.22':'0.90.15');
 const trial=createPractice(record).check();
 assert.equal(trial.analysis.credit.policy,'grading.0922.v1');
 assert.equal(verdict(record,trial).appVersion,'0.90.22');
 assert.deepEqual(verdict(record,trial).tokens,original.tokens);
 return trial.analysis.credit.grade;
}

for(const difficulty of [1,2]){
 // Start on #97. Use only the guaranteed opening witnesses and offered
 // rewards. On #98 play a second attack, then on the patch a third.
 let c=first.starter.start('traveler',{seed:'mix3',difficulty});
 const config=c.getState().contentManifest;
 assert.equal(config.gradingPolicy,old);
 send(c,'START_BATTLE');
 for(const [i,[policy,runePolicy]] of [[old,undefined],[old,marker],[fresh,marker]].entries()){
  const s=c.getState();
  assert.equal(s.status,'BATTLE');
  assert.deepEqual(s.contentManifest,config);
  const r=attack(c,s.combat.openingTrace.witnessSlots);
  assert.equal(read(c.getState(),r,policy,runePolicy),'FULL');
  assert.deepEqual(copy(c.getState().stats.history.slice(1)),copy(s.stats.history));
  c=resume(c,i===0?second.Controller:RunController);
  if(i<2&&c.getState().status==='REWARD'){
   const {reward}=c.getState();
   if(i===0)send(c,'SKIP_REWARD',{offerId:reward.offerId});
   else send(c,'CHOOSE_REWARD',{offerId:reward.offerId,choiceId:reward.choices[0].choiceId});
   send(c,'NEXT_BATTLE');
  }
 }
 const s=c.getState();
 assert.equal(s.gradingPolicy,old);
 assert.equal(submissionRegistry(s).gradingPolicy,fresh);
 assert.equal(s.stats.history.length,3);
 for(const [i,r] of s.stats.history.entries())read(s,r,i===0?fresh:old,i===2?undefined:marker);
 for(const tamper of [
  snap=>delete snap.runePolicy,
  snap=>snap.gradingPolicy=old,
  snap=>snap.gradingPolicy='unknown'
 ]){
  const corrupt=copy(s);
  tamper(corrupt.stats.history[0].sentenceSnapshot);
  assert.equal(c.dispatch({type:'RESUME_RUN',state:corrupt}).ok,false);
  assert.deepEqual(c.getState(),s);
 }
 console.log('mixed',difficulty,s.stats.history.map(r=>[r.finalPower,r.actualHpLoss]));
}

// Same forms in the original and practice, then submitted from the
// pre-attack checkpoint. Never rewrite the score of the old submission.
for(const [i,{classroom}] of versions.entries()){
 for(const [text,grade] of [
  ['I remember him reading a story.','ZERO'],
  ['I find reading a book interesting.','LOCAL']
 ]){
  const c=classroom.start();
  const {r,before,saved}=classroom.submit(text,c);
  const restored=resume(c);
  assert.equal(r.analysis.credit.grade,grade);
  assert.equal(read(saved,r,old,i?marker:undefined),'FULL');
  assert.deepEqual(restored.getState(),{...saved,stats:{...saved.stats,totalPower:r.finalPower}});
  const again=new RunController({profile:copy(c.getProfile())});
  send(again,'RESUME_RUN',{state:copy(before)});
  const current=send(again,'SUBMIT').resolution;
  assert.equal(read(again.getState(),current,fresh,marker),'FULL');
  assert.deepEqual(current.sentenceSnapshot.orderedTokens,r.sentenceSnapshot.orderedTokens);
  assert.equal(current.analysis.credit.grade,'FULL');
  assert.ok(current.finalPower>0);
  send(again,'FINISH_PRESENTATION',{attackId:current.attackId});
  resume(again);
  assert.deepEqual(restored.getState(),{...saved,stats:{...saved.stats,totalPower:r.finalPower}});
  console.log('assigned',97+i,text,grade,r.finalPower,'FULL',current.finalPower);
 }
}
