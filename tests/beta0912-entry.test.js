import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {start,send,resume} from './helpers/starter096.js';
import {createShop,grantStage2Entry,buyShopItem,useShopService} from '../src/game/shop.js';
import {grantStage3Entry} from '../src/game/timeCanyon.js';
import {grantStage4Entry} from '../src/game/skyIslands.js';
import {grantStage5Entry} from '../src/game/wishDesert.js';
import {grantWaterwaysEntry} from '../src/game/ancientWaterways.js';
import {createFrostSupply} from '../src/game/frostCards.js';
import {entryAdvice,previewEntry,entryStockCandidates} from '../src/game/entryPreview.js';
import {ENTRY_STOCK_POLICY} from '../src/game/shopFlow.js';
import {cardDefinition} from '../src/data/cardCatalog.js';

const review=readFileSync(new URL('fixtures/beta0912-review-28.json',import.meta.url),'utf8');
const free='현재 덱이면 입장 시 무료 보충';
function playToShop(legacy=false){
 const c=start('traveler',{seed:'review-28'});
 const stream=JSON.parse(review.replaceAll('__RUN__',c.getState().runId));
 assert.equal(stream.length,45);
 const last=stream.pop();
 for(const {type,...args} of stream)send(c,type,args);
 const state=c.getState();
 assert.equal(state.config.shopStockPolicy,ENTRY_STOCK_POLICY);
 if(legacy)delete state.config.shopStockPolicy;
 send(c,'RESUME_RUN',{state});
 send(c,last.type,last);
 return c;
}
function finish(c,buy){
 const before=c.getState(),shopId=before.shop.shopId;
 const item=before.shop.inventory.find(i=>i.role==='LOCAL_SYNTAX_RELEVANT');
 const act=(type,args={})=>send(c,type,{shopId,expectedRevision:c.getState().revision,commandId:'flow.'+c.getState().revision,...args});
 if(buy)act('SHOP_BUY',{itemId:item.itemId});
 resume(c);
 act('LEAVE_SHOP');
 send(c,'ENTER_STAGE');
 const state=c.getState();
 const ids=keys=>keys.map(id=>state.cardInstances[id].cardDefId);
 return {gold:state.economy.gold,deck:ids(state.activeCardIds).sort(),grants:ids(state.entryGrants['stage.02'].cardInstanceIds),
  hand:ids(state.combat.handIds),draw:ids(state.combat.drawIds),rng:state.rng};
}

test('0912 S01/02/06/14 · 45 real inputs, both application contracts, no stock redraw',()=>{
 const runs=[false,true].map(legacy=>{
  const c=playToShop(legacy),s=c.getState(),item=s.shop.inventory.find(i=>i.role==='LOCAL_SYNTAX_RELEVANT');
  assert.equal(s.status,'SHOP');
  assert.equal(s.economy.gold,24);
  assert.equal(s.activeCardIds.length,28);
  assert.equal(item.price,6);
  assert.equal(item.rarity,'COMMON');
  assert.equal(item.cardDefId==='card.for',legacy);
  assert.equal(entryAdvice(s,item),legacy?free:'');
  assert.deepEqual(previewEntry(s).cardDefIds,['card.for']);
  assert.ok(s.shop.inventory.some(i=>i.role==='DEDICATED_OPERATION'));
  const same=playToShop(legacy).getState();
  assert.deepEqual(JSON.parse(JSON.stringify(same.shop).replaceAll(same.runId,s.runId)),s.shop);
  assert.deepEqual(same.rng,s.rng);
  resume(c);resume(c);
  const unbought=finish(c,false);
  assert.equal(unbought.gold,24);
  assert.equal(unbought.deck.length,29);
  assert.deepEqual(unbought.grants,['card.for']);
  send(c,'RESUME_RUN',{state:s});
  const bought=finish(c,true);
  const receipt=c.getState();
  send(c,'RESUME_RUN',{state:s});
  assert.deepEqual(finish(c,true),bought);
  assert.deepEqual(c.getState(),receipt);
  assert.equal(bought.gold,18);
  if(legacy){
   for(const k of ['deck','hand','draw','rng'])assert.deepEqual(bought[k],unbought[k]);
   assert.deepEqual(bought.grants,[]);
  }else{
   assert.deepEqual(bought.deck,[...unbought.deck,item.cardDefId].sort());
   assert.deepEqual(bought.grants,unbought.grants);
  }
  const bad=structuredClone(s);bad.config.shopStockPolicy='unknown';
  assert.equal(c.dispatch({type:'RESUME_RUN',state:bad}).ok,false);
  return {unbought,firstRng:s.rng};
 });
 assert.deepEqual(...runs);
});

// The following extreme decks isolate entry capabilities. They are not
// used for the 45-command test above or the separate full expeditions.
function assigned(stage,words){
 const run=start('traveler',{seed:'entry-boundaries'}).getState();
 run.progress={stageId:'stage.'+String(stage).padStart(2,'0'),roundIndex:0,battleNumber:[0,1,4,8,13,18,23,28,33,38,43][stage],contentBoundary:null};
 run.activeCardIds=[];
 for(const word of words){
  const instanceId='assigned.'+run.activeCardIds.length;
  run.cardInstances[instanceId]={instanceId,cardDefId:'card.'+word,polishLevel:0,specialEffectId:null};
  run.activeCardIds.push(instanceId);
 }
 return run;
}
function offer(run,word){
 const cardDefId='card.'+word, {rarity}=cardDefinition(cardDefId,run);
 const item={kind:'CARD',itemId:'offer',purchased:false,rarity,price:6,cardDefId};
 run.status='SHOP';
 run.economy.gold=30;
 run.shop={shopId:'test',stageId:run.progress.stageId,closed:false,inventory:[item],services:{POLISH:{used:false,price:8},REMOVE:{used:false,price:6}}};
 return item;
}
const defs=(run,keys)=>keys.map(id=>run.cardInstances[id].cardDefId);

test('0912 S03/04 · representative frame and its connector depend on active words only',()=>{
 for(const [words,expected,verb] of [
  [['i','operation.recycle'],['card.give','card.to'],'give'],
  [['to'],['card.give'],'give'],
  [['make'],['card.for'],'make'],
  [['make','for'],[],'make'],
  [['give','for'],['card.to'],'give'],
  [['make','give','to'],[],'give']
 ]){
  const s=assigned(2,words);
  const before=structuredClone(s);
  const plan=previewEntry(s);
  assert.deepEqual(s,before);
  assert.deepEqual(plan.cardDefIds,expected);
  assert.equal(plan.representativeVerbCardDefId,'card.'+verb);
  const grant=grantStage2Entry(s);
  assert.deepEqual(defs(s,grant.cardInstanceIds),expected);
  assert.deepEqual(previewEntry(s).cardDefIds,[]);
  assert.equal(grantStage2Entry(s),grant);
  assert.deepEqual(s.rng,before.rng);
 }
 const s=assigned(2,['make']);
 const item=offer(s,'give');
 assert.equal(entryAdvice(s,item),'');
 const next=previewEntry(s,'card.give');
 assert.equal(next.representativeVerbCardDefId,'card.give');
 assert.deepEqual(next.cardDefIds,['card.to']);
 assert.ok(buyShopItem(s,'test',item.itemId).ok);
 assert.deepEqual(previewEntry(s),next);
 assert.equal(entryAdvice(s,offer(s,'for')),'');
});

test('0912 S05 · one eligible WORD preserves actual offer, price, operation and RNG',()=>{
 const s=assigned(2,['make']);
 s.milestoneIds.push('STAGE1_CLEAR');
 s.status='STAGE_INTRO';
 // The constrained catalog, not an injected offer, forces the fallback.
 s.contentManifest.cardDefIds=['card.for',...s.contentManifest.cardDefIds.filter(id=>id.startsWith('card.operation.'))];
 const legacy=structuredClone(s);
 delete legacy.config.shopStockPolicy;
 const shop=createShop(s);
 assert.deepEqual(shop,createShop(legacy));
 assert.deepEqual(s.rng,legacy.rng);
 const item=shop.inventory.find(i=>i.role==='LOCAL_SYNTAX_RELEVANT');
 assert.equal(item.cardDefId,'card.for');
 assert.equal(item.price,6);
 assert.equal(shop.inventory.at(-1).role,'DEDICATED_OPERATION');
 assert.equal(entryAdvice(s,item),free);
 assert.equal(createShop(s),shop);
 assert.deepEqual(s.rng,legacy.rng);
});

test('0912 S07 · refresh advice only after a transaction',()=>{
 const s=assigned(2,['make']);
 const item=offer(s,'for');
 const same=cardDefinition('card.for',s);
 const keep=[same],stock=structuredClone(s);
 assert.equal(entryStockCandidates(s,keep),keep);
 assert.equal(entryAdvice(s,item),free);
 assert.equal(entryAdvice(s,{...item,polishLevel:1}),'');
 assert.equal(entryAdvice(s,{...item,specialEffectId:'different'}),'');
 const alternatives=['card.food','card.to'].map(id=>cardDefinition(id,s));
 assert.deepEqual(entryStockCandidates(s,[...alternatives,same]),alternatives);
 assert.deepEqual(s,stock);
 assert.ok(useShopService(s,'test','POLISH',{targetCardInstanceId:s.activeCardIds[0]}).ok);
 assert.equal(entryAdvice(s,item),free);
 assert.ok(useShopService(s,'test','REMOVE',{targetCardInstanceId:s.activeCardIds[0],confirmRemoval:true}).ok);
 assert.equal(entryAdvice(s,item),'');
 assert.deepEqual(s.shop.inventory,stock.shop.inventory);
 assert.deepEqual(previewEntry(s).cardDefIds,['card.give','card.to']);
 assert.ok(buyShopItem(s,'test',item.itemId).ok);
 assert.equal(entryAdvice(s,item),'');
 assert.deepEqual(defs(s,grantStage2Entry(s).cardInstanceIds),['card.give','card.to']);
 assert.deepEqual(s.rng,stock.rng);
});

test('0912 S08 · losing a connector choice is not a guaranteed free copy',()=>{
 for(const word of ['and','or','because','when','but','if']){
  const s=assigned(4,['that']);
  const item=offer(s,word),before=structuredClone(s);
  assert.deepEqual(previewEntry(s).choices,['card.and','card.but','card.because']);
  assert.deepEqual(previewEntry(s).cardDefIds,['card.think']);
  assert.equal(entryAdvice(s,item),'구매하면 입장 때 연결어를 따로 고르지 않아요.');
  assert.deepEqual(s,before);
  assert.ok(buyShopItem(s,'test',item.itemId).ok);
  assert.deepEqual(previewEntry(s).choices,[]);
  assert.deepEqual(grantStage4Entry(s).cardDefIds,['card.think']);
 }
 const s=assigned(4,['and','think']);
 assert.equal(entryAdvice(s,offer(s,'that')),free);
 assert.equal(entryAdvice(s,offer(s,'think')),'');
 assert.deepEqual(grantStage4Entry(s).cardDefIds,['card.that']);
});

test('0912 S09/10 · optional choices, temporary materials and pack unlocks are separate',()=>{
 for(const choice of ['WHO','WHICH','NONE']){
  const s=assigned(8,['who','which']);
  assert.equal(entryAdvice(s,offer(s,'who')),'');
  assert.deepEqual(previewEntry(s).choices,['card.who','card.which','NONE']);
  assert.deepEqual(previewEntry(s).cardDefIds,[]);
  grantWaterwaysEntry(s,choice);
  assert.equal(s.activeCardIds.length,choice==='NONE'?2:3);
  assert.deepEqual(previewEntry(s).choices,[]);
 }
 const s=assigned(6,['i']);
 assert.equal(entryAdvice(s,offer(s,'good')),'');
 assert.deepEqual(previewEntry(s).cardDefIds,[]);
 const frost=previewEntry(s).battleOnly;
 assert.deepEqual(frost,['card.than','card.more','card.good']);
 assert.deepEqual(defs(s,createFrostSupply(s).temporaryCardIds),frost);
 assert.equal(s.activeCardIds.length,1);
 const corridor=assigned(10,['i']);
 assert.equal(entryAdvice(corridor,offer(corridor,'can')),'');
 assert.equal(previewEntry(corridor).unlockPacks.length,1);
 assert.deepEqual(previewEntry(corridor).cardDefIds,[]);
 for(const [stage,grant] of [[3,grantStage3Entry],[5,grantStage5Entry]]){
  const run=assigned(stage,['have','need','like']),plan=previewEntry(run);
  assert.deepEqual(grant(run).cardDefIds,plan.cardDefIds);
 }
});
