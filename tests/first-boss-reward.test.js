import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {start,send,resume} from './helpers/starter096.js';
import {registryForVersion} from '../src/data/language/index.js';
import {harborEntryPlan,previewEntry} from '../src/game/entryPreview.js';

const stream=readFileSync(new URL('fixtures/first-boss-pilot15.json',import.meta.url),'utf8');
test('First boss • resume the actual take deck and settle each rune or skip exactly once',()=>{
  const c=start('traveler',{seed:'pilot15',vocabularyMode:'FREE'});
  for(const cmd of JSON.parse(stream.replaceAll('__RUN__',c.getState().runId)))send(c,cmd.type,cmd);
  const before=c.getState();
  assert.equal(before.status,'REWARD');
  assert.equal(before.progress.battleNumber,3);
  assert.ok(before.activeCardIds.some(id=>before.cardInstances[id].cardDefId==='card.take'));
  const {choices,offerId,skipGold}=before.reward;
  assert.deepEqual(choices.map(x=>x.runeId),['rune.malachite','rune.gerund','rune.pinkDiamond']);
  for(const choice of [...choices,null]){
    send(c,'RESUME_RUN',{state:JSON.parse(JSON.stringify(before))});
    const cmd={type:choice?'CHOOSE_REWARD':'SKIP_REWARD',offerId,choiceId:choice?.choiceId??'SKIP'};
    send(c,cmd.type,cmd);
    const shop=c.getState();
    assert.equal(shop.status,'SHOP');
    assert.equal(shop.progress.stageId,'stage.02');
    assert.equal(shop.economy.gold,before.economy.gold+(choice?0:skipGold));
    const equipped=s=>s.runes.orderedInstanceIds.map(id=>s.runes.instances[id].runeId);
    assert.deepEqual(equipped(shop),choice?[...equipped(before),choice.runeId]:equipped(before));
    assert.equal(c.dispatch(cmd).ok,false);
    assert.deepEqual(c.getState(),shop);
    resume(c);
    const plan=previewEntry(shop);
    assert.deepEqual(plan.cardDefIds,['card.give','card.to']);
    send(c,'LEAVE_SHOP',{shopId:shop.shop.shopId});
    send(c,'ENTER_STAGE');
    const battle=c.getState(),grant=battle.entryGrants['stage.02'];
    assert.equal(battle.progress.battleNumber,4);
    assert.equal(battle.status,'BATTLE');
    assert.deepEqual(grant.cardInstanceIds.map(id=>battle.cardInstances[id].cardDefId),plan.cardDefIds);
    resume(c);
  }
});

test('Harbor • only supported dative pairs can represent the entry grant',()=>{
  const s=start('traveler',{seed:'pilot15',vocabularyMode:'FREE'}).getState();
  const registry=registryForVersion(s);
  const deck=(...ids)=>({...s,activeCardIds:ids,cardInstances:Object.fromEntries(ids.map(id=>
    [id,{instanceId:id,cardDefId:id,polishLevel:0,specialEffectId:null}]))});
  assert.deepEqual(harborEntryPlan(deck('card.take','card.to')).cardDefIds,['card.give']);
  assert.deepEqual(harborEntryPlan(deck('card.take'),'card.teach'),{
    representativeVerbCardDefId:'card.teach',connectorCardDefId:'card.to',cardDefIds:['card.to']});
  assert.deepEqual(harborEntryPlan(deck('card.take','card.make','card.for')).cardDefIds,[]);
  for(const card of Object.values(registry.cardById)){
    if(!card.runtimeReady)continue;
    const plan=harborEntryPlan(deck(card.id));
    assert.ok(['card.to','card.for'].includes(plan.connectorCardDefId),card.id);
    assert.deepEqual(harborEntryPlan(deck(),card.id),plan,card.id);
  }
});
