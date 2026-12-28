import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {start,send} from './helpers/starter096.js';
import {LocalStore,canSaveRun} from '../src/services/localStore.js';
import {registry} from '../src/data/language/index.js';
import {checkpoint,progressCheckpoint,unsaved} from '../src/ui/saveSummary.js';

test('Turn recovery • replay the first region without writing each card or form',()=>{
  const c=start('traveler',{seed:'review-28'});
  const initial=c.getState();
  const stream=readFileSync(new URL('fixtures/beta0912-review-28.json',import.meta.url),'utf8');
  let last=progressCheckpoint(initial),edits=0;
  const saved=[];
  for(const cmd of JSON.parse(stream.replaceAll('__RUN__',initial.runId))){
    const old=checkpoint(c.getState());
    send(c,cmd.type,cmd);
    const state=c.getState();
    if(!canSaveRun(state))continue;
    const key=progressCheckpoint(state);
    if(['ADD_CARD','SET_FORM'].includes(cmd.type)){
      assert.equal(unsaved(state,old),true);
      assert.equal(key,last);
      edits++;
    }
    if(key!==last)saved.push(state.status);
    last=key;
  }
  assert.equal(edits,32);
  assert.deepEqual(saved,[
    'BATTLE','REWARD','BETWEEN_BATTLES','BATTLE','REWARD',
    'BETWEEN_BATTLES','BATTLE','BATTLE','REWARD','SHOP'
  ]);
});

test('Turn recovery • manual precision, resource costs, session and encounter boundaries',()=>{
  const c=start('traveler');
  send(c,'START_BATTLE');
  const run=c.getState(),key=progressCheckpoint(run),manual=checkpoint(run);
  const change=patch=>({...run,combat:{...run.combat,...patch}});
  const edit=change({returnedForms:[{cardInstanceId:run.combat.handIds[0]}]});
  assert.equal(progressCheckpoint(edit),key);
  assert.ok(unsaved(edit,manual));
  for(const next of [
    {...run,runId:'another'}, {...run,progress:{...run.progress,battleNumber:2}},
    {...run,tutorialSession:{active:true}},change({turnIndex:2}),
    change({exchangesRemaining:run.combat.exchangesRemaining-1}),
    change({operationSequence:1})
  ])assert.notEqual(progressCheckpoint(next),key);
  for(const phase of ['PRESENTING','OPERATION_PRESENTING','EXCHANGE_SELECT'])
    assert.equal(canSaveRun(change({phase})),false);
});

test('Turn recovery • time out a delayed write before it can start and allow the next checkpoint',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const store=new LocalStore({registry});
  let release,late;
  store.writeProgress=(...args)=>{
    late=new Promise(resolve=>{release=resolve;}).then(()=>LocalStore.prototype.writeProgress.call(store,...args));
    return late;
  };
  const write=store.writeAutoProgress('owner',null,{});
  t.mock.timers.tick(5000);
  await assert.rejects(write,/자동 저장/);
  release();
  await assert.rejects(late,/자동 저장/);
  store.writeProgress=async(_id,expected,_state,{localOnly})=>({expected,localOnly});
  const prior={generation:'last-good'};
  assert.deepEqual(await store.writeAutoProgress('owner',prior,{}),{expected:prior,localOnly:true});
});

test('Turn recovery • abort an unfinished IndexedDB transaction on deadline',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const c=start('traveler');
  send(c,'START_BATTLE');
  const store=new LocalStore({registry});
  let aborted=false;
  store.db={transaction:()=>({
    objectStore:()=>({get:()=>({})}),
    abort(){aborted=true;this.onabort();}
  })};
  const write=store.writeAutoProgress(c.getProfile().playerId,null,c.getState());
  t.mock.timers.tick(5000);
  await assert.rejects(write);
  assert.ok(aborted);
});
