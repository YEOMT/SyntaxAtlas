import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {start,send,resume} from './helpers/starter096.js';
import {previewEntry} from '../src/game/entryPreview.js';
import {entrySummary} from '../src/ui/entryResources.js';
import {grantStage3Entry} from '../src/game/timeCanyon.js';
import {grantStage5Entry} from '../src/game/wishDesert.js';
import {grantStage4Entry} from '../src/game/skyIslands.js';
import {grantWaterwaysEntry} from '../src/game/ancientWaterways.js';

test('0913 · destination resources reflect the current inventory including removal and saved stock',()=>{
  const c=start('traveler',{seed:'review-28'});
  const review=readFileSync(new URL('fixtures/beta0912-review-28.json',import.meta.url),'utf8');
  for(const event of JSON.parse(review.replaceAll('__RUN__',c.getState().runId)))send(c,event.type,event);
  const shop=c.getState();
  for(const step of ['leave','buy','remove']){
    send(c,'RESUME_RUN',{state:shop});
    const act=(type,fields={})=>send(c,type,{shopId:shop.shop.shopId,commandId:step+c.getState().revision,expectedRevision:c.getState().revision,...fields});
    if(step==='buy')act('SHOP_BUY',{itemId:shop.shop.inventory.find(i=>i.cardDefId==='card.food').itemId});
    if(step==='remove')act('SHOP_SERVICE',{serviceKind:'REMOVE',targetCardInstanceId:shop.activeCardIds.find(id=>shop.cardInstances[id].cardDefId==='card.make'),confirmRemoval:true});
    resume(c);
    const before=c.getState(),copy=structuredClone(before);
    const formatted=entrySummary(before);
    assert.deepEqual(before,copy);
    assert.equal(formatted.count,step==='leave'?28:step==='buy'?29:27);
    assert.equal(formatted.grant,'입장 시 +'+(step==='remove'?2:1)+'장');
    act('LEAVE_SHOP');
    const intro=c.getState();
    assert.deepEqual(entrySummary(intro,true),formatted);
    assert.equal(entrySummary(intro).grant,'');
    send(c,'ENTER_STAGE');
    const after=c.getState();
    assert.equal(after.activeCardIds.length,formatted.count+previewEntry(before).cardDefIds.length);
    assert.equal(after.economy.gold,before.economy.gold);
    assert.equal(entrySummary(after,true).grant,'');
  }
});

// Small inventories isolate each kind of grant without inventing UI controls.
function missing(stage){
  const s=start('traveler',{seed:'watch-deck-count'}).getState();
  s.progress={stageId:'stage.'+String(stage).padStart(2,'0'),roundIndex:0,battleNumber:[0,1,4,8,13,18,23,28,33,38,43][stage],contentBoundary:null};
  s.activeCardIds=s.activeCardIds.filter(id=>['card.be','card.have','card.make'].includes(s.cardInstances[id].cardDefId));
  return s;
}
test('0913 · choices stay independent of guaranteed copies and disappear once resolved',()=>{
  const sky=missing(4);
  assert.deepEqual(entrySummary({...sky,status:'SHOP'}),{count:4,grant:'입장 시 +2장',choice:'연결어 선택'});
  grantStage4Entry(sky,{connectorCardDefId:'card.but'});
  assert.deepEqual(entrySummary(sky,true),{count:7,grant:'',choice:''});
  const city=missing(8);
  assert.deepEqual(entrySummary(city,true),{count:4,grant:'',choice:'관계사 선택'});
  grantWaterwaysEntry(city,'NONE');
  assert.deepEqual(entrySummary(city,true),{count:4,grant:'',choice:''});
});
test('0913 · only permanent grants increase the announced deck at a first encounter',()=>{
  for(const [stage,grant] of [[3,grantStage3Entry],[5,grantStage5Entry]]){
    const s=missing(stage),before=structuredClone(s);
    const preview=entrySummary(s,true);
    assert.deepEqual(s,before);
    assert.equal(entrySummary({...s,status:'BETWEEN_BATTLES'},true).grant,'');
    grant(s);
    const delta=s.activeCardIds.length-preview.count;
    assert.ok(delta>0);
    assert.equal(preview.grant,'입장 시 +'+delta+'장');
    assert.equal(entrySummary(s,true).grant,'');
    assert.deepEqual(s.rng,before.rng);
  }
  for(const stage of [1,6,7,9,10]){
    const s=missing(stage);
    if(stage>1)assert.ok(previewEntry(s).battleOnly.length+previewEntry(s).unlockPacks.length);
    assert.deepEqual(entrySummary(s,true),{count:4,grant:'',choice:''});
  }
});
