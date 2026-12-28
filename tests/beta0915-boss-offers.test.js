import assert from 'node:assert/strict';
import test from 'node:test';
import {registryForVersion} from '../src/data/language/index.js';
import {createRewardOffer} from '../src/game/rewards.js';
import {createStream,nextFloat} from '../src/game/rng.js';
import {validateRunState} from '../src/services/localStore.js';
import {shop099} from './helpers/shop099.js';

// #97 already used the current app and grading versions. The original
// expedition manifest, not the next attack, determines its economy.
for(const slots of [2,3])test('0915 regional boss · '+slots+' new slots, old and new odds coexist after reload',()=>{
 const runes=slots===2?{moonstone:1,pinkDiamond:1}:{};
 const controller=shop099({runes,reward:true});
 const state=controller.getState();
 assert.equal(state.contentManifest.bossRunePolicy,'boss-runes.70-30.v1');
 const seed=createStream('runeBoundary.4','reward');
 const first=nextFloat(structuredClone(seed));
 assert.ok(first>=.30&&first<.35);
 const outcomes=[false,true].map(legacy=>{
  const run=structuredClone(state);
  if(legacy)delete run.contentManifest.bossRunePolicy;
  run.reward=null;
  run.rng.reward=structuredClone(seed);
  const offer=createRewardOffer(run,{});
  assert.equal(offer.choices[0].rarity,legacy?'RARE':'UNCOMMON');
  const draws=offer.trace.filter(t=>t.kind==='RUNE_RARITY_DRAW');
  assert.equal(draws.length,slots);
  for(const draw of draws)assert.deepEqual(draw.weights,
   legacy?{UNCOMMON:65,RARE:35}:{UNCOMMON:70,RARE:30});
  assert.equal(run.rng.reward.cursor,slots*2+(slots===2?1:0));
  const copy=JSON.parse(JSON.stringify(run));
  validateRunState(copy,registryForVersion(copy));
  const restored=controller.restoreRun(copy);
  assert.ok(restored.ok,restored.message);
  const reopened=controller.getState();
  assert.deepEqual(reopened,run);
  assert.equal(createRewardOffer(reopened,{}),reopened.reward);
  assert.deepEqual(reopened,run);
  return reopened;
 });
 assert.deepEqual(outcomes[0].rng,outcomes[1].rng);
 if(slots===2){
  assert.equal(outcomes[0].reward.choices[2].role,'OWNED_UPGRADE');
  assert.deepEqual(outcomes[0].reward.choices[2],outcomes[1].reward.choices[2]);
 }
 state.contentManifest.bossRunePolicy='unknown';
 assert.throws(()=>validateRunState(state,registryForVersion(state)),/지역 보스 룬 정책/);
});
