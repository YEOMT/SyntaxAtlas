// Read the two old command streams using the old engine. Only pass a real
// profile and serialized RunState across the version boundary, never a
// reconstructed state built from the compact command log's results.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {RunController} from '../src/game/runController.js';
import {canSaveRun} from '../src/services/localStore.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {send,resume} from './helpers/starter096.js';
const [checkout,dir]=process.argv.slice(2);
const old=await import(pathToFileURL(resolve(checkout,'tests/helpers/starter096.js')));
const copy=x=>JSON.parse(JSON.stringify(x));

for(const difficulty of [1,2]){
 const name='traveler'+difficulty;
 const {commands,results,seed,deck}=JSON.parse(readFileSync(resolve(dir,'reference',name,'school-7',name+'.json'),'utf8'));
 const original=old.start(deck,{seed,difficulty});
 const prefix=commands.find(cmd=>cmd.type==='FINISH_PRESENTATION').attackId.split(':')[0];
 const stream=JSON.parse(JSON.stringify(commands).replaceAll(prefix,original.getState().runId));
 const seen=new Set();
 let shots=0,oldAnalysis=0;
 function open(c,label){
  const state=copy(c.getState()),profile=copy(c.getProfile());
  assert.ok(canSaveRun(state),label);
  const client=new RunController({profile});
  send(client,'RESUME_RUN',{state:copy(state)});
  assert.deepEqual(client.getState(),state);
  assert.deepEqual(client.getProfile(),profile);
  if(state.stats.lastAttack){
   const oldRecord=client.getState().stats.lastAttack;
   for(const r of state.stats.history)assert.equal(r.sentenceSnapshot.gradingPolicy,'grading.0910.v1');
   assert.equal(oldRecord.sentenceSnapshot.gradingPolicy,'grading.0910.v1');
   const practice=createPractice(oldRecord);
   assert.ok(practice,label);
   const {sentenceSnapshot,analysis}=practice.check();
   assert.equal(sentenceSnapshot.gradingPolicy,'grading.0911.v1');
   assert.equal(analysis.credit.grade,'FULL');
   assert.deepEqual(oldRecord,state.stats.lastAttack);
   assert.deepEqual(client.getState(),state);
   assert.deepEqual(client.getProfile(),profile);
   oldAnalysis++;
  }
  seen.add(label);
  return client;
 }
 for(const {type,...args} of stream){
  const before=original.getState(),n=before.progress.battleNumber;
  const firstMove=before.status==='BATTLE'&&before.combat.phase==='EDIT'&&n>=48&&!seen.has('final'+n);
  if(firstMove)open(original,'final'+n);
  if(type==='CHOOSE_REWARD'&&!seen.has('reward')||before.status==='SHOP'&&!seen.has('shop')){
   const client=open(original,before.status==='SHOP'?'shop':'reward');
   send(client,type,args);
   old.send(original,type,args);
   const changed=client.getState(),expected=original.getState();
   for(const field of ['activeCardIds','cardInstances','entryGrants','shop','economy','rng','runes','progress','stats','reward','status','shopHistory'])
    assert.deepEqual(changed[field],expected[field],field);
   continue;
  }
  if(type==='SUBMIT'&&(!shots||firstMove||n>=48&&!seen.has('shot'+n)||n===12&&!seen.has('shot12'))){
   const projected=open(original,'shot'+n);
   // Returning a card in a separate old-controller branch cannot invent an old form.
   if(!seen.has('returned')){
    const recalled=old.start(deck,{seed,difficulty});
    old.send(recalled,'RESUME_RUN',{state:copy(before)});
    const cardId=before.combat.sentenceSlots.at(-1).cardInstanceId;
    old.send(recalled,'RETURN_CARD',{cardId});
    const loaded=open(recalled,'returned');
    assert.ok(loaded.getState().combat.handIds.includes(cardId));
    send(loaded,'ADD_CARD',{cardId});
    assert.equal(loaded.getState().combat.sentenceSlots.at(-1).cardInstanceId,cardId);
   }
   const {resolution:r}=send(projected,'SUBMIT');
   assert.equal(r.sentenceSnapshot.gradingPolicy,'grading.0911.v1');
   assert.equal(r.finalPower,results[shots].power);
   assert.equal(r.actualHpLoss,results[shots].loss);
   const oldReceipt=before.stats.lastAttack;
   send(projected,'FINISH_PRESENTATION',{attackId:r.attackId});
   if(oldReceipt)assert.deepEqual(projected.getState().stats.history.find(x=>x.attackId===oldReceipt.attackId),oldReceipt);
   if(canSaveRun(projected.getState()))resume(projected);
  }
  const result=old.send(original,type,args);
  if(type==='SUBMIT'){
   shots++;
   assert.equal(result.resolution.sentenceSnapshot.gradingPolicy,'grading.0910.v1');
   if(shots===1){
    // A presentation is not a safe save point in either version.
    const state=copy(original.getState());
    assert.equal(state.combat.phase,'PRESENTING');
    assert.equal(canSaveRun(state),false);
    const client=new RunController({profile:copy(original.getProfile())});
    assert.equal(client.dispatch({type:'RESUME_RUN',state}).ok,false);
    seen.add('unsafe');
   }
  }
  if(type==='FINISH_PRESENTATION'&&!seen.has('turn')&&original.getState().status==='BATTLE')open(original,'turn');
 }
 assert.equal(shots,results.length);
 assert.equal(open(original,'clear').getState().progress.contentBoundary,'FINAL50_CLEAR');
 assert.deepEqual(seen,new Set(['shot1','returned','unsafe','reward','turn','shop','shot12','final48','shot48','final49','shot49','final50','shot50','clear']));
 console.log(name,shots,'old submissions',seen.size,'points',oldAnalysis,'practice reviews');
}
