// Run on an isolated Firebase emulator. Never contacts the production project.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {HALL_BOARD as board,createIdentity} from '../shared/unifiedHall.js';
import {makeFirestoreHallUpdate} from '../shared/firestoreHallContract.js';
import {approved,capture} from '../tools/beta0921/cutover.mjs';
import {sources,emulatorStore,candidateRules,indexState} from '../tools/beta0921/hall-admin.mjs';
import {startFresh,freeze,importFrozen,verify,finish,stage,pause,configOf} from '../tools/beta0921/hall-migration.mjs';

const store=emulatorStore();
const projectId='demo-syntax-atlas';
const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
const require=createRequire(resolve(process.env.FIREBASE_TEST_TOOLS_ROOT,'package.json'));
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const test=await initializeTestEnvironment({projectId,firestore:{host,port:+port}});
const id=()=>randomUUID().replaceAll('-','');
const rules=readFileSync('firebase/firestore.rules','utf8').replaceAll('\r\n','\n');
const old=rules.replace(/  \/\/ Version 2 [\s\S]*?(?=  match \/\{hall\}\/decks)/,'').replaceAll(' && legacyWrites()','');
assert.equal(candidateRules(old).candidate,rules);
assert.equal(candidateRules(rules).known,true);
const custom=s=>s.replace('// DS Soccer','// shared game patch\n  // DS Soccer');
assert.equal(candidateRules(custom(old)).candidate,custom(rules));
assert.equal(candidateRules(custom(old)).known,false);
assert.equal(candidateRules(old.replace('hallAccess','unexpected')).status,'REVIEW');
assert.equal(candidateRules(old+old).status,'REVIEW');
const index=JSON.parse(readFileSync('firebase/firestore.indexes.json')).indexes[0];
const deployed={...index,state:'READY',name:'db/collectionGroups/entries/indexes/id',
  fields:[...index.fields,{fieldPath:'__name__',order:'ASCENDING'}]};
assert.equal(indexState([deployed]),'READY');
assert.equal(indexState([{...deployed,queryScope:'COLLECTION_GROUP'}]),'MISSING');
assert.equal(indexState([{...deployed,state:'CREATING'}]),'CREATING');
assert.equal(indexState([{...deployed,fields:[...index.fields].reverse()}]),'MISSING');
assert.equal(approved([]).op,'inspect');
for (const op of ['index','fresh','resume-fresh','freeze','import','rollback','activate','pause']) {
  assert.throws(()=>approved([op,id()]));
  assert.throws(()=>approved([op,id(),'--confirm=wrong/'+op]));
}
const api={firestore:store,authentication:async()=>({anonymous:true}),fields:async()=>[],
  indexes:async()=>[deployed],rules:async()=>({release:{rulesetName:'demo'},ruleset:{source:{files:[{content:rules}]}}})};
const player=test.authenticatedContext('new',{firebase:{sign_in_provider:'anonymous'}}).firestore();
const admin=fn=>test.withSecurityRulesDisabled(ctx=>fn(ctx.firestore()));
const entries=board+'/entries/';
const inspect=async()=>store.snapshot();
const version=x=>x.docs[board];
const data=x=>Object.fromEntries(Object.entries(x.docs).filter(([k])=>k!==board).map(([k,v])=>[k,v.fields]));
const seal=async before=>{
  let journal;
  const changed=await importFrozen(store,before,id(),v=>{journal=v;});
  const after=await inspect();
  return {changed,after,journal};
};

try {
  await test.clearFirestore();
  const shared='repeat';
  const kept=createIdentity();
  await admin(async db=>{
    const batch=db.batch();
    for (const [i,source] of sources.entries()) {
      let state;
      for (let j=0;j<50;j++) {
        const uid=j===0?shared:j===1?'kept':'legacy'+i+'-'+j;
        state=makeFirestoreHallUpdate(state?.board??null,{
          displayName:'PRIVATE_STUDENT',clearedBattles:j===0?49:12,bestDamage:i===2?50:500
        },uid);
      }
      batch.set(db.doc(source+'/board'),state.board);
      batch.set(db.doc(source+'/cut'),state.cut);
      if (i) batch.set(db.doc(source+'/decks'),{schemaVersion:1,rows:{
        [shared]:{acceptedOrder:1,starterDeckId:'editor'}
      }});
    }
    batch.set(db.doc(board+'/owners/kept'),kept);
    batch.set(db.doc(board+'/claims/'+kept.rowKey),{uid:'kept'});
    batch.set(db.doc(entries+kept.rowKey),{alias:kept.alias,difficulty:1,tier:1,clearedBattles:50,
      bestDamage:1234,acceptedAt:new Date(),starterDeckId:'traveler'});
    await batch.commit();
  });
  const saved={};
  const {state,report}=await capture(api,(key,value)=>{saved[key]=value;});
  assert(report.complete && report.knownSharedRules && report.anonymous,JSON.stringify(report));
  assert.equal(report.plan.duplicate,4);
  assert.equal(report.plan.owners,146);
  assert.equal(report.plan.changed,145);
  assert.equal(report.plan.before,1);
  assert(!JSON.stringify(report).includes('PRIVATE_STUDENT'));
  assert(JSON.stringify(saved['snapshot.json']).includes('PRIVATE_STUDENT'));
  const partial=await capture({...api,authentication:async()=>{throw Error('PRIVATE');}},()=>{});
  assert(!partial.report.complete && partial.state.snapshot);
  assert(!JSON.stringify(partial.report).includes('PRIVATE'));
  await assert.rejects(importFrozen(store,state.snapshot,id(),()=>{}),/Freeze first/);
  await assert.rejects(store.commit({}, {'artifacts/anything':{}}),/Non-V2/);
  await assert.rejects(store.commit({}, {'syntaxAtlasHall/board':null}),/Non-V2/);
  await freeze(store,state.snapshot);
  const before=await inspect();
  await assertFails(player.doc(board+'/owners/new').get());
  await assertFails(player.collection(entries.slice(0,-1)).limit(50).get());
  // Exercise a whole second where REST strips .000Z from the committed timestamp.
  const first=await seal({...before,readTime:'2025-01-01T01:02:03.130Z'});
  assert(Object.values(first.journal.updates).some(x=>x.acceptedAt?.timestampValue.endsWith('.000Z')));
  assert.equal(first.changed,145);
  assert.equal(await verify(store,first.after),50);
  assert.equal((await stage(first.after)).report.changed,0);
  assert.equal(version(first.after).fields.migrationId.stringValue,first.journal.id);
  const owner=first.after.docs[board+'/owners/'+shared].fields;
  const winner=first.after.docs[entries+owner.rowKey.stringValue].fields;
  assert.equal(winner.difficulty.integerValue,'2');
  assert.equal(winner.bestDamage.integerValue,'50');
  assert.equal(winner.starterDeckId.stringValue,'editor');
  assert(!JSON.stringify(first.journal).includes('PRIVATE_STUDENT'));
  await assert.rejects(seal(first.after),/repeat/);
  await assert.rejects(finish(store,first.after,before,{...first.journal,id:id()},'rollback'),/matching/);
  await finish(store,first.after,before,first.journal,'rollback');
  assert.deepEqual(data(await inspect()),data(before));

  const original=await inspect();
  const second=await seal(original);
  await finish(store,second.after,original,second.journal,'activate');
  const live=await inspect();
  assert(configOf(version(live)).active);
  const result=await player.collection(entries.slice(0,-1)).orderBy('clearedBattles','desc')
    .orderBy('tier','desc').orderBy('bestDamage','desc').orderBy('acceptedAt').limit(50).get();
  assert.equal(result.size,50);
  assert.deepEqual(result.docs.map(x=>x.ref.path),await store.top());
  assert.equal(result.docs[0].id,kept.rowKey);
  assert.equal(result.docs[1].data().difficulty,2);
  await assert.rejects(finish(store,live,original,second.journal,'rollback'),/matching/);
  // Race a stale undo against the activation. No partial document deletes.
  await assert.rejects(finish(store,second.after,original,second.journal,'rollback'),/HTTP/);
  assert.deepEqual(data(await inspect()),data(live));
  await pause(store,version(live));
  await assertFails(player.collection(entries.slice(0,-1)).limit(50).get());
  assert.deepEqual(data(await inspect()),data(live));
  await test.clearFirestore();
  // A legacy ranking can stay in place without becoming a candidate in V2.
  const legacy=makeFirestoreHallUpdate(null,{displayName:'LOCAL_FIXTURE',clearedBattles:50,bestDamage:300},'old');
  await admin(async db=>{
    await db.doc(sources[0]+'/board').set(legacy.board);
    await db.doc(sources[0]+'/cut').set(legacy.cut);
  });
  const prior=await inspect();
  assert.equal((await stage(prior)).report.changed,1);
  await startFresh(store,prior,'fresh');
  const opened=await inspect();
  assert.equal(configOf(version(opened)).freshStart,true);
  assert.deepEqual(data(opened),data(prior));
  assert.equal(await verify(store,opened),0);
  assert.equal((await player.collection(entries.slice(0,-1)).limit(50).get()).size,0);
  await assert.rejects(startFresh(store,opened,'fresh'),/empty V2/);
  await assert.rejects(startFresh(store,prior,'fresh'),/HTTP/);
  await assert.rejects(startFresh(store,opened,'resume-fresh'),/paused fresh/);
  const identity=createIdentity();
  await admin(async db=>{
    const batch=db.batch();
    batch.set(db.doc(board+'/owners/new'),identity);
    batch.set(db.doc(board+'/claims/'+identity.rowKey),{uid:'new'});
    await batch.commit();
  });
  await player.doc(entries+identity.rowKey).set({alias:identity.alias,difficulty:1,tier:1,clearedBattles:2,
    bestDamage:100,starterDeckId:'traveler',acceptedAt:require('firebase/firestore').serverTimestamp()});
  await pause(store,version(opened));
  const paused=await inspect();
  assert.equal(configOf(version(paused)).freshStart,true);
  await assertFails(player.collection(entries.slice(0,-1)).limit(50).get());
  await assert.rejects(seal(paused),/repeat/);
  await assert.rejects(startFresh(store,paused,'fresh'),/empty V2/);
  await startFresh(store,paused,'resume-fresh');
  const resumed=await inspect();
  assert.deepEqual(data(resumed),data(paused));
  assert.equal(await verify(store,resumed),1);
  assert.equal((await player.collection(entries.slice(0,-1)).limit(50).get()).docs[0].id,identity.rowKey);
  assert.deepEqual(resumed.docs[sources[0]+'/board'],prior.docs[sources[0]+'/board']);
  assert.deepEqual(resumed.docs[sources[0]+'/cut'],prior.docs[sources[0]+'/cut']);
  await admin(db=>db.doc(board).delete());
  await assert.rejects(startFresh(store,await inspect(),'fresh'),/empty V2/);
  console.log('PASS fresh launch, no backfill, first registration, pause/resume, no reset or stale writes');
  await test.clearFirestore();
  const blank=await inspect();
  await freeze(store,blank);
  const empty=await inspect();
  const last=await seal(empty);
  assert.equal(last.changed,0);
  await finish(store,last.after,empty,last.journal,'activate');
  assert.equal(await verify(store,await inspect()),0);
  console.log('PASS REST backup, partial read, rule merge, index, 150 -> 146, 145 changes -> 0, TOP 50, rollback, stale undo denied, pause, empty sources');
} finally {
  await test.cleanup();
}
