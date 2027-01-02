import test from 'node:test';
import assert from 'node:assert/strict';
import {UnifiedHall} from '../src/services/unifiedHall.js';
import {emptyHallState} from '../src/services/hallOfFame.js';
import {buildBestAttackSnapshot,buildClearRecord} from '../src/services/clearLeaderboard.js';
import {GRADING_POLICY} from '../src/data/betaPolicy.js';
import {DIFFICULTY_RULESETS} from '../shared/hallLocalContract.js';
import {compareScores} from '../shared/unifiedHall.js';

const profile={playerId:'private-owner',displayName:'PRIVATE'};
function run(n=49,power=1000,id='run-ended'){
 const r={version:'0.14.0',playFeedbackPolicy:'play-feedback.0.15.0',runId:id,gradingPolicy:GRADING_POLICY,config:{starterDeckId:'traveler',bossPolicy:'boss.095.v1',difficulty:1},revision:20,status:n===50?'CONTENT_COMPLETE':'DEFEAT',progress:{battleNumber:Math.min(n+1,50),stageId:'stage.final',contentBoundary:n===50?'FINAL50_CLEAR':null},settlementIds:Array.from({length:n},(_,i)=>`${id}:${i+1}:VICTORY`),finale:{}};
 r.finale.bestAttackSnapshot=buildBestAttackSnapshot({run:r,resolution:{attackId:id+'.attack',accepted:true,status:'VALID',finalPower:power,actualHpLoss:1,overkill:power-1,versions:{language:'0.14.0',balance:'0.10.2'},sentenceSnapshot:{orderedTokens:[{cardDefId:'card.i',lexemeId:'lex.i',selectionId:'form.i',surface:'I'},{cardDefId:'card.run',lexemeId:'lex.run',selectionId:'form.run.past',surface:'ran'}],punctuation:[]}}});
 if(n===50){r.clearKind='FINAL_CLEAR';r.finale.clearRecord=buildClearRecord({runId:id,playerId:profile.playerId,displayName:profile.displayName,campaignVersion:r.version,rulesetId:DIFFICULTY_RULESETS[0],bestAttackSnapshot:r.finale.bestAttackSnapshot,completionEvidence:{boundary:'FINAL50_CLEAR',phaseClearReceipts:[48,49,50].map(battleNumber=>({battleNumber,runId:id,settlementId:`${id}:${battleNumber}:VICTORY`}))},eligible:true});}
 return r;
}

function sandbox(){
 let state=emptyHallState(),remote=null;
 const uid='PRIVATE_UID',calls=[],history=new Set();
 const rows=new Map();
 const store={available:true,rows,getDeviceRun:async(player,id)=>rows.get(JSON.stringify([player,id])),getHallState:async()=>structuredClone(state),async updateHallState(fn,archive){
  const id=archive?.deviceRun?.candidate.runId;
  state=fn(structuredClone(state),history.has(id));
  if(id&&!history.has(id)){
   history.add(id);
   rows.set(JSON.stringify([archive.deviceRun.playerId,id]),{kind:'DEVICE_RUN',...structuredClone(archive.deviceRun)});
  }
  return structuredClone(state);
 }};
 const transport={configured:true,identity:async({alias,rowKey})=>({alias,rowKey,uid}),async submit(score,{allowed}){
  assert(await allowed());
  calls.push(score);
  if(remote&&compareScores(score,remote)>=0)return 'KEPT';
  remote=score;return 'REGISTERED';
 }};
 const restart=()=>new UnifiedHall({store,transport});
 const service=restart();
 async function end(id,n,power,player=profile,configure=()=>{}){
  const r=run(n,power,id);
  configure(r);
  const participate=await service.begin(player.playerId,r);
  await service.capture(r,player,{participate});return r;
 }
 return {calls,transport,service,restart,end,store,history};
}
test('0921 automatic loss, local history, offline restart, lost reply, same wins damage, full clear',async()=>{
 const {calls,transport,service,restart,end,history}=sandbox();
 const playerId=profile.playerId;
 assert((await service.preference(playerId)).allowed);
 await end('private-run',6,3000);
 assert.deepEqual(calls,[]);
 const send=transport.submit;
 transport.submit=async(...args)=>{await send(...args);throw Error('reply lost');};
 assert((await service.flush()).retryable);
 transport.submit=send;
 const next=restart();
 await Promise.all([next.flush(),next.flush()]);
 assert.equal(calls.length,2);
 assert.deepEqual(calls[0],calls[1]);
 assert.deepEqual(Object.keys(calls[0]).sort(),['alias','bestDamage','clearedBattles','difficulty','starterDeckId']);
 assert.equal(calls[0].bestDamage,3000);
 assert.doesNotMatch(JSON.stringify(calls),/private|I ran/i);
 await end('minor',6,100);await next.flush();assert.equal(calls.length,2);
 await end('better',6,9000);await next.flush();assert.equal(calls.at(-1).bestDamage,9000);
 const clear=await end('victory',50,500);await service.capture(clear,profile,{participate:true});await next.flush();
 assert.equal(calls.length,4);assert.equal(calls.at(-1).clearedBattles,50);assert.equal(history.size,4);
 assert.equal((await next.getStatus({playerId})).state,'REGISTERED');
});
test('0921 no retroactive approval, no public leak on restored/private/abandoned/QA, fresh after opt-in',async()=>{
 const {service,end,restart,calls,store}=sandbox(),id=profile.playerId;
 await store.updateHallState(s=>({...s,participation:{[JSON.stringify(id)]:false},pending:{old:{playerId:id}}}));
 assert.equal((await restart().preference(id)).allowed,false);
 await end('opted',44,4000);
 await service.setParticipation(id,true);
 const mid=run(30,2000,'mid');assert(await service.begin(id,mid));
 await service.setParticipation(id,false);await service.setParticipation(id,true);
 await restart().capture(mid,profile,{participate:true});
 await restart().capture(run(35,5000,'import'),profile,{participate:true,restored:true});
 await end('practice',4,100,profile,r=>r.config.practice=true);
 await end('old',5,500,profile,r=>r.gradingPolicy='grading.0920.v1');
 const pause=run(40,1000,'abandon');pause.status='BATTLE';await service.begin(id,pause);
 await service.capture(pause,profile,{participate:true});
 await service.flush();assert.equal(calls.length,0);
 await end('fresh',2,150);await restart().flush();assert.equal(calls.length,1);
 await end('later',3,190);await service.setParticipation(id,false);await restart().flush();assert.equal(calls.length,1);
});
test('0921 per-profile cancellation, auth change quarantine, offline race and invalid schema',async()=>{
 const {service,transport,end,calls,restart}=sandbox();
 await end('first',6,3000);await end('second',4,800,{...profile,playerId:'other'});
 await service.setParticipation(profile.playerId,false);await restart().flush();
 assert.deepEqual(calls.map(r=>r.clearedBattles),[4]);
 await end('third',7,400,{...profile,playerId:'other'});
 const original=transport.identity;
 transport.identity=async p=>({...await original(p),uid:'different'});
 const result=await service.flush();
 assert.equal(result.retryable,false);assert.equal((await service.getStatus({playerId:'other'})).state,'REJECTED');
 await restart().flush();assert.equal(calls.length,1);
 transport.identity=original;await service.retry('other');
 const real=transport.submit;
 transport.submit=async(score,{allowed})=>{
  await restart().setParticipation('other',false);
  assert.equal(await allowed(),false);throw Object.assign(Error(),{code:'cancelled'});
 };
 await service.flush();transport.submit=real;await service.flush();assert.equal(calls.length,1);
});

test('0921 expired credential is recoverable, denied writes wait for manual retry, disabled clients stay private',async()=>{
 const {service,transport,end,calls,restart,history}=sandbox();
 const {playerId}=profile;
 const login=transport.identity;
 await end('offline-loss',3,1200);
 transport.identity=async()=>{throw Object.assign(Error(),{code:'auth/user-token-expired'});};
 assert.equal((await service.flush()).retryable,true);
 assert.equal((await service.getStatus({playerId})).state,'PENDING');
 assert.equal(calls.length,0);
 transport.identity=login;
 await restart().flush();assert.equal(calls.length,1);
 await end('denied',4,1300);
 const submit=transport.submit;
 let attempts=0;
 transport.submit=async()=>{attempts++;throw Object.assign(Error(),{code:'permission-denied'});};
 assert.equal((await service.flush()).retryable,false);
 for(let i=0;i<3;i++)await restart().flush();
 assert.equal(attempts,1);
 assert.equal((await service.getStatus({playerId})).state,'REJECTED');
 transport.submit=submit;await service.retry(playerId);await service.flush();
 assert.equal(calls.length,2);
 transport.configured=false;
 const disabled=restart(),lost=run(49,9000,'local');
 assert.equal(await disabled.begin(playerId,lost),false);
 await disabled.capture(lost,profile,{participate:true});
 assert.equal((await disabled.getStatus({playerId})).state,'UNCONFIGURED');
 transport.configured=true;await restart().flush();
 assert.equal(calls.length,2);
 assert.equal(history.size,3);
});

test('0923 • a confirmed public name belongs to the scoring profile, even after offline restart',async()=>{
 const {service,restart,store,calls,transport}=sandbox();
 const a={playerId:'a',displayName:'local student A'},b={playerId:'b',displayName:'private student B'};
 const names=new Map([['a',a],['b',b]]);
 store.getProfile=async id=>names.get(id)??null;
 const start=async(player,nickname,n,serial)=>{
  const r=run(n,100,serial);
  const participate=await service.begin(player.playerId,r,{newProfile:true,nickname});
  await service.capture(r,player,{participate});
 };
 await start(a,'  책여행자7  ',23,'a-1');
 await start(b,'BlueFox',21,'b-1');
 assert.equal((await service.preference('b')).nickname,'BlueFox');
 assert.equal(calls.length,0);
 await restart().flush();
 assert.deepEqual(calls.map(s=>s.nickname),['책여행자7','BlueFox']);
 assert.doesNotMatch(JSON.stringify(calls),/student|private|playerId|displayName|runId/);
 assert.equal(await service.confirmNickname('b','두번째'),false);
 const namesChanged=[];
 transport.rename=async(expected,name,{allowed})=>{
  assert.ok(await allowed());namesChanged.push([expected.nickname,name]);return 'UPDATED';
 };
 assert.equal(await service.confirmNickname('a','새별'),true);
 await restart().flush();
 assert.deepEqual(namesChanged,[['책여행자7','새별']]);
 await start(b,'BlueFox',40,'b-2');
 await service.setParticipation('b',false);
 await service.confirmNickname('a','나중에');
 names.delete('a');
 await restart().flush();
 assert.equal(calls.length,2);
 assert.equal(namesChanged.length,1);
 assert.equal((await store.getHallState()).public21.profiles['"a"'],undefined);
});

test('0923 • an unambiguous earlier winning receipt can opt in once. No implicit publication or transfer',async()=>{
 const {service,store,transport,end,restart,calls}=sandbox();
 const id=profile.playerId;
 await end('old',17,500);await service.flush();
 assert.equal(calls[0].nickname,undefined);
 await store.updateHallState(s=>{delete s.public21.winner;return s;});
 assert.equal((await service.preference(id)).confirmed,false);
 assert.equal(await service.confirmNickname('unrelated','별빛'),false);
 assert.equal(await service.confirmNickname(id,'여행가'),true);
 const renamed=[];
 transport.rename=async(expected,name,{allowed})=>{
  assert.ok(await allowed());assert.deepEqual(expected,calls[0]);renamed.push(name);return 'UPDATED';
 };
 await restart().flush();
 assert.deepEqual(renamed,['여행가']);
 assert.equal((await service.preference(id)).confirmed,true);
 await service.confirmNickname(id,'취소할이름');
 await service.setParticipation(id,false);
 await restart().flush();
 assert.deepEqual(renamed,['여행가']);
 assert.equal(calls.length,1);
});

test('0923 • invalid public names, tutorial and deleted profile outbox',async()=>{
 const {service,end,calls,store}=sandbox();
 for(const n of ['',' ','a\u200b','a\n','<b>','a b','x'.repeat(13),'\uFEFFabc','학교\t']){
  await assert.rejects(service.confirmNickname('p',n),{code:'invalid-argument'});
 }
 const guide={...run(2,1,'intro'),tutorialSession:{active:true}};
 assert.equal(await service.begin('p',guide,{newProfile:true,nickname:'연습생'}),false);
 assert.equal((await service.preference('p')).nickname,'연습생');
 await end('deleted',3,1000);
 store.getProfile=async()=>null;
 await service.flush();
 assert.equal(calls.length,0);
 assert.equal((await store.getHallState()).public21.profiles[JSON.stringify(profile.playerId)],undefined);
});

const ownerId=profile.playerId;
const readAccount=async(store,id=ownerId)=>(await store.getHallState()).public21.profiles[JSON.stringify(id)];
const denied=()=>Object.assign(Error('test'),{code:'permission-denied'});

test('0924 • offline first score and queued improvement use latest confirmed name, without renaming old score',async()=>{
 const {store,service,restart,end,calls}=sandbox();
 for(const [n,name] of [[31,'새별명'],[32,'BlueStar12']]){
  await service.confirmNickname(ownerId,'예전별명');
  await end('score'+n,n,1200);
  assert.equal(await restart().confirmNickname(ownerId,name),true);
  assert.equal((await readAccount(store)).pending.score.nickname,name);
  await restart().flush();
  assert.equal(calls.at(-1).nickname,name);
  assert.equal(calls.at(-1).clearedBattles,n);
  assert.equal((await readAccount(store)).rename,undefined);
 }
 assert.equal(calls.length,2);
});

test('0924 • committed old name converges across both submit and rename callbacks, without re-sending score',async()=>{
 const {store,service,restart,end,calls,transport}=sandbox();
 await service.confirmNickname(ownerId,'첫별');
 await end('inflight',34,1300);
 const send=transport.submit,renames=[];
 transport.submit=async(...args)=>{
  const result=await send(...args);
  await restart().confirmNickname(ownerId,'두별');
  return result;
 };
 transport.rename=async(expected,name,{allowed})=>{
  assert(await allowed());renames.push([expected.nickname,name]);
  if(name==='두별')await restart().confirmNickname(ownerId,'세별');
  return 'UPDATED';
 };
 await service.flush();
 assert.deepEqual(renames,[['첫별','두별'],['두별','세별']]);
 assert.equal((await readAccount(store)).publicBest.nickname,'세별');
 assert.equal(calls.length,1);
});

test('0924 • change before transaction validation, and stale TOP reads, cannot resurrect previous nickname',async()=>{
 const {service,transport,restart,end,calls}=sandbox();
 await service.confirmNickname(ownerId,'Blue');
 await end('before-write',21,1500);
 const send=transport.submit;
 transport.submit=async(score,options)=>{
  if(score.nickname==='Blue'){
   await restart().confirmNickname(ownerId,'Green');
   if(!await options.allowed())throw Object.assign(Error(),{code:'cancelled'});
  }
  return send(score,options);
 };
 transport.listTop=async()=>{await restart().flush();return {entries:[]};};
 await assert.rejects(service.listTop(),{code:'cancelled'});
 assert.equal(await service.cached(),null);
 assert.deepEqual(calls.map(x=>x.nickname),['Green']);
});

async function from923(){
 const box=sandbox(),{service,store,end}=box;
 await service.confirmNickname(ownerId,'하늘7');
 await end('prior-loss',22,1500);
 await service.bind(()=>true);
 // Old releases didn't store a failure reason. Use their exact device receipt + outbox format.
 const row=store.rows.values().next().value;
 row.appVersion='0.90.23';
 await store.updateHallState(s=>{
  const a=s.public21.profiles[JSON.stringify(ownerId)];
  a.status='REJECTED';a.nickname='강물8';return s;
 });
 return {...box,row};
}
test('0924 • valid v23 rejection is recovered once across restarts, manual retry still available',async()=>{
 const {restart,transport,store,calls}=await from923();
 const send=transport.submit;
 let count=0;
 transport.submit=async()=>{count++;throw denied();};
 for(let i=0;i<3;i++)await restart().flush();
 assert.equal(count,1);
 assert.equal((await readAccount(store)).status,'REJECTED');
 transport.submit=send;await restart().retry(ownerId);await restart().flush();await restart().flush();
 assert.deepEqual(calls.map(c=>c.nickname),['강물8']);
 assert.equal((await readAccount(store)).status,'REGISTERED');
});
test('0924 • recovery does not promote private, missing, excluded, unrelated, invalid, imported or sent records',async()=>{
 for(const change of ['off','missing','excluded','deleted','uid','device','alias','score','badName','restored','sent','otherVersion']){
  const {restart,service,store,calls,row}=await from923();
  if(change==='off')await service.setParticipation(ownerId,false);
  if(change==='missing')store.rows.clear();
  if(change==='deleted')store.getProfile=async()=>null;
  if(change==='score')row.candidate.bestDamage++;
  if(change==='restored')row.endedAt=null;
  if(change==='otherVersion')row.appVersion='0.90.22';
  await store.updateHallState(s=>{
   const a=s.public21.profiles[JSON.stringify(ownerId)];
   if(change==='excluded')s.excludedRunIds.push('prior-loss');
   if(change==='uid'||change==='device')a.pending[change]='unrelated';
   if(change==='alias')a.pending.score.alias='other';
   if(change==='sent')a.sent=a.pending.runId;
   if(change==='badName')a.pending.score.nickname='X Y';
   return s;
  });
  await restart().flush();
  assert.equal(calls.length,0,change);
 }
});
test('0924 • rejection belongs to one request, even for identically named profiles',async()=>{
 const {restart,service,transport,end,store,calls}=sandbox();
 for(const [playerId,n] of [[ownerId,20],['B',21]]){
  await service.confirmNickname(playerId,'같은이름');
  await end('attempt'+n,n,1400,{...profile,playerId});
 }
 const send=transport.submit;
 transport.submit=async(score,options)=>{
  if(score.clearedBattles===20)throw denied();
  return send(score,options);
 };
 await restart().flush();
 assert.equal((await readAccount(store)).status,'REJECTED');
 assert.equal((await readAccount(store,'B')).status,'REGISTERED');
 assert.equal(calls.length,1);
 assert.equal(await service.confirmNickname(ownerId,'바꾼이름'),false);
 assert.equal(await service.confirmNickname('B','다른이름'),true);
});

test('0924 • a confirmed 0.9.23 pending name is reconciled before any network submission',async()=>{
 const {restart,store,calls}=await from923();
 await store.updateHallState(s=>{s.public21.profiles[JSON.stringify(ownerId)].status='PENDING';return s;});
 await restart().flush();
 assert.deepEqual(calls.map(x=>x.nickname),['강물8']);
});
test('0924 • legacy rejected rename uses the winning receipt once and never repeats a permanent failure',async()=>{
 const {restart,store,calls,end,service,transport}=sandbox();
 await end('alias',2,111);await service.flush();
 await service.confirmNickname(ownerId,'은빛');
 await store.updateHallState(s=>{s.public21.profiles[JSON.stringify(ownerId)].rename.rejected=true;return s;});
 let attempts=0;
 transport.rename=async(expected,name,{allowed})=>{
  assert(await allowed());assert.deepEqual(expected,calls[0]);assert.equal(name,'은빛');
  if(!attempts++)throw denied();
  return 'UPDATED';
 };
 for(let i=0;i<3;i++)await restart().flush();
 assert.equal(attempts,1);
 await service.retry(ownerId);await restart().flush();
 assert.equal((await readAccount(store)).publicBest.nickname,'은빛');
 assert.equal(attempts,2);assert.equal(calls.length,1);
});
test('0924 • a better remote score cannot be claimed by a recovered profile',async()=>{
 const {restart,store,calls,transport}=await from923();
 transport.submit=async(score,{allowed})=>{
  assert(await allowed());calls.push(score);return 'KEPT';
 };
 await restart().flush();
 assert.equal((await readAccount(store)).status,'KEPT');
 assert.equal(await restart().confirmNickname(ownerId,'새벽'),false);
 await restart().flush();
 assert.equal(calls.length,1);
 assert.equal((await store.getHallState()).public21.winner,undefined);
});

// Reported student totals are a synthetic service fixture. The browser test
// separately uses the game's real school-7 controller and validated IDB saves.
async function localStudent(){
 const ctx=sandbox(),{store,service}=ctx;
 const clear=run(50,3257,'student-local');
 clear.stats={attacks:110,totalPower:100320,bestAttack:3257};
 clear.activeCardIds=Array.from({length:46},(_,i)=>'card-'+i);
 clear.combat={settled:true,enemyState:{hp:0}};
 clear.finale.clearRecord.starterDeckId='traveler';
 const player={...profile,finalClearIds:[clear.finale.clearRecord.clearId]};
 await service.begin(ownerId,clear,{newProfile:true,nickname:'구름3'});
 await service.capture(clear,player,{participate:false});
 const row=store.rows.get(JSON.stringify([ownerId,clear.runId]));
 row.appVersion='0.90.23';
 const slot={playerId:ownerId,slot:3,localOnly:true,run:clear};
 const receipt={kind:'FINAL_CLEAR',endedAt:row.endedAt,appVersion:row.appVersion,
  record:{...structuredClone(clear.finale.clearRecord),storedSequence:7}};
 const proof={row,receipt,profile:player,run:slot.run};
 store.reviewHallClear=async(id,runId,ruleset,fn,commit)=>{
  let result;
  if(commit)await store.updateHallState(s=>{result=fn(s,proof);return s;});
  else result=fn(await store.getHallState(),proof);
  return result;
 };
 const ref={runId:clear.runId,rulesetId:receipt.record.rulesetId};
 const review=(confirmation,shouldContinue)=>service.reviewLocalClear(ownerId,ref,{confirmation,shouldContinue});
 return {...ctx,slot,proof,review,ref};
}

test('0924 • traveler D1 local clear on slot 3 needs explicit consent once, no replay or private payload',async()=>{
 const {slot,review,calls,service,restart,store,proof}=await localStudent();
 assert.deepEqual([slot.slot,slot.run.stats.attacks,slot.run.activeCardIds.length,slot.run.stats.totalPower],[3,110,46,100320]);
 const before=structuredClone(slot);
 await service.capture(slot.run,proof.profile,{restored:true,participate:true});
 const preview=await review();
 assert.equal((await readAccount(store)).status,'LOCAL_ONLY');
 await restart().flush();
 assert.equal(calls.length,0);
 assert.equal(await review(preview,()=>false),null);
 assert.equal(await review({...preview,score:{...preview.score,bestDamage:99999}}),null);
 assert.equal(await review(preview),true);
 assert.equal(await review(preview),null);
 assert.equal((await readAccount(store)).status,'PENDING');
 await restart().flush();await restart().flush();
 assert.deepEqual(calls,[{alias:preview.score.alias,nickname:'구름3',clearedBattles:50,difficulty:1,bestDamage:3257,starterDeckId:'traveler'}]);
 assert.equal(await review(),null);
 assert.deepEqual(slot,before);
});

test('0924 • no publication from a slot alone, unowned, unverified, partial, debug or excluded clears',async()=>{
 for(const change of [
  p=>p.receipt=null,p=>p.row=null,p=>p.row.endedAt=null,p=>p.receipt.endedAt=null,
  p=>p.profile.finalClearIds=[],p=>p.profile.playerId='other',p=>p.row.playerId='other',
  p=>p.receipt.record.playerId='other',p=>p.row.candidate.runId='other',
  p=>p.row.candidate.bestDamage++,p=>p.run.settlementIds.splice(2,1),p=>p.run.status='DEFEAT',
  p=>p.receipt.record.completionEvidence.phaseClearReceipts.pop(),p=>p.run.config.debug=true,
  p=>p.run.config.qaFixture=true,p=>p.run.config.practice=true,p=>p.run.config.replay=true
 ]){
  const {proof,review,service,calls}=await localStudent();
  const confirmed=await review();change(proof);
  assert.equal(await review(confirmed),null,String(change));
  await service.flush();assert.equal(calls.length,0);
 }
 const {review,store,ref}=await localStudent();
 await store.updateHallState(s=>({...s,excludedRunIds:[ref.runId]}));
 assert.equal(await review(),null);
});

test('0924 • opt-out, stale confirmation, stronger or tied best, pending work and permission errors are safe',async()=>{
 const {review,service,store,calls,transport}=await localStudent();
 const old=await review();
 await service.setParticipation(ownerId,false);
 assert.equal(await review(old),null);
 await service.setParticipation(ownerId,true);
 await service.flush();assert.equal(calls.length,0);
 await service.confirmNickname(ownerId,'새별명');
 assert.equal(await review(old),null);
 for(const bestDamage of [3257,8000]){
  await store.updateHallState(s=>{
   s.public21.profiles[JSON.stringify(ownerId)].publicBest={...old.score,bestDamage};return s;
  });
  assert.equal(await review(),null);
 }
 await store.updateHallState(s=>{delete s.public21.profiles[JSON.stringify(ownerId)].publicBest;return s;});
 assert.equal(await review(await review()),true);
 transport.submit=async(score,{allowed})=>{
  assert(await allowed());calls.push(score);throw Object.assign(Error(),{code:'permission-denied'});
 };
 await service.flush();await service.flush();
 assert.equal(calls.length,1);
 assert.equal((await readAccount(store)).status,'REJECTED');
 assert.equal(await review(),null);
 await service.setParticipation(ownerId,false);await service.flush();
 assert.equal(calls.length,1);
});
