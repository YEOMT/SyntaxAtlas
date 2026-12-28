// See docs/beta0912/FLOW.md. Inputs are command streams produced by
// beta099-journey in two checkouts, never handcrafted hands or combat states.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {RunController} from '../src/game/runController.js';
import {send,resume,start} from './helpers/starter096.js';
import {ENTRY_STOCK_POLICY} from '../src/game/shopFlow.js';
import {entryAdvice} from '../src/game/entryPreview.js';

const [old,dir]=process.argv.slice(2);
const legacy=await import(pathToFileURL(resolve(old,'tests/helpers/starter096.js')));
const json=value=>JSON.parse(JSON.stringify(value));
const streamFor=(commands,id,runId)=>JSON.parse(JSON.stringify(commands).replaceAll(id,runId));
function restore(c){
  const loaded=new RunController({profile:json(c.getProfile())});
  const state=json(c.getState());
  send(loaded,'RESUME_RUN',{state});
  assert.deepEqual(loaded.getState(),state);
  resume(loaded);
  return loaded;
}

// True .11 save, both the unresolved last reward and the existing stock.
{
  const c=legacy.start('traveler',{seed:'review-28'});
  const commands=JSON.parse(readFileSync(new URL('fixtures/beta0912-review-28.json',import.meta.url),'utf8')
    .replaceAll('__RUN__',c.getState().runId));
  const last=commands.pop();
  for(const cmd of commands)send(c,cmd.type,cmd);
  const unopened=restore(c);
  for(const actor of [c,unopened])send(actor,last.type,last);
  const open=restore(c);
  for(const actor of [open,unopened]){
    const state=actor.getState();
    assert.equal(state.config.shopStockPolicy,undefined);
    assert.deepEqual(state,c.getState());
    const {shopId,inventory}=state.shop;
    const item=inventory.find(i=>i.cardDefId==='card.for');
    assert.equal(entryAdvice(state,item),'현재 덱이면 입장 시 무료 보충');
    send(actor,'SHOP_BUY',{expectedRevision:state.revision,commandId:'paid',shopId,itemId:item.itemId});
    resume(actor);
    send(actor,'LEAVE_SHOP',{expectedRevision:actor.getState().revision,commandId:'left',shopId});
    send(actor,'ENTER_STAGE');
    const end=actor.getState();
    assert.equal(end.activeCardIds.length,29);
    assert.equal(end.economy.gold,18);
    assert.deepEqual(end.entryGrants['stage.02'].cardInstanceIds,[]);
  }
  assert.deepEqual(open.getState(),unopened.getState());
  console.log('0.90.11 review-28: pre-shop and open saves, purchase, entry matched');
}

function jsonWithOldPracticeStamp(state){
  return JSON.parse(JSON.stringify(state,(k,v)=>k==='practiceContext'&&['0.90.12','0.90.13','0.90.14','0.90.15','0.90.16'].includes(v?.appVersion)
    ? {...v,appVersion:'0.90.11'}:v));
}
function route(d,version){
  const root=resolve(dir,version);
  const name='traveler'+d;
  const {deck,difficulty,seed,commands,results}=JSON.parse(readFileSync(resolve(root,name+'.json'),'utf8'));
  const isOld=version==='base';
  const c=(isOld?legacy.start:start)(deck,{difficulty,seed});
  const oldId=commands.find(cmd=>cmd.type==='FINISH_PRESENTATION').attackId.split(':')[0];
  const stream=streamFor(commands,oldId,c.getState().runId);
  const shops=[],battles=[],rewards=[],choices=[],boss=[],events=[],seen=new Set();
  let mirror,attacks=0,killed=false,runes=0,restored=0;
  for(const cmd of stream){
    const type=cmd.type;
    const {resolution:r}=send(c,type,cmd);
    if(mirror)send(mirror,type,cmd);
    if(type==='SUBMIT'){
      const expected=results[attacks++];
      assert.equal(r.finalPower,expected.power);
      assert.equal(r.actualHpLoss,expected.loss);
      assert.equal(r.killed,expected.killed);
      assert.deepEqual(r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId.slice(5)),expected.runes);
      runes+=expected.runes.length;
      killed=r.killed;
    }
    if(!['START_BATTLE','NEXT_STAGE','ENTER_STAGE','NEXT_BATTLE','CHOOSE_REWARD','SKIP_REWARD',
      'LEAVE_SHOP','SHOP_BUY','SHOP_SERVICE','CHOOSE_STAGE4_CONNECTOR','CHOOSE_STAGE8_WORD',
      'FINISH_PRESENTATION'].includes(type))continue;
    const state=c.getState(),n=state.progress.battleNumber;
    assert.equal(state.config.shopStockPolicy,isOld?undefined:ENTRY_STOCK_POLICY);
    if(mirror){
      const reflected=mirror.getState();
      // Only newly fired attacks after a migration stamp the new app in
      // practice metadata. restore() above always checks exact equality.
      if(isOld)assert.deepEqual(jsonWithOldPracticeStamp(reflected),state);
      else assert.deepEqual(reflected,state);
    }
    if(type==='CHOOSE_STAGE4_CONNECTOR'||type==='CHOOSE_STAGE8_WORD')choices.push(cmd.cardDefId??cmd.choice);
    if(type==='FINISH_PRESENTATION'&&killed){
      if(n<48){
        assert.equal(state.status,'REWARD');
        assert.equal(state.reward.battleNumber,n);
        assert.equal(state.reward.type,n===2?'RUNE_INTRO':'MIXED');
        rewards.push(n);
        if(state.combat.enemyState.kind==='REGIONAL_BOSS'){
          boss.push(n);
          assert.ok(state.reward.choices.every(i=>i.kind==='RUNE'));
        }
        if(n===3)mirror=restore(c);
      }else{
        assert.equal(state.reward,null);
        assert.equal(state.status,n===50?'CONTENT_COMPLETE':'BETWEEN_BATTLES');
      }
    }
    if(state.status==='SHOP'&&!seen.has(state.shop.shopId)){
      shops.push(n-1);
      seen.add(state.shop.shopId);
      events.push(state.shop.inventory.map(i=>i.runeId??i.cardDefId));
      assert.equal(state.entryGrants[state.shop.stageId],undefined);
      mirror=restore(c);
      restored++;
    }
    if(type==='LEAVE_SHOP'){
      assert.equal(state.status,'STAGE_INTRO');
      mirror=restore(c);
      restored++;
    }
    if(state.status==='BATTLE'&&n!==battles.at(-1)){
      battles.push(n);
      if([7,12,17,37,42,47].includes(n))
        writeFileSync(resolve(root,name+'-'+n+'.json'),JSON.stringify({profile:c.getProfile(),state}));
      if(n>=48)mirror=restore(c);
    }
  }
  const end=c.getState();
  assert.deepEqual(battles,Array.from({length:50},(_,i)=>i+1));
  assert.deepEqual(rewards,battles.slice(0,47));
  assert.deepEqual(boss,[3,7,12,17,22,27,32,37,42,47]);
  assert.deepEqual(shops,[3,12,22,32,42,47]);
  assert.deepEqual(choices,['card.and','WHICH']);
  assert.equal(attacks,results.length);
  assert.equal(end.progress.contentBoundary,'FINAL50_CLEAR');
  assert.deepEqual(end.finale.phaseClearReceipts.map(r=>r.battleNumber),[48,49,50]);
  assert.equal(new Set(end.settlementIds).size,end.settlementIds.length);
  assert.equal(end.finale.clearRecord.runId,end.runId);
  console.log(version,d,seed,stream.length,attacks,runes,battles.length,rewards.length,boss.length,shops.length,restored,end.economy.gold,end.activeCardIds.length);
  return {results,events,rng:end.rng,deck:end.activeCardIds.map(id=>end.cardInstances[id].cardDefId),gold:end.economy.gold};
}

for(const d of [1,2]){
  const before=route(d,'base'),after=route(d,'new');
  // This seed does not produce a redundant stock slot. review-28 above does.
  assert.deepEqual(after,before);
}
