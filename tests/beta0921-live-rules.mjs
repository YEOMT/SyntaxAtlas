// Reconstruct the published 0.9.21 launch configuration without touching production.
// Run before beta0921-ranking-emulator and beta0921-cutover in the same demo instance.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {candidateRules} from '../tools/beta0921/hall-admin.mjs';
import {makeFirestoreHallUpdate} from '../shared/firestoreHallContract.js';
import {HALL_BOARD} from '../shared/unifiedHall.js';
import {testSoccerCoexistence} from './firestore-soccer-coexistence.mjs';

const {FIREBASE_TEST_TOOLS_ROOT:root,FIRESTORE_EMULATOR_HOST:store,HALL_BASE_RULES:file}=process.env;
assert.match(store,/^(127\.0\.0\.1|localhost):\d+$/);
const [host,port]=store.split(':');
const require=createRequire(resolve(root,'package.json'));
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const sdk=require('firebase/firestore');
sdk.setLogLevel('silent');
const init=rules=>initializeTestEnvironment({projectId:'demo-syntax-atlas',firestore:{host,port:+port,rules}});
const original=file?readFileSync(file,'utf8'):execFileSync('git',['show','9388982:firebase/firestore.rules'],{encoding:'utf8'});
const hash=s=>createHash('sha256').update(s).digest('hex');
assert.equal(hash(original),'703827ae49f423b39a07fa1315a03f5243496e568a3517fe6e1ca8decdfc610b');
const {candidate,known,status}=candidateRules(original);
assert(known && status==='V1');
assert.equal(candidateRules(candidate).status,'V2');
assert.equal(candidateRules(candidate).candidate,candidate);
const other=text=>text.slice(text.indexOf('  // DS Soccer'));
assert.equal(other(candidate),other(original));
assert(!candidate.includes('syntaxAtlasHallD1'));
assert(!candidate.includes('syntaxAtlasHallD2'));
assert.equal(candidateRules(original.replace('initialBoard','changedBoard')).status,'REVIEW');

let env=await init(original);
const dbFor=uid=>env.authenticatedContext(uid,{firebase:{sign_in_provider:'anonymous'}}).firestore();
const configure=(active,options={})=>env.withSecurityRulesDisabled(ctx=>ctx.firestore().doc(HALL_BOARD)
  .set({schemaVersion:2,active,legacyReadOnly:true,...options}));
const readOwner=()=>dbFor('student').doc(HALL_BOARD+'/owners/student').get();
const list=()=>dbFor('student').collection(HALL_BOARD+'/entries').orderBy('clearedBattles','desc')
   .orderBy('tier','desc').orderBy('bestDamage','desc').orderBy('acceptedAt').limit(50).get();
const submitClient=(uid,score)=>{
  const db=dbFor(uid),batch=db.batch(),update=makeFirestoreHallUpdate(null,score,uid);
  batch.set(db.doc('syntaxAtlasHall/board'),update.board);
  batch.set(db.doc('syntaxAtlasHall/cut'),update.cut);
  return batch.commit();
};
try {
  await env.clearFirestore();
  await assertFails(readOwner());
  await assertFails(list());
  await configure(true);
  await assertFails(readOwner());
  await assertFails(list());
  console.log('PASS deployed V1 denies owner and list even with active config');
} finally { await env.cleanup(); }

env=await init(candidate);
try {
  await env.clearFirestore();
  await assertFails(readOwner());
  await assertFails(list());
  await configure(false);
  await assertFails(list());
  await assertFails(submitClient('student',{displayName:'demo',clearedBattles:5,bestDamage:20}));
  await configure(true);
  assert.equal((await readOwner()).exists,false);
  assert.equal((await list()).size,0);
  await assertFails(submitClient('student',{displayName:'demo',clearedBattles:5,bestDamage:20}));
  await assertFails(dbFor('student').doc('syntaxAtlasHallD2/board').get());
  await configure(true,{freshStart:true});
  assert.equal((await list()).size,0);
  await assertFails(dbFor('student').doc(HALL_BOARD).update({freshStart:false}));
  await assertFails(submitClient('student',{displayName:'demo',clearedBattles:6,bestDamage:40}));
  console.log('PASS missing/inactive/active config, frozen legacy, no new legacy grants',hash(candidate));
  const flow=async (name,fn)=>{await env.clearFirestore();await fn();console.log('PASS',name);};
  await testSoccerCoexistence({flow,environment:env,dbFor,firestoreSDK:sdk,assertFails,submitClient});
} finally { await env.cleanup(); }
