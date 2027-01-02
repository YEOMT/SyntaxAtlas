import {HallOfFameService,hallEligible} from './hallOfFame.js';
import {DIFFICULTY_RULESETS,selectHallCandidate} from '../../shared/hallLocalContract.js';
import {canQueue,compareScores,createIdentity,publicScore,validScore,HALL_PROTOCOL,nicknameForInput} from '../../shared/unifiedHall.js';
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

// Keep the device archive, clear receipt and private outbox in the existing
// IndexedDB transaction. Never promote old bests, old queues or loaded saves.
export class UnifiedHall extends HallOfFameService{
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
   const root=data(s),a=account(s,id),best=winner(root);
   if(!nickname&&a.nickname)throw fail('invalid-argument');
   a.nickname=nickname;
   delete a.rename;
   if(nickname&&root.subject.uid&&best?.profile===key(id)&&best.score.nickname!==nickname){
    a.rename={expected:best.score,nickname,uid:root.subject.uid,device:root.subject.rowKey};
   }
   return s;
  });
  this._notify();
  return !!account(state,id).rename;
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
  return {state,persistent:this.persistent};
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
  const {entries,own}=await this.transport.listTop({subject,shouldContinue});
  if(!shouldContinue())throw fail('cancelled');
  const cache={entries,own:own??null,time:Date.now()};
  await this._update(s=>{data(s).cache=cache;return s;});
  return {...cache,key:subject.rowKey};
 }
 async _profilePresent(id){
  if(!this.store.getProfile||await this.store.getProfile(id))return true;
  // The profile disappeared while offline. Never adopt its outbox into
  // whichever profile happens to be selected now.
  await this._update(s=>{delete data(s).profiles[key(id)];return s;});
  return false;
 }
 async _rename(id,job,subject,ready){
  const valid=s=>{
   const a=account(s,id);
   return ready()&&enabled(s,id)&&a.rename?.nickname===job.nickname&&
    a.nickname===job.nickname&&job.device===subject.rowKey&&job.uid===subject.uid&&
    winner(data(s))?.profile===key(id);
  };
  const allowed=async()=>await this._profilePresent(id)&&valid(await this._read());
  if(!await allowed())return;
  const result=await this.transport.rename(job.expected,job.nickname,{subject,shouldContinue:ready,allowed});
  if(!['UPDATED','STALE'].includes(result))throw fail('invalid-response');
  await this._update(s=>{
   if(!valid(s))return s;
   const root=data(s),a=account(s,id);
   if(result==='UPDATED'){
    const score={...job.expected,nickname:job.nickname};
    root.winner={profile:key(id),score};a.publicBest=score;
   }else root.winner=null;
   delete a.rename;delete root.cache;
   return s;
  });
 }
 async _flushPending(shouldContinue,drain=true){
  const guard=()=>this.configured&&this.persistent&&shouldContinue()&&online();
  if(!guard())return {status:'PENDING'};
  const current=await this._read();
  const candidates=Object.entries(current.public21?.profiles??{}).filter(([,a])=>a.pending&&a.status==='PENDING'||a.rename&&!a.rename.rejected);
  if(!candidates.length)return {status:'COMPLETE'};
  try{
   const subject=await this.bind(guard);
   for(const [k,prior] of candidates){
    const id=JSON.parse(k);
    const ready=()=>guard()&&!this.blocked.has(id);
    if(!ready()||!await this._profilePresent(id))continue;
    if(prior.rename&&!prior.rename.rejected)await this._rename(id,prior.rename,subject,ready);
    if(!prior.pending||prior.status!=='PENDING')continue;
    const valid=s=>{
     const p=account(s,id).pending;
     return ready()&&enabled(s,id)&&same(p,{...prior.pending,device:subject.rowKey})&&p.uid===subject.uid&&
      p.score.alias===subject.alias&&validScore(p.score);
    };
    const state=await this._read();
    if(!valid(state))continue;
    const {score,runId}=account(state,id).pending;
    const result=await this.transport.submit(publicScore(score),{subject,shouldContinue:ready,allowed:async()=>await this._profilePresent(id)&&valid(await this._read())});
    if(!['REGISTERED','KEPT'].includes(result))throw fail('invalid-response');
    await this._update(s=>{
     const a=account(s,id);
     if(ready()&&valid(s)){
      const root=data(s);
      if(result==='REGISTERED'){
       root.winner={profile:k,score};
       for(const other of Object.values(root.profiles))delete other.rename;
      }
      delete root.cache;
      a.sent=runId;a.publicBest=score;a.status=result;delete a.pending;
     }
     return s;
    });
   }
   this._notify();
   if(drain&&guard()){
    const latest=(await this._read()).public21?.profiles??{};
    if(Object.entries(latest).some(([k,a])=>a.rename&&!a.rename.rejected&&a.rename.nickname!==current.public21?.profiles[k]?.rename?.nickname||a.status==='PENDING'&&a.pending&&
      current.public21?.profiles[k]?.pending?.runId!==a.pending.runId))return this._flushPending(shouldContinue,false);
   }
   return {status:'COMPLETE'};
  }catch(e){
   const stop=terminal.has(e.code);
   if(stop)await this._update(s=>{
    for(const [k,old] of candidates){
     const a=data(s).profiles[k];
     if(a?.pending&&a.pending.runId===old.pending?.runId)a.status='REJECTED';
     if(a?.rename&&a.rename.nickname===old.rename?.nickname)a.rename.rejected=true;
    }
    return s;
   });
   this._notify();return {status:'PENDING',retryable:!stop&&e.code!=='cancelled'};
  }
 }
 async retry(playerId){
  await this._update(s=>{const a=account(s,playerId);if(enabled(s,playerId)){if(a.pending)a.status='PENDING';if(a.rename)delete a.rename.rejected;}return s;});
  this._notify();
 }
}
