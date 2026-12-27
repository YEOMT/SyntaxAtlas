import test from 'node:test';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {GUIDED_VERSION} from '../src/game/guidedTutorial.js';
import {checked,assignSentence} from './helpers/waterways-state.js';

function choices(){
 const c=new RunController({profile:{...newProfile('Forms'),guidedTutorialCompletedVersion:GUIDED_VERSION,firstRuneIntroSeen:true}});
 checked(c,{type:'NEW_RUN',config:{seed:'forms0911',difficulty:1}});
 checked(c,{type:'START_BATTLE'});
 const ids=assignSentence(c,'Be be like like her.');
 const forms=['form.be.were','form.be.was','form.like.preposition','form.like.auto','form.she.object'];
 ids.forEach((cardId,i)=>checked(c,{type:'SET_FORM',cardId,formId:forms[i]}));
 const slots=c.getState().combat.sentenceSlots;
 checked(c,{type:'CLEAR_SENTENCE'});
 return {ids,slots,state:JSON.parse(JSON.stringify(c.getState()))};
}
test('0911 · hand choices survive both readers, never carry undo, swaps or redraws',()=>{
 const {ids,slots,state}=choices();
 const fresh=new RunController();
 assert.equal(fresh.restoreRun(state).ok,true);
 for(const c of [fresh,new RunController({initialState:state})]){
  assert.equal(c.canUndoEdit,false);
  assert.deepEqual(c.getState(),state);
  assert.deepEqual(ids.map(id=>c.getHandSelection(id)),slots.map(s=>s.selection));
  checked(c,{type:'ADD_CARD',cardId:ids[0]});
  const reload=new RunController({initialState:c.getState()});
  assert.deepEqual(reload.getState().combat.sentenceSlots,[slots[0]]);
  assert.equal(reload.getHandSelection(ids[0]),null);
  checked(reload,{type:'EXCHANGE',cardIds:[ids[1]]});
  assert.equal(reload.getHandSelection(ids[1]),null);
  assert.deepEqual(reload.getHandSelection(ids[3]),slots[3].selection);
  checked(reload,{type:'PREPARE'});
  assert.equal(reload.getState().combat.returnedForms,undefined);
 }
});
test('0911 · reject stale, illegal, duplicate or cross-card choices independently',()=>{
 const {ids,slots,state}=choices();
 const rows=state.combat.returnedForms;
 const row=i=>rows.find(r=>r.cardInstanceId===ids[i]);
 rows.push(row(0),{cardInstanceId:'foreign',selection:slots[1].selection},null);
 row(1).selection.formId='form.she.object';
 row(2).selection.fixedCase=true;
 row(3).selection.formId='not-valid';
 const copy=new RunController({initialState:state});
 assert.deepEqual(copy.getState().combat.returnedForms,[row(4)]);
 delete state.combat.returnedForms;
 assert.deepEqual(new RunController({initialState:state}).getState(),state);
});
