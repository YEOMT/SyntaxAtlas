// A34. Run from the repo root with two clean historical worktrees (see MIXED.md).
// The only initial data is a returning player's profile. All expedition state,
// including the old attack history and rune offer, comes from game commands.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { send, attack } from './helpers/starter096.js';
import { RUNE_POLICY_0915 } from '../src/data/betaPolicy.js';

const [origin = '../beta099-base', before = '../rune0915-base',
  output = '.local-validation/rune0915/mixed/runs'] = process.argv.slice(2);
mkdirSync(output, {recursive:true});
const json = x => JSON.parse(JSON.stringify(x));
const rune = 'rune.past';
const triggers = r => r.scoreTimeline.filter(e => e.sourceType === 'RUNE' && e.sourceId === rune);

async function engine(dir) {
  const load = file => import(pathToFileURL(resolve(dir,file)));
  const { RunController } = await load('src/game/runController.js');
  const { canSaveRun, validateRunState } = await load('src/services/localStore.js');
  const { registryForVersion, formsForCard } = await load('src/data/language/index.js');
  const { APP_VERSION } = await load('src/appVersion.js');
  return {RunController, canSaveRun, validate:state=>validateRunState(state,registryForVersion(state)),
    registryForVersion, formsForCard, APP_VERSION};
}

function save(engine, controller, label) {
  const state = controller.getState(), file = resolve(output, label+'.json');
  assert.equal(engine.canSaveRun(state), true);
  engine.validate(state);
  writeFileSync(file, JSON.stringify({state, profile:controller.getProfile()}));
  return JSON.parse(readFileSync(file, 'utf8'));
}

function resume(engine, {state, profile}) {
  const controller = new engine.RunController({profile:json(profile)});
  send(controller,'RESUME_RUN',{state:json(state)});
  assert.deepEqual(json(controller.getState()), state);
  return controller;
}

function play(engine, controller, words) {
  const state = controller.getState(), registry = engine.registryForVersion(state);
  const hand = state.combat.handIds.slice();
  const slots = words.split(' ').map(word => {
    const [surface, inflection] = word.split(':');
    const form = id => engine.formsForCard(state.cardInstances[id],{registry}).find(f =>
      f.surface.toLowerCase() === surface && (!inflection || f.id.endsWith('.'+inflection)));
    const i = hand.findIndex(form);
    assert.ok(i >= 0, 'Missing hand card for '+word);
    const id = hand.splice(i,1)[0];
    return {cardInstanceId:id,selection:{formId:form(id).id}};
  });
  const r = attack(controller,slots); // ADD_CARD, SET_FORM, SUBMIT, FINISH_PRESENTATION
  assert.equal(r.credit.grade,'FULL');
  assert.ok(r.analysis.grammarHits.some(h=>h.tag==='TIME.PAST'));
  assert.ok(!r.comboEligibility.unlocks.includes('pack.time.past'));
  assert.ok(!r.scoreTimeline.some(e=>e.sourceId==='TIME.PAST'));
  assert.equal(controller.getState().combat.pendingAttackId,null);
  return r;
}

const old = await engine(origin), base = await engine(before), current = await engine('.');
assert.equal(old.APP_VERSION,'0.90.8');
assert.equal(base.APP_VERSION,'0.90.15');
const {start} = await import(pathToFileURL(resolve(origin,'tests/helpers/starter096.js')));
const c = start('traveler',{seed:'mix3', difficulty:1, vocabularyMode:'BEGINNER'});
send(c,'START_BATTLE');
for (let n=1; n<=2; n++) {
  const opening = c.getState().combat.openingTrace.witnessSlots;
  assert.ok(attack(c,opening).killed);
  const {reward} = c.getState();
  if (n===1) send(c,'SKIP_REWARD',{offerId:reward.offerId});
  else {
    const offered = save(old,c,'old-offer');
    assert.deepEqual(resume(current,offered).getState().reward,offered.state.reward);
    assert.equal(reward.choices[2].runeId,rune);
    send(c,'CHOOSE_REWARD',{offerId:reward.offerId,choiceId:reward.choices[2].choiceId});
  }
  send(c,'NEXT_BATTLE');
}
const first = play(old,c,'you went');
assert.equal(first.finalPower,88);
assert.equal(triggers(first).length,0);
const point = save(old,c,'old');
assert.equal(point.state.progress.battleNumber,3);
assert.equal(point.state.balancePolicy,undefined);
assert.equal(point.state.gradingPolicy,'grading.098.v1');
assert.equal(point.state.combat.enemyState.hp,292);
const [equipped] = Object.values(point.state.runes.instances);
assert.equal(equipped.runeId,rune);
assert.equal(equipped.level,1);

// Replay the very same turn in three builds, from the very same bytes.
const second = 'they had:past books';
const control = resume(old,point);
const legacy = play(old,control,second);
const priorController = resume(base,point);
const previous = play(base,priorController,second);
const priorSave = save(base,priorController,'prior');
const live = resume(current,point);
const r = play(current,live,second);
for (const missed of [legacy,previous]) {
  assert.equal(missed.finalPower,157);
  assert.equal(missed.preRuneScore,126);
  assert.equal(missed.postRuneScore,126);
  assert.equal(triggers(missed).length,0);
  assert.deepEqual(missed.sentenceSnapshot.orderedTokens,r.sentenceSnapshot.orderedTokens);
  assert.deepEqual(missed.comboEligibility,r.comboEligibility);
}
assert.equal(r.sentenceSnapshot.runePolicy,RUNE_POLICY_0915);
assert.deepEqual(r.equippedRuneSnapshot,[equipped]);
assert.deepEqual([r.preRuneScore,r.postRuneScore,r.finalPower,r.actualHpLoss],[126,156,195,195]);
assert.equal(triggers(r).length,1);
const [event] = triggers(r);
assert.deepEqual(event.highlightCardIds,[r.sentenceSnapshot.orderedTokens[1].cardInstanceId]);
assert.deepEqual(event.evidenceRefs,r.analysis.grammarHits.filter(h=>h.tag==='TIME.PAST').map(h=>h.id));
const mixed = save(current,live,'mixed');
assert.deepEqual(mixed.state.rng,control.getState().rng);
assert.deepEqual(mixed.state.combat.handIds,control.getState().combat.handIds);
assert.deepEqual(mixed.state.stats.history.slice(1),point.state.stats.history);
for (const key of ['runes','economy','eligibility','gradingPolicy','balancePolicy','contentManifest'])
  assert.deepEqual(mixed.state[key],point.state[key]);
assert.equal(mixed.state.combat.enemyState.hp,97);
assert.equal(mixed.state.combat.turnsRemaining,4);

// #97 already used grading.0915.v1. Its old hits must remain unchanged
// when the next submission uses both the revised grammar and rune evidence.
const transitional = resume(current,priorSave);
const finalWords = 'a teacher saw games';
const upgradedAttack = play(current,transitional,finalWords);
assert.equal(previous.sentenceSnapshot.gradingPolicy,'grading.0915.v1');
assert.equal(upgradedAttack.sentenceSnapshot.gradingPolicy,'grading.0916.v1');
assert.equal(previous.sentenceSnapshot.runePolicy,undefined);
assert.equal(upgradedAttack.sentenceSnapshot.runePolicy,RUNE_POLICY_0915);
assert.equal(triggers(upgradedAttack).length,1);
assert.equal(upgradedAttack.actualHpLoss,135);
const transitionalSave = save(current,transitional,'prior-mixed');
assert.deepEqual(transitionalSave.state.stats.history.slice(1),priorSave.state.stats.history);
resume(current,transitionalSave);

const again = resume(current,mixed);
const forgeries = {
  policy: s=>delete s.stats.history[0].sentenceSnapshot.runePolicy,
  level: s=>s.stats.history[0].equippedRuneSnapshot[0].level++,
  event: s=>triggers(s.stats.history[0])[0].after++,
  evidence: s=>s.stats.history[0].runeEvidence[rune].cardIds.splice(0),
  legacy: s=>s.stats.history[1].preRuneScore++,
  latest: s=>s.stats.lastAttack.postRuneScore++,
};
for (const [label,forge] of Object.entries(forgeries)) {
  const fake=json(mixed.state);
  forge(fake);
  assert.throws(()=>current.validate(fake),undefined,label);
  assert.equal(again.dispatch({type:'RESUME_RUN',state:fake}).ok,false,label);
  assert.deepEqual(json(again.getState()),mixed.state);
}
const third = play(current,again,finalWords);
assert.equal(triggers(third).length,1);
assert.equal(third.actualHpLoss,97);
assert.ok(third.killed);
const reward = save(current,again,'boss-reward');
assert.equal(reward.state.status,'REWARD');
assert.deepEqual(reward.state.stats.history.slice(1),mixed.state.stats.history);
// Both routes kill the same foe on turn 3. Compare the full legacy offer,
// then upgrade the rune and verify that the historical Lv.1 receipt still loads.
assert.ok(play(old,control,finalWords).killed);
assert.deepEqual(reward.state.reward,json(control.getState().reward));
assert.deepEqual(reward.state.rng,control.getState().rng);
const restored = resume(current,reward);
const upgrade = reward.state.reward.choices.find(c=>c.role==='OWNED_UPGRADE' && c.runeId===rune);
send(restored,'CHOOSE_REWARD',{offerId:reward.state.reward.offerId,choiceId:upgrade.choiceId});
assert.equal(restored.getState().status,'SHOP');
const shop = save(current,restored,'upgraded');
const next = resume(current,shop);
assert.deepEqual(shop.state.stats.history,reward.state.stats.history);
assert.equal(shop.state.runes.instances[equipped.instanceId].level,2);
send(next,'LEAVE_SHOP',{shopId:shop.state.shop.shopId});
assert.equal(next.getState().status,'STAGE_INTRO');
send(next,'ENTER_STAGE');
assert.equal(next.getState().status,'BATTLE');
assert.equal(next.getState().progress.battleNumber,4);
resume(current,save(current,next,'stage2'));
console.log(JSON.stringify({
  old:first.finalPower,
  sameTurn:[legacy,previous,r].map(a=>({grade:a.sentenceSnapshot.gradingPolicy,
    pre:a.preRuneScore, post:a.postRuneScore, hits:triggers(a).length, power:a.finalPower, hp:a.enemyHpAfter})),
  third:third.finalPower, history:reward.state.stats.history.length, upgraded:upgradedAttack.finalPower,
  offers:reward.state.reward.choices.map(c=>c.runeId), status:next.getState().status,
  battle:next.getState().progress.battleNumber, forgeries:Object.keys(forgeries).length,
},null,2));
