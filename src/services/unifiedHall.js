import {HallOfFameService,hallEligible,buildHallCandidate} from './hallOfFame.js';
import {validateClearRecord} from './clearLeaderboard.js';
import {DIFFICULTY_RULESETS,selectHallCandidate,validateHallCandidate} from '../../shared/hallLocalContract.js';
import {canQueue,compareScores,createIdentity,publicScore,validScore,HALL_PROTOCOL,nicknameForInput,validNickname,validKey} from '../../shared/unifiedHall.js';
import {GRADING_POLICY,GRADING_0921,GRADING_0922} from '../data/betaPolicy.js';

const key=id=>JSON.stringify(id??null);
const data=s=>s.public21??={subject:{...createIdentity(),uid:null},profiles:{}};
const account=(s,id)=>data(s).profiles[key(id)]??={starts:{},status:'NONE'};
const enabled=(s,id)=>s.participation?.[key(id)]!==false;
const fresh=run=>[GRADING_0921,GRADING_0922,GRADING_POLICY].includes(run.gradingPolicy);
const same=(a,b)=>!!a&&a.runId===b.runId&&a.protocol===HALL_PROTOCOL&&a.device===b.device;
const online=()=>globalThis.navigator?.onLine!==false;
const terminal=new Set(['permission-denied','invalid-argument','invalid-response','failed-precondition','AUTH_CHANGED','UNCONFIGURED']);
const fail=code=>Object.assign(Error('공용 기록 연결을 확인해 주세요.'),{code});

// One anonymous Firebase owner per browser. Only a winning submission is
// evidence of authorship. KEPT and a matching display name are not evidence.
function winner(root){
 if(Object.hasOwn(root,'winner'))return root.winner;
 if(!root.subject.uid)return null;
 const known=Object.entries(root.profiles).filter(([,a])=>a.sent&&validScore(a.publicBest))
  .sort(([,a],[,b])=>compareScores(a.publicBest,b.publicBest));
 const first=known[0];
 if(!first||first[1].status!=='REGISTERED'||known[1]&&!compareScores(first[1].publicBest,known[1][1].publicBest))return null;
 return {profile:first[0],score:first[1].publicBest};
}

const queued=a=>a.status==='PENDING'&&a.pending;
const hasWork=a=>queued(a)||a.rename&&!a.rename.rejected;
const invalidate=root=>{delete root.cache;root.revision=(root.revision??0)+1;};
const owns=(root,p)=>!!root.subject.uid&&p?.uid===root.subject.uid&&p.device===root.subject.rowKey;
const matchesScore=(a,b)=>validScore(a)&&validScore(b)&&a.alias===b.alias&&
 a.starterDeckId===b.starterDeckId&&a.nickname===b.nickname&&!compareScores(a,b);

function planRename(root,id){
 const a=root.profiles[key(id)],best=winner(root);
 delete a.rename;
 if(a.nickname&&root.subject.uid&&best?.profile===key(id)&&best.score.nickname!==a.nickname){
  a.rename={expected:best.score,nickname:a.nickname,uid:root.subject.uid,device:root.subject.rowKey};
 }
}
function canRename(root,id,job){
 const best=winner(root);
 return owns(root,job)&&best?.profile===key(id)&&matchesScore(best.score,job.expected)&&
  job.expected.alias===root.subject.alias&&validNickname(job.nickname);
}
// A 0.9.23 refusal carried no error code. Require both the public outbox
// (proof of participation) and an independently archived local end receipt.
// Automatic recovery never constructs a submission from a save.
function recoverable(s,id,row){
 const root=data(s),a=root.profiles[key(id)],p=a?.pending,c=row?.candidate;
 if(a?.status!=='REJECTED'||!owns(root,p)||p.rejectedCode||p.recovered||p.protocol!==HALL_PROTOCOL||
    p.runId===a.sent||s.excludedRunIds?.includes(p.runId)||!enabled(s,id)||!validKey(p.device)||
    !validNickname(a.nickname)||!validNickname(p.score?.nickname)||!validScore(p.score)||
    p.score.alias!==root.subject.alias||row?.kind!=='DEVICE_RUN'||row.playerId!==id||row.appVersion!=='0.90.23'||
    !Number.isSafeInteger(row.endedAt)||row.endedAt<=0||c?.runId!==p.runId)return false;
 try{validateHallCandidate(c);}catch{return false;}
 return p.score.difficulty===DIFFICULTY_RULESETS.indexOf(c.rulesetId)+1&&
  p.score.bestDamage===c.bestDamage&&p.score.clearedBattles===c.clearedBattles&&p.score.starterDeckId===c.starterDeckId;
}

// LOCAL_ONLY describes the latest profile action, not each run. Determine
// which clears are still local from their own evidence and the public best.
function localScore(s,id,c){
 const root=s?.public21,a=root?.profiles[key(id)],subject=root?.subject;
 if(!a||!subject||!enabled(s,id)||!validKey(subject.rowKey)||!c?.runId||c.clearedBattles!==50||
    s.excludedRunIds?.includes(c.runId)||a.pending||a.rename||a.sent===c.runId||
    !Object.hasOwn(a,'nickname'))return null;
 const score=publicScore({...c,alias:subject.alias,nickname:a.nickname??undefined,
  difficulty:DIFFICULTY_RULESETS.indexOf(c.rulesetId)+1});
 if(!validScore(score)||score.bestDamage<=0)return null;
 const bests=[a.publicBest,winner(root)?.score,root.cache?.own];
 return bests.some(best=>validScore(best,true)&&compareScores(score,best)>=0)?null:score;
}

// A restored slot alone can't supply a dated ledger entry. The candidate
// is rebuilt from all 50 settlements and checked against both original rows.
function verifiedClear(id,ref,{profile,row,receipt,run}){
 const r=receipt?.record,c=row?.candidate;
 if(profile?.playerId!==id||row?.kind!=='DEVICE_RUN'||row.playerId!==id||receipt?.kind!=='FINAL_CLEAR'||
    !Number.isSafeInteger(row.endedAt)||row.endedAt<=0||row.endedAt!==receipt.endedAt||
    !row.appVersion||row.appVersion!==receipt.appVersion||!Number.isSafeInteger(r?.storedSequence)||
    !Array.isArray(profile.finalClearIds)||!profile.finalClearIds.includes(r.clearId)||
    r.playerId!==id||r.runId!==ref.runId||r.rulesetId!==ref.rulesetId||run?.runId!==ref.runId||
    run.status!=='CONTENT_COMPLETE'||run.progress?.battleNumber!==50||run.combat?.enemyState?.hp!==0||
    !run.combat?.settled||!hallEligible(run))return null;
 try{
  validateClearRecord(r);validateHallCandidate(c);
  const actual=buildHallCandidate(run,profile);
  const {storedSequence,...original}=r;
  if(JSON.stringify(original)!==JSON.stringify(run.finale.clearRecord)||
     actual?.clearedBattles!==50||actual.rulesetId!==r.rulesetId||actual.starterDeckId!==r.starterDeckId||
     actual.bestDamage!==r.bestAttackSnapshot.finalPower||
     ['runId','rulesetId','clearedBattles','starterDeckId','bestDamage','bestAttackId','bestAttackBattle','bestSentence']
      .some(field=>actual[field]!==c[field]))return null;
  return {candidate:actual,sequence:storedSequence,endedAt:row.endedAt};
 }catch{return null;}
}

export class UnifiedHall extends HallOfFameService{
 async deviceSummary(id){
  const summary=await super.deviceSummary(id);
  if(!id||!this.configured||!this.persistent||this.blocked.has(id))return summary;
  const s=await this._read();
  for(const run of [summary.best,...summary.runs].filter(Boolean)){
   if(run.endedAt&&run.appVersion&&localScore(s,id,run))run.canRequestPublication=true;
  }
  return summary;
 }
 // Only the second, explicit confirmation creates an outbox job. Re-read
 // identity, preference, receipts and competing jobs under the IDB lock.
 async reviewLocalClear(id,ref,{confirmation,shouldContinue=()=>true}={}){
  if(!id||!ref?.runId||!DIFFICULTY_RULESETS.includes(ref.rulesetId)||!this.persistent||
     !this.configured||this.blocked.has(id)||!shouldContinue())return null;
  const result=await this.store.reviewHallClear(id,ref.runId,ref.rulesetId,(s,proof)=>{
   if(this.blocked.has(id)||!shouldContinue())return null;
   const checked=verifiedClear(id,ref,proof);
   const score=checked&&localScore(s,id,checked.candidate);
   if(!score)return null;
   const root=s.public21,a=root.profiles[key(id)];
   const preview={playerId:id,runId:ref.runId,rulesetId:ref.rulesetId,sequence:checked.sequence,
    endedAt:checked.endedAt,device:root.subject.rowKey,score};
   if(!confirmation)return preview;
   if(JSON.stringify(confirmation)!==JSON.stringify(preview))return null;
   a.pending={protocol:HALL_PROTOCOL,device:preview.device,uid:root.subject.uid,runId:ref.runId,score,
    manualClear:{rulesetId:ref.rulesetId,sequence:checked.sequence,endedAt:checked.endedAt}};
   a.status='PENDING';invalidate(root);
   return true;
  },!!confirmation);
  if(result===true)this._notify();
  return result??null;
 }
 async preference(id){
  if(!this.persistent)return {allowed:false,alias:null};
  const s=await this._update(s=>{data(s);return s;});
  const a=account(s,id);
  return {allowed:enabled(s,id)&&!this.blocked.has(id),alias:data(s).subject.alias,
   confirmed:Object.hasOwn(a,'nickname'),nickname:a.nickname??null,renaming:!!a.rename};
 }
 async confirmNickname(id,input){
  const nickname=input===null?null:nicknameForInput(input);
  if(!id||!this.configured||!this.persistent||(!nickname&&input!==null))throw fail('invalid-argument');
  const state=await this._update(s=>{
   if(!enabled(s,id)||this.blocked.has(id))throw fail('cancelled');
   const root=data(s),a=account(s,id);
   if(!nickname&&a.nickname)throw fail('invalid-argument');
   a.nickname=nickname;
   if(nickname&&validScore(a.pending?.score)){
    // Confirming a name now isn't evidence of a nickname refusal in 0.9.23.
    if(a.status==='REJECTED'&&!a.pending.score.nickname)a.pending.rejectedCode??='unknown';
    a.pending.score.nickname=nickname;
   }
   planRename(root,id);invalidate(root);
   return s;
  });
  this._notify();
  return !!hasWork(account(state,id));
 }
 async setParticipation(id,on){
  if(typeof on!=='boolean'||!this.persistent)throw fail('invalid-argument');
  this.blocked.add(id);
  await this._update(s=>{
   (s.participation??={})[key(id)]=on;
   if(!on){
    // Old clients must not revive a pre-upgrade outbox after a new opt-in.
    (s.confirmedParticipation??={})[key(id)]=false;
    for(const [k,row] of Object.entries(s.pending))if(row.playerId===id)delete s.pending[k];
    const a=account(s,id);
    a.starts={};delete a.pending;delete a.rename;a.status='OPTED_OUT';
   }else if(account(s,id).status==='OPTED_OUT')account(s,id).status='LOCAL_ONLY';
   return s;
  });
  if(on)this.blocked.delete(id);
  this._notify();
 }
 async begin(id,run,{debug=false,newProfile=false,nickname}={}){
  if(!id||!run?.runId||!fresh(run)||!this.configured||!this.persistent||this.blocked.has(id))return false;
  const eligible=hallEligible(run,{debug});
  // First-time players may enter guided practice before an eligible run.
  // Remember their choice without making that tutorial submittable.
  if(!newProfile&&!eligible)return false;
  const s=await this._update(s=>{
   if(newProfile&&s.participation?.[key(null)]===false)s.participation[key(id)]=false;
   if(enabled(s,id)){
    const a=account(s,id);
    if(newProfile&&nicknameForInput(nickname))a.nickname=nicknameForInput(nickname);
    if(eligible)a.starts[key(run.runId)]={policy:HALL_PROTOCOL,device:data(s).subject.rowKey};
   }
   return s;
  });
  return !!account(s,id).starts[key(run.runId)];
 }
 recordEnd(s,candidate,id,run,options,allowed){
  const legacyKey=key([id,candidate.rulesetId]);
  s.best[legacyKey]=selectHallCandidate(s.best[legacyKey],candidate);
  const a=account(s,id),start=a.starts[key(run.runId)],subject=data(s).subject;
  if(options.restored||a.sent===run.runId)return s;
  delete a.starts[key(run.runId)];
  const score=publicScore({...candidate,nickname:a.nickname??undefined,alias:subject.alias,difficulty:DIFFICULTY_RULESETS.indexOf(candidate.rulesetId)+1});
  const eligible=canQueue({fresh:fresh(run),configured:this.configured,persistent:this.persistent,
   policyActive:start?.policy===HALL_PROTOCOL,preference:enabled(s,id)?'on':'off',allowedStart:!!start,
   blockedMidway:this.blocked.has(id),localOnly:!allowed,eligible:hallEligible(run,options)&&validScore(score),
   end:run.status==='DEFEAT'?'defeat':'clear',sent:a.sent===run.runId,restored:false});
  if(!eligible){if(!a.pending)a.status='LOCAL_ONLY';return s;}
  const best=a.pending?.score??a.publicBest;
  if(best&&compareScores(score,best)>=0){if(!a.pending)a.status='KEPT';return s;}
  a.pending={protocol:HALL_PROTOCOL,device:start.device,runId:run.runId,score,uid:subject.uid};
  a.status='PENDING';return s;
 }
 async getStatus({playerId}={}){
  const s=await this._read(),a=account(s,playerId);
  const state=!this.configured?'UNCONFIGURED':!this.persistent?'STORAGE_FAILED':!enabled(s,playerId)?'OPTED_OUT':a.rename?.rejected?'REJECTED':a.rename?'PENDING':a.status;
  return {state,persistent:this.persistent,revision:s.public21?.revision??0,sending:!!playerId&&this.sending===playerId};
 }
 async bind(guard){
  const initial=await this._update(s=>{data(s);return s;});
  const original=data(initial).subject;
  const who=await this.transport.identity(original,{shouldContinue:guard,expectedUid:original.uid});
  if(!guard())throw fail('cancelled');
  if(!who.uid||original.uid&&who.uid!==original.uid)throw fail('AUTH_CHANGED');
  const saved=await this._update(s=>{
   const root=data(s);
   if(root.subject.uid&&root.subject.uid!==who.uid)throw fail('AUTH_CHANGED');
   if(!root.subject.uid){
    for(const a of Object.values(root.profiles)){
     if(a.pending&&!a.pending.uid&&a.pending.device===original.rowKey){
      a.pending.uid=who.uid;a.pending.device=who.rowKey;a.pending.score.alias=who.alias;
     }
     for(const start of Object.values(a.starts))if(start.device===original.rowKey)start.device=who.rowKey;
    }
    root.subject=who;
   }
   return s;
  });
  return data(saved).subject;
 }
 async cached(){
  const s=await this._read();
  return s.public21?.cache?{...s.public21.cache,key:s.public21.subject.rowKey}:null;
 }
 async listTop({shouldContinue=()=>true}={}){
  if(!online())throw fail('OFFLINE');
  const subject=await this.bind(shouldContinue);
  const revision=(await this._read()).public21.revision;
  const {entries,own}=await this.transport.listTop({subject,shouldContinue});
  if(!shouldContinue())throw fail('cancelled');
  const cache={entries,own:own??null,time:Date.now()};
  await this._update(s=>{if(data(s).revision!==revision)throw fail('cancelled');data(s).cache=cache;return s;});
  return {...cache,key:subject.rowKey};
 }
 async _profilePresent(id){
  if(!this.store.getProfile||await this.store.getProfile(id))return true;
  // The profile disappeared while offline. Never adopt its outbox into
  // whichever profile happens to be selected now.
  await this._update(s=>{delete data(s).profiles[key(id)];return s;});
  return false;
 }
 async _restoreOutbox(){
  const current=await this._read();
  for(const [k,old] of Object.entries(current.public21?.profiles??{})){
   const id=JSON.parse(k),p=old.pending;
   if(!enabled(current,id)||this.blocked.has(id))continue;
   const denied=p&&old.status==='REJECTED'&&!p.rejectedCode&&!p.recovered;
   const legacyRename=old.rename?.rejected&&!old.rename.rejectedCode&&!old.rename.recovered;
   const stale=queued(old)&&validNickname(old.nickname)&&p.score?.nickname!==old.nickname;
   if(!denied&&!legacyRename&&!stale)continue;
   if(!await this._profilePresent(id))continue;
   const row=denied?await this.store.getDeviceRun?.(id,p.runId):null;
   if(!stale&&!legacyRename&&!recoverable(current,id,row))continue;
   await this._update(s=>{
    const root=data(s),a=root.profiles[k];
    if(!a||!enabled(s,id)||this.blocked.has(id))return s;
    if(denied&&recoverable(s,id,row)){
     a.pending.recovered=true;
     a.status='PENDING';
    }
    if(queued(a)&&validNickname(a.nickname)&&validScore(a.pending.score))a.pending.score.nickname=a.nickname;
    const j=a.rename;
    if(j?.rejected&&!j.rejectedCode&&!j.recovered&&j.nickname===a.nickname&&canRename(root,id,j)){
     j.recovered=true;delete j.rejected;
    }
    invalidate(root);return s;
   });
  }
 }
 async _rename(id,job,subject,ready){
  const valid=s=>{
   const root=data(s),a=root.profiles[key(id)];
   return enabled(s,id)&&canRename(root,id,job)&&a?.rename?.nickname===job.nickname&&a.nickname===job.nickname;
  };
  const allowed=async()=>ready()&&await this._profilePresent(id)&&valid(await this._read());
  if(!await allowed())throw fail('cancelled');
  const result=await this.transport.rename(job.expected,job.nickname,{subject,shouldContinue:ready,allowed});
  if(!['UPDATED','STALE'].includes(result))throw fail('invalid-response');
  await this._update(s=>{
   const root=data(s),a=root.profiles[key(id)];
   if(!a||!enabled(s,id)||!canRename(root,id,job))return s;
   if(result==='UPDATED'){
    const score={...job.expected,nickname:job.nickname};
    root.winner={profile:key(id),score};a.publicBest=score;
    if(!queued(a))a.status='REGISTERED';
   }else root.winner=null;
   planRename(root,id);invalidate(root);
   return s;
  });
 }
 async _submit(id,job,subject,ready){
  const {score,runId}=job;
  const eligible=s=>enabled(s,id)&&owns(data(s),job)&&job.protocol===HALL_PROTOCOL&&
   !s.excludedRunIds?.includes(runId)&&score.alias===subject.alias&&validScore(score);
  const allowed=async()=>{
   if(!ready()||!await this._profilePresent(id))return false;
   const s=await this._read(),a=data(s).profiles[key(id)];
   return ready()&&eligible(s)&&a&&same(queued(a),job)&&matchesScore(a.pending.score,score)&&
    (a.nickname??undefined)===score.nickname;
  };
  if(!eligible(await this._read()))throw fail('invalid-argument');
  if(job.manualClear){
   const ref={...job.manualClear,runId};
   const verified=await this.store.reviewHallClear(id,runId,ref.rulesetId,(s,proof)=>{
    const checked=verifiedClear(id,ref,proof),c=checked?.candidate;
    return checked&&checked.sequence===ref.sequence&&checked.endedAt===ref.endedAt&&
     c.bestDamage===score.bestDamage&&score.clearedBattles===50&&c.starterDeckId===score.starterDeckId&&
     DIFFICULTY_RULESETS.indexOf(c.rulesetId)+1===score.difficulty;
   });
   if(!verified)throw fail('failed-precondition');
  }
  const result=await this.transport.submit(publicScore(score),{subject,shouldContinue:ready,allowed});
  if(!['REGISTERED','KEPT'].includes(result))throw fail('invalid-response');
  await this._update(s=>{
   const root=data(s),a=root.profiles[key(id)];
   if(!a||!eligible(s))return s;
   // Record exactly what the transaction committed. A later name change
   // needs an owner-checked rename, not a second score submission.
   if(result==='REGISTERED'){
    root.winner={profile:key(id),score};
    for(const other of Object.values(root.profiles))delete other.rename;
    planRename(root,id);
   }
   invalidate(root);
   if(same(a.pending,job)){
    a.sent=runId;a.publicBest=score;a.status=result;delete a.pending;
   }
   return s;
  });
 }
 async _flushPending(shouldContinue){
  const guard=()=>this.configured&&this.persistent&&shouldContinue()&&online();
  if(!guard())return {status:'PENDING'};
  await this._restoreOutbox();
  const current=await this._read(),profiles=current.public21?.profiles??{};
  const candidates=Object.keys(profiles).filter(k=>enabled(current,JSON.parse(k))&&hasWork(profiles[k]));
  if(!candidates.length)return {status:'COMPLETE'};
  let subject,rejected=false;
  try{subject=await this.bind(guard);}
  catch(e){
   // An identity failure affects the device, a write failure only that job.
   if(terminal.has(e.code))for(const k of candidates)await this._reject(k,queued(profiles[k])||profiles[k].rename,e.code);
   this._notify();return {status:'PENDING',retryable:!terminal.has(e.code)&&e.code!=='cancelled'};
  }
  for(const k of candidates){
   const id=JSON.parse(k),ready=()=>guard()&&!this.blocked.has(id);
   // Re-read after every write, including when a newer name arrived during
   // the Firestore transaction. Bound churn from concurrent tabs.
   for(let pass=0;pass<4&&ready();pass++){
    if(!await this._profilePresent(id))break;
    const state=await this._read(),a=data(state).profiles[k];
    if(!a||!enabled(state,id)||!hasWork(a))break;
    const job=queued(a)||a.rename;
    this.sending=id;this._notify();
    try{
     if(!owns(data(state),job))throw fail('AUTH_CHANGED');
     if(queued(a))await this._submit(id,job,subject,ready);
     else await this._rename(id,job,subject,ready);
    }catch(e){
     if(e.code==='cancelled'){
      const now=(await this._read()).public21?.profiles[k];
      if(ready()&&now&&hasWork(now)&&(now.nickname!==a.nickname||now.pending?.runId!==a.pending?.runId))continue;
      break;
     }
     if(!terminal.has(e.code))return {status:'PENDING',retryable:true};
     await this._reject(k,job,e.code);rejected=true;break;
    }finally{this.sending=null;this._notify();}
   }
  }
  const latest=await this._read();
  const more=guard()&&Object.entries(latest.public21?.profiles??{}).some(([k,a])=>
   enabled(latest,JSON.parse(k))&&!this.blocked.has(JSON.parse(k))&&hasWork(a));
  return more||rejected?{status:'PENDING',retryable:more}:{status:'COMPLETE'};
 }
 async _reject(k,job,code){
  await this._update(s=>{
   const a=data(s).profiles[k];
   if(job.runId&&a?.pending?.runId===job.runId&&a.pending.score.nickname===job.score.nickname){
    a.status='REJECTED';a.pending.rejectedCode=code;
   }else if(!job.runId&&a?.rename?.nickname===job.nickname&&matchesScore(a.rename.expected,job.expected)){
    a.rename.rejected=true;a.rename.rejectedCode=code;
   }
   return s;
  });
 }
 async retry(playerId){
  await this._update(s=>{const a=account(s,playerId);if(enabled(s,playerId)){if(a.pending)a.status='PENDING';if(a.rename)delete a.rename.rejected;}return s;});
  this._notify();
 }
}
