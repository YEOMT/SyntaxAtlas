import test from 'node:test';
import assert from 'node:assert/strict';
import {shop099} from './helpers/shop099.js';
import {runeReceipt} from '../src/ui/runeReceipt.js';
import {shopRuneQuote} from '../src/game/shopRuneUpgrades.js';
import {RUNE_FX_PROFILES,RUNE_MOTIFS} from '../src/ui/runeFxProfiles.js';

function upgrade(key,level,reward=false){
 const c=shop099({runes:{[key]:level},reward}),b=c.getState();
 const targetRuneInstanceId=b.runes.orderedInstanceIds[0];
 const q=shopRuneQuote(b,targetRuneInstanceId);
 const cmd=reward?{type:'CHOOSE_REWARD',offerId:b.reward.offerId,choiceId:b.reward.choices.find(x=>x.ownedLevel)?.choiceId}:
  {type:q.item?'SHOP_BUY':'SHOP_SERVICE',price:q.price,itemId:q.item?.itemId,shopId:b.shop.shopId,
   ...q.item?{}:{serviceKind:'RUNE_UPGRADE'},commandId:'test.'+key,targetRuneInstanceId,expectedLevel:level,expectedRevision:b.revision};
 const result=c.dispatch(cmd),a=c.getState(),receipt=runeReceipt(b,a,result,cmd);
 return {c,b,a,result,cmd,receipt};
}

test('0.9.12 · same promotion proof for a free upgrade, a listing and a paid service',()=>{
 const reward=upgrade('svoo',1,true),item=upgrade('past',1),service=upgrade('adverbs',2);
 assert.equal(reward.receipt.source,'reward');
 assert.equal(reward.receipt.spent,0);
 assert.equal(reward.receipt.from,'×1.70');
 assert.equal(reward.receipt.to,'×2.40');
 assert.equal(item.receipt.source,'item');
 assert.equal(item.receipt.spent,10);
 assert.equal(service.receipt.source,'service');
 assert.equal(service.receipt.spent,16);
 assert.equal(service.receipt.from,'+35점');
 assert.equal(service.receipt.to,'+80점');
 for(const {b,a,cmd,result,receipt,c} of [reward,item,service]){
  assert.equal(receipt.level,b.runes.instances[receipt.instanceId].level+1);
  assert.equal(runeReceipt(b,a,{...result,ok:false},cmd),null);
  assert.equal(runeReceipt(a,a,result,cmd),null);
  assert.equal(runeReceipt(b,{...a,economy:{gold:a.economy.gold+1}},result,cmd),null);
  assert.equal(runeReceipt(b,{...a,runes:b.runes},result,cmd),null);
  const mismatched=structuredClone(a);
  mismatched.runes.instances[receipt.instanceId].instanceId+='-other';
  assert.equal(runeReceipt(b,mismatched,result,cmd),null);
  const replay=c.dispatch(cmd);
  assert.equal(runeReceipt(a,c.getState(),replay,cmd),null);
  assert.deepEqual(c.getState(),a);
 }
});

test('0.9.12 · all 27 motifs keep versioned values and a single physical instance',()=>{
 const rows=Object.values(RUNE_FX_PROFILES);
 assert.equal(rows.length,27);
 for(const {id,motif} of rows){
  assert.ok(RUNE_MOTIFS[motif],motif);
  const {receipt:r,result}=upgrade(id.slice(5),2);
  assert.ok(r,id+' '+result.message);
  assert.equal(r.runeId,id);
  assert.equal(r.level,3);
  assert.ok(r.from&&r.to&&r.condition,id);
  assert.notEqual(r.from,r.to,id);
  if(id==='rune.taaffeite')assert.equal(r.from+'→'+r.to,'+1턴→+2턴');
 }
});

test('0.9.12 · max, unaffordable and uncommitted grants have no successful receipt',()=>{
 assert.equal(upgrade('adverbs',3).receipt,null);
 const c=shop099({runes:{adverbs:2},gold:0}),b=c.getState();
 const cmd={type:'SHOP_SERVICE',serviceKind:'RUNE_UPGRADE',shopId:b.shop.shopId,
  commandId:'low',targetRuneInstanceId:'assigned.adverbs',expectedLevel:2,price:16,expectedRevision:b.revision};
 const result=c.dispatch(cmd);
 assert.equal(result.ok,false);
 assert.equal(runeReceipt(b,c.getState(),result,cmd),null);
 assert.deepEqual(c.getState(),b);
});

test('0.9.12 · equip only the physical rune after a purchase or a completed replacement',()=>{
 for(const reward of [true,false]){
  const c=shop099({reward,runes:{}}),b=c.getState();
  const cmd=reward?
   {type:'CHOOSE_REWARD',choiceId:b.reward.choices[0].choiceId,offerId:b.reward.offerId}:
   {type:'SHOP_BUY',itemId:b.shop.inventory[0].itemId,shopId:b.shop.shopId,commandId:'new',expectedRevision:b.revision};
  const r=c.dispatch(cmd),after=c.getState();
  const proof=runeReceipt(b,after,r,cmd);
  assert.ok(proof,r.message);
  assert.equal(proof.instanceId,after.runes.orderedInstanceIds[0]);
  assert.equal(proof.level,1);
  assert.equal(proof.from,'');
 }
 const c=shop099({reward:true}),b=c.getState(),choice=b.reward.choices.find(x=>x.ownedLevel===0);
 const cmd={type:'CHOOSE_REWARD',offerId:b.reward.offerId,choiceId:choice.choiceId};
 const need=c.dispatch(cmd);
 assert.ok(need.needsReplacement);
 assert.equal(runeReceipt(b,c.getState(),need,cmd),null);
 const actual={...cmd,replaceRuneInstanceId:b.runes.orderedInstanceIds[1]};
 const response=c.dispatch(actual);
 const proof=runeReceipt(b,c.getState(),response,actual);
 assert.equal(proof.runeId,choice.runeId);
 assert.equal(proof.instanceId,c.getState().runes.orderedInstanceIds[1]);
});

test('0.9.12 · a free Lv.2 and immediate paid Lv.3 on the same instance survive restore once',()=>{
 const c=shop099({reward:true,runes:{svoo:1}});
 // Assigned wallet, like shop099's shop fixture. Both level changes still
 // require accepted controller commands and a real offer / upgrade quote.
 c._state.economy.gold=60;
 const b=c.getState(),id=b.runes.orderedInstanceIds[0];
 const claim={type:'CHOOSE_REWARD',offerId:b.reward.offerId,choiceId:b.reward.choices.find(c=>c.runeInstanceId===id).choiceId};
 const reward=c.dispatch(claim),s=c.getState(),q=shopRuneQuote(s,id);
 assert.equal(runeReceipt(b,s,reward,claim).level,2);
 const cmd={type:q.item?'SHOP_BUY':'SHOP_SERVICE',shopId:s.shop.shopId,itemId:q.item?.itemId,
  ...q.item?{}:{serviceKind:'RUNE_UPGRADE'},commandId:'again',targetRuneInstanceId:id,expectedLevel:2,
  price:q.price,expectedRevision:s.revision};
 const paid=c.dispatch(cmd),a=c.getState(),proof=runeReceipt(s,a,paid,cmd);
 assert.equal(proof.level,3);
 assert.equal(proof.spent,q.price);
 assert.ok(c.restoreRun(structuredClone(a)).ok);
 assert.equal(c.getState().runes.instances[id].level,3);
 assert.equal(c.getState().economy.gold,60-q.price);
 assert.equal(runeReceipt(a,c.getState(),paid,cmd),null);
});
