// Synthetic protocol-1 requests. No production SDK config or DS Soccer game code.
import assert from 'node:assert/strict';
import {HALL_BOARD_PATH,HALL_CUT_PATH,makeFirestoreHallUpdate,firestoreHallCut} from '../shared/firestoreHallContract.js';

const rooms='artifacts/default-app-id/public/data/dssoccer_rooms_v1';
const code='4821';
const lobby={code,hostUid:'host',protocolVersion:1,roomInstanceId:'instance',sessionId:'round1',
 status:'WAITING',phase:'LOBBY',acceptingPlayers:true,syncSerial:0};
const score={displayName:'랭킹검사',clearedBattles:8,bestDamage:120};
const zero={speed:0,technique:0,kick:0,physical:0,intelligence:0};

export async function testSoccerCoexistence({flow,environment,dbFor,firestoreSDK,assertFails,submitClient}) {
 const {doc,collection,getDocFromServer:get,getDocsFromServer:list,where,query,runTransaction,
  setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp:now}=firestoreSDK;
 const host=dbFor('host'),student=dbFor('s1'),other=dbFor('s2'),hall=dbFor('hall');
 const guest=environment.unauthenticatedContext().firestore();
 const room=db=>doc(db,rooms,code);
 const players=db=>collection(room(db),'participants');
 const joined=db=>query(players(db),where('status','==','joined'));
 const member=(db,id='s1')=>doc(players(db),id);
 const read=async ref=>(await get(ref)).data();
 const initial=uid=>({
  uid,name:'참가자',source:'student',preferredPosition:'FLEX',team:null,status:'joined',
  joinedAt:now(),updatedAt:now(),version:'2.5.42',quizAnswers:{PRE_QUIZ:{},BREAK25:{},HALF:{},BREAK70:{}},
  startAllocation:zero,statsBonus:zero,breakAllocations:{},breakReady:{},buildReady:false,
  breakScores:{},breakPoints:{},preQuizCorrect:0,preQuizPoints:0,totalQuizCorrect:0,totalGrowthEarned:0,
  growthFocus:'BALANCED',preferredRole:'AUTO',roleReady:false,formationVotes:{},tacticVotes:{},quizFlushAck:null,
  lineupStatus:'UNSET',assignedRole:null,assignedTacticalRole:null,shirtNumber:null,
  clientView:{phase:'LOBBY',sessionId:lobby.sessionId,syncSerial:0,sessionStartedAtMs:0,quiz:null}
 });
 const join=(db,id='s1')=>setDoc(member(db,id),initial(id),{merge:true});
 const patch=(db,data,id='s1')=>updateDoc(member(db,id),{...data,updatedAt:now()});
 const reserve=()=>runTransaction(host,async tx=>{
  assert.equal((await tx.get(room(host))).exists(),false);
  tx.set(room(host),{...lobby,createdAt:now(),updatedAt:now()});
 });
 await flow('G: reserve a missing room and enforce host ownership',async()=>{
  await assertFails(get(room(guest)));
  await assertFails(setDoc(room(guest),lobby));
  await assertFails(setDoc(room(other),lobby));
  await assertFails(setDoc(doc(host,rooms,'invalid'),{...lobby,code:'invalid'}));
  await assertFails(setDoc(room(host),{...lobby,code:'1234'}));
  await reserve();
  assert.equal((await read(room(student))).phase,'LOBBY');
  await assertFails(list(collection(host,rooms)));
  await assertFails(updateDoc(room(host),{hostUid:'s1'}));
  await assertFails(updateDoc(room(student),{hostUid:'s1'}));
  await assertFails(updateDoc(room(other),{phase:'Q1'}));
  await assertFails(deleteDoc(room(hall)));
  await assertFails(setDoc(doc(room(host),'sessions','unused'),{protocolVersion:2}));
  await assertFails(setDoc(doc(host,'artifacts/default-app-id/public/data/other_rooms/4821'),lobby));
 });
 await flow('H: check joined roster before and after entry, rejoin, full and kick',async()=>{
  await reserve();
  assert.equal((await get(member(student))).exists(),false);
  assert.equal((await list(joined(student))).size,0);
  await assertFails(list(joined(guest)));
  await assertFails(join(guest));
  await assertFails(join(other,'s1'));
  await assertFails(setDoc(member(student),{...initial('s1'),uid:'s2'}));
  await assertFails(setDoc(member(student),{...initial('s1'),team:'blue'}));
  await assertFails(setDoc(member(student),{...initial('s1'),preQuizPoints:9}));
  await join(student);
  assert.equal((await list(joined(student))).size,1);
  assert.equal((await list(joined(other))).size,1);
  await join(other,'s2');
  assert.equal((await list(joined(other))).size,2);
  await assertFails(list(players(student)));
  await assertFails(get(member(other)));
  await patch(student,{status:'left',leftAt:now()});
  assert.equal((await list(joined(other))).size,1);
  assert.equal((await list(players(host))).size,2);
  await join(student);
  await patch(student,{status:'full',rejectedAt:now()});
  await join(student);
  await patch(host,{status:'kicked'});
  await assertFails(join(student));
  await assertFails(patch(student,{status:'joined'}));
  await assertFails(patch(student,{quizAnswers:{}}));
 });
 await flow('I: fresh client reads, answers, allocation, role and votes stay student-scoped',async()=>{
  await reserve();await join(student);
  await updateDoc(room(host),{phase:'PRE_QUIZ',acceptingPlayers:false,syncSerial:1});
  await patch(host,{team:'blue',clientView:{sessionId:'round1',phase:'PRE_QUIZ',syncSerial:2}});
  await assertFails(join(other,'s2'));
  await assertFails(list(joined(other)));
  const fresh=dbFor('s1');
  assert.equal((await read(member(fresh))).team,'blue');
  await runTransaction(fresh,async tx=>{
   const [r,p]=await Promise.all([tx.get(room(fresh)),tx.get(member(fresh))]);
   assert.equal(r.data().status,'WAITING');assert.equal(p.data().status,'joined');
   tx.update(member(fresh),{'quizAnswers.PRE_QUIZ.0':1,lastQuizAnswer:'PRE_QUIZ:0',
    'inputMeta.PRE_QUIZ:PRE_QUIZ':{seq:1},updatedAt:now()});
  });
  await patch(fresh,{version:'2.5.42',quizFlushAck:'quiz-close',stageCloseAck:'close'});
  await patch(host,{preQuizPoints:1});
  await updateDoc(room(host),{phase:'BUILD'});
  await patch(fresh,{buildReady:true,startAllocation:{...zero,speed:1},growthFocus:'SPEED',buildPresetVersion:1});
  await updateDoc(room(host),{phase:'ROLE_SELECT'});
  await patch(fresh,{preferredRole:'AUTO',roleReady:true});
  await updateDoc(room(host),{phase:'FORMATION_VOTE'});
  await patch(fresh,{'formationVotes.Q1':'433','voteMeta.Q1.FORMATION':{seq:2}});
  await updateDoc(room(host),{phase:'TACTIC_VOTE'});
  await patch(fresh,{'tacticVotes.Q1':'BALANCED','voteMeta.Q1.TACTIC':{seq:3}});
  await updateDoc(room(host),{phase:'Q1'});
  const directive={sessionId:lobby.sessionId,phase:'Q1',key:'',seq:4,at:1234,band:'DEF',directive:'COVER'};
  await patch(fresh,{'inputMeta.Q1:':directive});
  await assertFails(patch(other,{'inputMeta.Q1:':directive}));
  await updateDoc(room(host),{phase:'BREAK_BUILD'});
  await patch(fresh,{'breakReady.HALF':true,'breakAllocations.HALF':zero});
  for(const data of [{team:'red'},{uid:'s2'},{clientView:{}},{preQuizPoints:9},{assignedRole:'GK'},
    {statsBonus:{speed:99}},{hostWriteVersion:{}},{unknown:true}]){
   await assertFails(patch(fresh,data));
  }
  await assertFails(patch(other,{buildReady:false}));
  await assertFails(deleteDoc(member(fresh)));
  const current=await read(member(host));
  assert.equal(current.quizAnswers.PRE_QUIZ[0],1);
  assert.deepEqual(current.inputMeta['Q1:'],directive);
  assert.equal(current.formationVotes.Q1,'433');assert.equal(current.tacticVotes.Q1,'BALANCED');
  assert.equal(current.team,'blue');assert.equal(current.preQuizPoints,1);
 });
 await flow('J: 30 players, simultaneous Hall submission, host mirrors and room cleanup',async()=>{
  await reserve();
  const ids=Array.from({length:30},(_,i)=>'player'+i);
  await Promise.all(ids.map(id=>join(dbFor(id),id)));
  assert.equal((await list(players(host))).size,30);
  const phase='Q1',view={phase,sessionId:lobby.sessionId,syncSerial:1};
  await Promise.all([
   submitClient('hall',score),
   runTransaction(host,async tx=>{
    const refs=ids.map(id=>member(host,id));
    const snaps=await Promise.all([room(host),...refs].map(ref=>tx.get(ref)));
    assert.equal(snaps.every(s=>s.exists()),true);
    tx.set(room(host),{...view,acceptingPlayers:false},{merge:true});
    for(const ref of refs)tx.set(ref,{clientView:view,team:'blue',hostWriteVersion:{serial:1}},
      {mergeFields:['clientView','team','hostWriteVersion']});
   })
  ]);
  const roster=await list(players(host));
  assert.equal(roster.size,30);
  assert.ok(roster.docs.every(row=>row.data().clientView.phase===phase && row.data().team==='blue'));
  const board=await read(doc(hall,HALL_BOARD_PATH));
  assert.deepEqual(board.order,['hall']);
  await updateDoc(room(host),{status:'CLOSED',phase:'CLOSED'});
  await assertFails(patch(dbFor(ids[0]),{roleReady:true},ids[0]));
  const batch=writeBatch(host);for(const row of roster.docs)batch.delete(row.ref);
  await batch.commit();assert.equal((await list(players(host))).size,0);
  await deleteDoc(room(host));assert.equal((await get(room(host))).exists(),false);
  assert.deepEqual(await read(doc(hall,HALL_BOARD_PATH)),board);
  assert.deepEqual(await read(doc(hall,HALL_CUT_PATH)),firestoreHallCut(board));
 });
 await flow('K: invalid cross-game batches roll back both ways',async()=>{
  await reserve();await join(student);
  const update=makeFirestoreHallUpdate(null,score,'hall');
  const combined=writeBatch(hall);
  combined.set(doc(hall,HALL_BOARD_PATH),update.board);
  combined.set(doc(hall,HALL_CUT_PATH),update.cut);
  combined.update(room(hall),{phase:'CLOSED'});
  await assertFails(combined.commit());
  for(const path of [HALL_BOARD_PATH,HALL_CUT_PATH])assert.equal((await get(doc(hall,path))).exists(),false);
  assert.equal((await read(room(host))).phase,'LOBBY');
  await submitClient('hall',score);
  const otherBatch=writeBatch(host);
  otherBatch.update(member(host),{team:'red'});
  otherBatch.delete(doc(host,HALL_BOARD_PATH));
  await assertFails(otherBatch.commit());
  assert.equal((await read(member(student))).team,null);
  assert.deepEqual(await read(doc(hall,HALL_BOARD_PATH)),update.board);
  assert.deepEqual(await read(doc(hall,HALL_CUT_PATH)),update.cut);
 });
 await flow('L: late arrival waits for a reopened lobby and retains host-only fields',async()=>{
  await reserve();
  const first=initial('s1');
  await assertFails(setDoc(member(student),{...first,preferredPosition:'other'}));
  await assertFails(setDoc(member(student),{...first,clientView:{...first.clientView,match:{}}}));
  await assertFails(setDoc(member(student),{...first,clientView:{...first.clientView,sessionStartedAtMs:1}}));
  await assertFails(setDoc(member(student),{...first,quizAnswers:{...first.quizAnswers,PRE_QUIZ:{0:1}}}));
  await join(student);
  await assertFails(patch(student,{status:'late'}));
  await updateDoc(room(host),{phase:'Q1',acceptingPlayers:false});
  await patch(host,{status:'late',clientView:{...first.clientView,phase:'Q1',match:{clock:45}}});
  await assertFails(join(student));
  await updateDoc(room(host),{phase:'LOBBY',acceptingPlayers:true});
  await assertFails(setDoc(member(student),{...initial('s1'),clientView:{...first.clientView,match:{clock:2}}},{merge:true}));
  await join(student);
  const current=await read(member(host));
  assert.equal(current.status,'joined');
  assert.equal(current.clientView.match.clock,45);
  await patch(host,{status:'kicked'});
  await assertFails(join(student));
 });
 await flow('M: retired and unrelated paths deny clients without losing stored records',async()=>{
  // Illustrative paths in the disposable emulator only. This is not a migration.
  const paths=['jump_king_ranking/old','leaderboard/old','dsgames-ranking-v1/old',
   'artifacts/dsgames-ranking-v1/public/data/leaderboard/old',
   'artifacts/default-app-id/public/data/dsgames-ranking-v1/old',
   'syntaxAtlasHall/board/history/old','unrelated/old'];
  const prior={value:'preserve'};
  await environment.withSecurityRulesDisabled(async context=>{
   const db=context.firestore();
   for(const path of paths)await setDoc(doc(db,path),prior);
  });
  await reserve();await join(student);await submitClient('hall',score);
  for(const db of [guest,host,hall]){
   for(const path of paths){
    const ref=doc(db,path);
    await assertFails(get(ref));await assertFails(list(ref.parent));
    await assertFails(setDoc(doc(ref.parent,'new'),{value:'new'}));
    await assertFails(updateDoc(ref,{value:'changed'}));await assertFails(deleteDoc(ref));
   }
  }
  await environment.withSecurityRulesDisabled(async context=>{
   const db=context.firestore();
   for(const path of paths)assert.deepEqual(await read(doc(db,path)),prior);
  });
 });
}
