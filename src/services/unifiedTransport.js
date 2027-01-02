import {createFirebaseAnonymousAuth} from './firebaseAnonymousAuth.js';
import {HALL_BOARD,validAlias,validNickname,validKey,validScore,compareScores,publicScore,rankScores} from '../../shared/unifiedHall.js';
import {HALL_LIMIT} from '../../shared/hallLocalContract.js';

const failure=code=>Object.assign(Error('공용 기록을 확인하지 못했습니다.'),{code});
const binding=data=>{
 if(!validAlias(data?.alias)||!validKey(data?.rowKey))throw failure('invalid-response');
 return {alias:data.alias,rowKey:data.rowKey};
};
function entry(id,data){
 if(!validKey(id)||!validScore(data,true)||data.tier!==(data.difficulty??1)||
    !Number.isSafeInteger(data.acceptedAt?.seconds)||!Number.isSafeInteger(data.acceptedAt.nanoseconds))
  throw failure('invalid-response');
 return {...publicScore(data),owner:id,accepted:data.acceptedAt.seconds,nanos:data.acceptedAt.nanoseconds,public:true,eligible:true};
}

// One independent best document per anonymous owner. Only the owner can read
// the UID mapping. The public query uses server time and document ID for ties.
export function createUnifiedTransport({enabled=import.meta.env?.VITE_HALL_FIRESTORE_ENABLED==='true',
 auth=createFirebaseAnonymousAuth(),load=()=>import('firebase/firestore')}={}){
 const configured=!!(enabled&&auth.configured);
 async function connect(shouldContinue,expectedUid){
  const check=()=>{if(!configured||!shouldContinue())throw failure('cancelled');};
  check();
  const {app,auth:session,uid}=await auth.getClient({expectedUid,shouldContinue,withSession:true});
  const api=await load(),db=api.getFirestore(app);
  const active=()=>{
   check();
   if(!session.currentUser?.isAnonymous||session.currentUser.uid!==uid)throw failure('AUTH_CHANGED');
  };
  active();
  return {api,db,uid,active,owner:api.doc(db,HALL_BOARD+'/owners/'+uid)};
 }
 async function identity(preferred,{shouldContinue,expectedUid}){
  const {api,db,uid,owner,active}=await connect(shouldContinue,expectedUid);
  let claiming=false;
  const info=await api.runTransaction(db,async tx=>{
   active();
   const snapshot=await tx.get(owner);
   active();
   if(snapshot.exists())return binding(snapshot.data());
   claiming=true;
   tx.set(owner,binding(preferred));
   tx.set(api.doc(db,HALL_BOARD+'/claims/'+preferred.rowKey),{uid});
   return binding(preferred);
  }).catch(async error=>{
   // Two tabs can both read a missing mapping. Only adopt a committed
   // response from this authenticated owner's private document.
   active();
   if(!claiming||error.code!=='permission-denied')throw error;
   const actual=await api.getDocFromServer(owner);
   if(!actual.exists())throw error;
   return binding(actual.data());
  });
  active();return {...info,uid};
 }
 async function submit(record,{subject,shouldContinue,allowed}){
  const data=publicScore(record);
  if(!validScore(data)||data.alias!==subject.alias)throw failure('invalid-argument');
  const {api,db,active,owner}=await connect(shouldContinue,subject.uid);
  const ref=api.doc(db,HALL_BOARD+'/entries/'+subject.rowKey);
  let writing=false;
  return api.runTransaction(db,async tx=>{
   writing=false;
   active();
   const info=binding((await tx.get(owner)).data());
   if(info.rowKey!==subject.rowKey||info.alias!==subject.alias)throw failure('AUTH_CHANGED');
   const previous=await tx.get(ref);
   if(!await allowed())throw failure('cancelled');
   active();
   if(previous.exists()&&compareScores(data,entry(subject.rowKey,previous.data()))>=0)return 'KEPT';
   writing=true;
   tx.set(ref,{...data,tier:data.difficulty,acceptedAt:api.serverTimestamp()});
   return 'REGISTERED';
  }).catch(async error=>{
   // Firestore may check strict-improvement rules before reporting a
   // transaction conflict. Read back only after a verified attempted write.
   // A real permission failure or an unchanged lower score remains a failure.
   active();
   if(!writing||error.code!=='permission-denied'||!await allowed())throw error;
   const latest=await api.getDocFromServer(ref);
   active();
   if(!latest.exists()||!await allowed())throw error;
   const winner=entry(subject.rowKey,latest.data());
   if(winner.alias!==subject.alias||compareScores(data,winner)<0)throw error;
   return 'KEPT';
  });
 }
 // The local service has to identify the winning profile first. Repeat the
 // comparison inside the write transaction so an intervening win is safe.
 async function rename(expected,nickname,{subject,shouldContinue,allowed}){
  if(!validNickname(nickname)||!validScore(expected)||expected.alias!==subject.alias)throw failure('invalid-argument');
  const {api,db,active,owner}=await connect(shouldContinue,subject.uid);
  const ref=api.doc(db,HALL_BOARD+'/entries/'+subject.rowKey);
  return api.runTransaction(db,async tx=>{
   active();
   const info=binding((await tx.get(owner)).data());
   if(info.rowKey!==subject.rowKey||info.alias!==subject.alias)throw failure('AUTH_CHANGED');
   const previous=await tx.get(ref);
   if(!await allowed())throw failure('cancelled');
   active();
   if(!previous.exists())return 'STALE';
   const row=entry(subject.rowKey,previous.data());
   if(row.alias!==expected.alias||row.difficulty!==expected.difficulty||
      row.starterDeckId!==expected.starterDeckId||compareScores(row,expected)!==0)return 'STALE';
   if(row.nickname===nickname)return 'UPDATED';
   if(row.nickname!==expected.nickname)return 'STALE';
   tx.update(ref,{nickname});
   return 'UPDATED';
  });
 }
 async function listTop({subject,shouldContinue}){
  const {api,db,active}=await connect(shouldContinue,subject.uid);
  const ref=api.collection(db,HALL_BOARD+'/entries');
  const result=await api.getDocsFromServer(api.query(ref,api.orderBy('clearedBattles','desc'),api.orderBy('tier','desc'),
   api.orderBy('bestDamage','desc'),api.orderBy('acceptedAt','asc'),api.orderBy(api.documentId(),'asc'),api.limit(HALL_LIMIT)));
  active();
  const entries=rankScores(result.docs.map(doc=>entry(doc.id,doc.data())));
  let own=entries.find(row=>row.owner===subject.rowKey);
  if(!own&&entries.length===HALL_LIMIT){
   const doc=await api.getDocFromServer(api.doc(ref,subject.rowKey));active();
   if(doc.exists())own=entry(doc.id,doc.data());
  }
  return {entries,own};
 }
 return {configured,identity,submit,rename,listTop};
}
