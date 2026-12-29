import test from 'node:test';
import assert from 'node:assert/strict';
import {shop099} from './helpers/shop099.js';
import {upgradeOffers} from '../src/ui/shopOffers.js';

test('No empty rune picker, invented zero stock or hidden price when gold is short',()=>{
 for(const [runes,expected] of [[{},'보유 룬 없음'],[{past:3,moonstone:3},'모두 최고 레벨']]){
  const {available,summary}=upgradeOffers(shop099({runes}).getState());
  assert.equal(available,false);
  assert.equal(summary,expected);
 }
 const {available,summary,quotes}=upgradeOffers(shop099({runes:{moonstone:1},gold:2}).getState());
 assert.equal(available,true);
 assert.match(summary,/14골드 · 12골드 부족/);
 assert.doesNotMatch(summary,/매물 강화 0/);
 assert.equal(quotes[0].price,14);
});

test('A listed upgrade can outlive the single direct upgrade',()=>{
 const c=shop099({runes:{past:1,moonstone:1,pinkDiamond:1},gold:24});
 const initial=c.getState();
 const perform=q=>{
  const s=c.getState();
  const result=c.dispatch({type:q.item?'SHOP_BUY':'SHOP_SERVICE',serviceKind:'RUNE_UPGRADE',
   targetRuneInstanceId:q.rune.instanceId,price:q.price,expectedLevel:q.rune.level,
   expectedRevision:s.revision,commandId:'upgrade.'+s.revision,shopId:s.shop.shopId,itemId:q.item?.itemId});
  assert.ok(result.ok,result.message);
 };
 perform(upgradeOffers(initial).quotes.find(q=>q.rune.runeId==='rune.moonstone'));
 const listed=upgradeOffers(c.getState());
 assert.ok(listed.available);
 assert.match(listed.summary,/자유 강화 0회 · 매물 강화 1개 가능/);
 perform(listed.quotes.find(q=>q.item));
 assert.equal(c.getState().economy.gold,0);
 assert.equal(upgradeOffers(c.getState()).available,false);
 assert.equal(upgradeOffers(c.getState()).summary,'이번 상점 강화 완료');
 assert.deepEqual(c.getState().rng,initial.rng);
});
