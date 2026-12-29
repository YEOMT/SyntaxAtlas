import test from 'node:test';
import assert from 'node:assert/strict';
import {start,send} from './helpers/starter096.js';
import {applyProfileEvent,profileRecordsForVersion} from '../src/services/localStore.js';
import {RunController} from '../src/game/runController.js';

for(const difficulty of [1,2])test('0917 physical opening: overkill is power, HP, reward and profile commit once D'+difficulty,()=>{
 const c=start('traveler',{seed:'record-917-10',difficulty});
 const {version,playFeedbackPolicy}=c.getState();
 const stats=()=>c.getState().stats;
 const profile=p=>profileRecordsForVersion(p,version,playFeedbackPolicy);
 assert.equal(stats().totalPower,0);
 send(c,'START_BATTLE');
 function submit(words){
  for(const word of words){
   const s=c.getState();
   const cardId=s.combat.handIds.find(k=>s.cardInstances[k].cardDefId==='card.'+word);
   send(c,'ADD_CARD',{cardId});
   if(word==='be')send(c,'SET_FORM',{cardId,formId:'form.be.base'});
  }
  const {resolution:r}=send(c,'SUBMIT');
  const before=stats();
  assert.equal(c.dispatch({type:'SUBMIT'}).ok,false);
  send(c,'FINISH_PRESENTATION',{attackId:r.attackId});
  assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok,false);
  assert.deepEqual(stats(),before);
  return r;
 }
 const a=submit(['run']);
 assert.equal(a.finalPower,65);
 const original=c.getState();
 for(const value of [-1,0,0.5,null,Number.MAX_SAFE_INTEGER+1]){
  const state=structuredClone(original);
  state.stats.totalPower=value;
  assert.equal(c.dispatch({type:'RESUME_RUN',state}).ok,false,String(value));
  assert.deepEqual(c.getState(),original);
 }
 send(c,'RESUME_RUN',{state:original});
 const b=submit(['be','very','nice']);
 assert.equal(b.finalPower,136);
 assert.equal(b.actualHpLoss,difficulty===1?10:12);
 assert.equal(b.overkill,b.finalPower-b.actualHpLoss);
 const state=c.getState();
 assert.equal(state.status,'REWARD');
 const p=c.getProfile();
 for(const item of [state.stats,profile(p),profile(applyProfileEvent(p,{type:'ATTACK',resolution:b}))]){
  assert.equal(item.totalPower,201);
  assert.equal(item.totalActualDamage,difficulty===1?75:77);
  assert.equal(item.bestAttack,136);
 }
 const copy=new RunController({profile:p});
 send(copy,'RESUME_RUN',{state});
 assert.deepEqual(copy.getState().stats,state.stats);
 assert.deepEqual(copy.getState().reward,state.reward);
});
