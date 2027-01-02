// Blocks all non-loopback targets. Use firebase emulators:exec with a demo project.
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase/app';
import {getAuth,connectAuthEmulator,signInAnonymously} from 'firebase/auth';
import {getFirestore,connectFirestoreEmulator,doc,getDoc,setDoc,updateDoc,deleteDoc,serverTimestamp,collection,getDocs,limit,query,setLogLevel} from 'firebase/firestore';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {createUnifiedTransport} from '../src/services/unifiedTransport.js';
import {HALL_BOARD as path,createIdentity} from '../shared/unifiedHall.js';
import {makeFirestoreHallUpdate} from '../shared/firestoreHallContract.js';
import {planMigration,migrate} from '../tools/beta0921/migrate.mjs';

const {FIREBASE_TEST_TOOLS_ROOT:root,FIRESTORE_EMULATOR_HOST:store,FIREBASE_AUTH_EMULATOR_HOST:authHost}=process.env;
for(const host of [store,authHost])assert.match(host,/^(localhost|127\.0\.0\.1):\d+$/);
const projectId='demo-syntax-atlas',apps=[];
const tools=createRequire(resolve(root,'package.json'));
const {initializeTestEnvironment}=tools('@firebase/rules-unit-testing');
const [host,port]=store.split(':');
const env=await initializeTestEnvironment({projectId,firestore:{host,port:+port}});
const admin=async fn=>{
 let result;
 await env.withSecurityRulesDisabled(async ctx=>{result=await fn(ctx.firestore());});
 return result;
};
const shouldContinue=()=>true,options={shouldContinue,allowed:async()=>true};
const stamp=n=>tools('firebase/firestore').Timestamp.fromMillis(1000+n);
setLogLevel('silent');
let denials=0;
async function deny(promise){
 await assert.rejects(promise,{code:'permission-denied'});denials++;
}
async function user(login=true){
 const app=initializeApp({projectId,apiKey:'demo-key'},'local'+apps.length);
 apps.push(app);
 const auth=getAuth(app),db=getFirestore(app);
 connectAuthEmulator(auth,'http://'+authHost,{disableWarnings:true});
 connectFirestoreEmulator(db,host,+port);
 if(login)await signInAnonymously(auth);
 const uid=auth.currentUser?.uid;
 const transport=createUnifiedTransport({enabled:true,auth:{configured:true,getClient:()=>({app,uid,auth})}});
 return {uid,db,...transport};
}
try{
 await env.clearFirestore();
 const a=await user(),b=await user(),guest=await user(false);
 const identity=createIdentity();
 await deny(a.identity(identity,options));
 const configure=active=>admin(db=>db.doc(path).set({schemaVersion:2,active,legacyReadOnly:true}));
 await configure(true);
 const [subject,second]=await Promise.all([a.identity(identity,options),a.identity(createIdentity(),options)]);
 assert.deepEqual(subject,second);
 // Either concurrent identity can win. Attack the committed mapping.
 assert.notEqual(a.uid,b.uid);
 await deny(b.identity(subject,options));
 const other=await b.identity({...createIdentity(),alias:subject.alias},options);
 const list=()=>a.listTop({...options,subject});
 assert.equal((await list()).entries.length,0);
 const entry=path+'/entries/'+subject.rowKey;
 const base={alias:subject.alias,difficulty:1,clearedBattles:6,bestDamage:100,starterDeckId:'traveler'};
 const submit=(score,owner=a,who=subject)=>owner.submit({...base,...score},{...options,subject:who});
 assert.equal(await submit({}),'REGISTERED');
 console.log('bindings and first write verified');
 const high={bestDamage:9000,starterDeckId:'editor'};
 await Promise.all([submit(high),submit({bestDamage:750}),submit(high)]);
 assert.equal(await submit({...high,starterDeckId:'collector'}),'KEPT');
 assert.equal(await submit({difficulty:2,bestDamage:800}),'REGISTERED');
 assert.equal(await submit({difficulty:2,bestDamage:800},b,other),'REGISTERED');
 const first=await list();
 assert.deepEqual(first.entries.map(r=>r.rank),[1,1]);
 assert(!JSON.stringify(first).includes(a.uid));
 assert.equal(first.own.bestDamage,800);
 assert.equal(first.own.starterDeckId,'traveler');
 const write=(change,client=a)=>setDoc(doc(client.db,entry),{...base,clearedBattles:49,tier:1,acceptedAt:serverTimestamp(),...change});
 for(const patch of [{uid:a.uid},{displayName:'private'},{alias:'illegal'},{alias:'노을고래-5555',extra:1},{tier:2},
   {acceptedAt:new Date(0)},{clearedBattles:51},{clearedBattles:48.5},{bestDamage:-1},{bestDamage:1.5},
   {bestDamage:2**53},{starterDeckId:'fake'},{starterDeckId:null},{difficulty:null},{difficulty:3,tier:3},{clearedBattles:1}]){
  await deny(write(patch));
 }
 await deny(write({},guest));await deny(write({},b));
 await deny(getDoc(doc(b.db,path+'/owners/'+a.uid)));
 await deny(getDoc(doc(a.db,path+'/claims/'+subject.rowKey)));
 await deny(deleteDoc(doc(a.db,entry)));
 await deny(getDocs(query(collection(a.db,path+'/entries'),limit(51))));
 await deny(setDoc(doc(a.db,path+'/owners/'+a.uid),createIdentity()));
 console.log('concurrent updates and denials verified');
 const snapshot={expired:['expired']};
 for(const [i,src] of ['syntaxAtlasHall','syntaxAtlasHallD1','syntaxAtlasHallD2'].entries()){
  let state={board:null};
  for(let j=0;j<(i===0?50:5);j++){
   const key=j===0?a.uid:j===1?'expired':i&&j===4?'unique'+i:'legacy'+j;
   state=makeFirestoreHallUpdate(state.board,{displayName:'PRIVATE_TEST',clearedBattles:j===0?5:26,bestDamage:100},key);
  }
  snapshot[src]={board:state.board,cut:state.cut};
 }
 const broken=structuredClone(snapshot);
 broken.syntaxAtlasHall.cut.count=1;
 assert.equal(planMigration(broken).report.invalid,50);
 const plan=planMigration(snapshot);
 const apply=()=>admin(db=>migrate(plan,{stamp,transaction:fn=>db.runTransaction(tx=>fn({
  get:async p=>(await tx.get(db.doc(p))).data(),set:(p,v)=>tx.set(db.doc(p),v)
 }))}));
 const changes=[await apply(),await apply()];
 assert.deepEqual(changes,[50,0]);
 assert.equal(plan.report.duplicate,6);
 assert.equal(plan.report.expired,3);
 const board=await list();
 assert.equal(board.entries.length,50);
 assert.equal(board.own.bestDamage,800);
 assert.equal(board.own.rank,undefined);
 assert(!JSON.stringify(board).includes('PRIVATE_TEST'));
 assert.deepEqual(board.entries.slice(0,4).map(e=>e.rank),[1,1,1,4]);
 assert.equal(await submit({clearedBattles:26}),'REGISTERED');
 assert.equal((await list()).own.rank,undefined);
 assert.equal(await submit({clearedBattles:26,bestDamage:101}),'REGISTERED');
 assert.equal((await list()).own.rank,4);
 const original=(await list()).own;
 assert.equal(original.nickname,undefined);
 const rename=(score,nickname)=>a.rename(score,nickname,{...options,subject});
 const mine=doc(a.db,entry);
 const accepted=(await getDoc(mine)).data();
 assert.equal(await rename(original,'푸른별7'),'UPDATED');
 const named=(await b.listTop({...options,subject:other})).entries.find(r=>r.owner===subject.rowKey);
 assert.deepEqual(named,{...original,nickname:'푸른별7'});
 assert.deepEqual((await getDoc(mine)).data(),{...accepted,nickname:'푸른별7'});
 assert.equal(await rename(named,'Blue7'),'UPDATED');
 assert.equal(await rename(named,'OldClient'),'STALE');
 assert.equal(await a.rename(named,'Retry',{...options,subject,allowed:async()=>false}).catch(e=>e.code),'cancelled');
 await deny(updateDoc(doc(b.db,entry),{nickname:'Other'}));
 await deny(updateDoc(doc(guest.db,entry),{nickname:'Guest'}));
 for(const nickname of ['',null,7,'<b>','별 명',' 기린','fox\n','a\u200Bb','a\uFEFF','abc1234567890']){
  await deny(updateDoc(mine,{nickname}));
  await deny(write({nickname}));
 }
 for(const patch of [{acceptedAt:serverTimestamp()},{uid:a.uid},{displayName:'private'},
   {bestDamage:1},{starterDeckId:'herald'},{clearedBattles:0},{difficulty:2,tier:2}]){
  await deny(updateDoc(mine,{nickname:'변경',...patch}));
 }
 assert.equal((await list()).own.nickname,'Blue7');
 assert.equal(await submit({clearedBattles:27,difficulty:2,bestDamage:801,nickname:'동명이인'}),'REGISTERED');
 assert.equal(await submit({clearedBattles:27,difficulty:2,bestDamage:801,nickname:'동명이인'},b,other),'REGISTERED');
 assert.equal((await list()).entries.filter(r=>r.nickname==='동명이인').length,2);
 assert.equal(await rename({...original,nickname:'동명이인'},'Earlier'),'STALE');
 // A pre-upgrade client can still improve a named row without leaking it
 // onto a new profile's result.
 assert.equal(await submit({clearedBattles:27,difficulty:2,bestDamage:802}),'REGISTERED');
 assert.equal((await list()).own.nickname,undefined);
 assert.equal(await submit({clearedBattles:27,difficulty:2,bestDamage:803,nickname:'NewUser'}),'REGISTERED');
 assert.equal((await list()).own.nickname,'NewUser');
 for(const [i,nickname] of ['별빛','BlueSky','별빛2026','SkyBlue별빛123'].entries()){
  assert.equal(await submit({clearedBattles:28+i,nickname}),'REGISTERED');
  assert.equal((await list()).own.nickname,nickname);
 }
 console.log('PASS cross-device nickname, immutable rank/time, duplicate names, consent and old clients');
 await configure(false);
 await deny(submit({clearedBattles:50}));
 console.log(JSON.stringify({denials,changes,report:plan.report,rows:board.entries.length,auth:'anonymous',concurrency:true}));
}finally{
 await Promise.all(apps.map(deleteApp));
 await env.cleanup();
}
