import test from 'node:test';
import assert from 'node:assert/strict';
import {APP_VERSION,versionLabel} from '../src/appVersion.js';
import {GRADING_0918,GRADING_POLICY,canFollowGrading} from '../src/data/betaPolicy.js';
import {grading0918,gradingRegistry,submissionRegistry} from '../src/data/language/index.js';
import {runeForVersion} from '../src/data/runes.js';
import {runeOrderHelp} from '../src/ui/runes.js';
import {shop099} from './helpers/shop099.js';
import {resume,start} from './helpers/starter096.js';
import {upgradeOffers} from '../src/ui/shopOffers.js';

test('0.9.20 keeps the 0.9.19 registry addressable without changing the economy',()=>{
 const s=start('traveler').getState();
 assert.equal(APP_VERSION,'0.90.23');
 assert.equal(versionLabel(APP_VERSION),'0.9.23 베타');
 assert.equal(versionLabel('0.90.19'),'0.9.19 베타');
 assert.equal(GRADING_0918,'grading.0918.v1');
 assert.equal(GRADING_POLICY,'grading.0923.v1');
 assert.equal(s.gradingPolicy,GRADING_POLICY);
 assert.equal(s.balancePolicy,'balance.099.v1');
 assert.equal(submissionRegistry(s),gradingRegistry);
 assert.equal(submissionRegistry(s,GRADING_0918),grading0918);
 assert.equal(grading0918.syntax0918,true);
 assert.equal(grading0918.syntax0920,undefined);
 assert.ok(canFollowGrading(GRADING_0918,GRADING_POLICY));
 assert.equal(canFollowGrading(GRADING_POLICY,GRADING_0918),false);
});

test('Order help distinguishes score additions from every resource bonus and read-only contexts',()=>{
 const s=start('traveler').getState();
 const help=(ids,move=true)=>runeOrderHelp(ids.map(id=>runeForVersion('rune.'+id,s)),move);
 for(const id of ['adverbs','perfectSentence','polished','roseQuartz','past','progressive']){
  assert.equal(help(['gerund',id]),'룬은 번호순으로 발동해요. 더하기 룬을 앞에 두면 뒤의 배율이 더한 점수에도 적용돼요.');
  assert.doesNotMatch(help([id,'svoc'],false),/더하기|이동|바꿔/);
 }
 for(const id of ['openingHand','handSize','discards','taaffeite','malachite','moonstone'])
  assert.doesNotMatch(help([id,'svoc']),/더하기/);
 assert.doesNotMatch(help(['adverbs','roseQuartz']),/더하기/);
});

test('Upgrade at each price ±1 gold, including re-open and stale double tap',()=>{
 for(const [key,prices] of [['past',[10,16]],['moonstone',[14,22]],['pinkDiamond',[18,28]]]){
  for(const [i,price] of prices.entries())for(const margin of [-1,0,1]){
   const c=shop099({runes:{[key]:i+1},gold:price+margin});
   const before=c.getState(),{rune,item}=upgradeOffers(before).quotes[0];
   const cmd={type:item?'SHOP_BUY':'SHOP_SERVICE',serviceKind:'RUNE_UPGRADE',
    price,expectedRevision:before.revision,shopId:before.shop.shopId,itemId:item?.itemId,
    commandId:'offer.'+before.revision,expectedLevel:i+1,targetRuneInstanceId:rune.instanceId};
   assert.equal(c.dispatch(cmd).ok,margin>=0);
   const after=c.getState();
   assert.equal(after.economy.gold,margin<0?price-1:margin);
   assert.equal(after.runes.instances[rune.instanceId].level,margin<0?i+1:i+2);
   assert.deepEqual(after.rng,before.rng);
   if(margin<0)assert.deepEqual(after,before);
   resume(c);
   assert.equal(c.dispatch(cmd).ok,false);
   assert.deepEqual(c.getState(),after);
  }
 }
});
