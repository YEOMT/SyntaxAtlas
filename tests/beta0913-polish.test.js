import test from 'node:test';
import assert from 'node:assert/strict';
import {shop099} from './helpers/shop099.js';
import {polishFeedbackReceipt} from '../src/ui/transactionFeedback.js';

function upgrade(cardDefId,polishLevel=0){
 const c=shop099();
 const id=c._state.activeCardIds[0];
 Object.assign(c._state.cardInstances[id],{cardDefId,polishLevel});
 const before=c.getState();
 const result=c.dispatch({type:'SHOP_SERVICE',shopId:before.shop.shopId,serviceKind:'POLISH',targetCardInstanceId:id,
   expectedRevision:before.revision,commandId:'polish.'+id});
 assert.equal(result.ok,true,result.message);
 const after=c.getState();
 assert.equal(before.economy.gold-after.economy.gold,8);
 assert.deepEqual(after.rng,before.rng);
 return polishFeedbackReceipt(before,after,result);
}

test('0913 · show the committed word delta, including a rarity-dependent base',()=>{
 const {change,effect}=upgrade('card.be',1);
 assert.equal(change,effect.beforeScore+' → '+effect.afterScore+'점');
});

test('0913 · operation polish names the effect that actually changed',()=>{
 for(const [id,level,change] of [
  ['supply',0,'전투당 1회 → 다시 뽑아 재사용'],
  ['exchange',0,'무작위 → 첫 손패 보장'],
  ['search',1,'전투당 1회 → 다시 뽑아 재사용'],
  ['prepositionSearch',0,'최대 2장 → 3장'],
  ['retrieve',1,'최대 1장 → 2장']
 ])assert.equal(upgrade('card.operation.'+id,level).change,change);
});
