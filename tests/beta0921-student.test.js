import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {attack,send,start} from './helpers/starter096.js';
import {observe} from '../tools/beta0921/journeys/observe.mjs';
import {decide,options} from '../tools/beta0921/journeys/policy.mjs';

const sources = name => readFileSync(new URL('../tools/beta0921/journeys/'+name+'.mjs',import.meta.url),'utf8');
const plans = readFileSync(new URL('../tools/beta0920/plans.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1);

test('S04 isolated decisions see only public ordinals, with no answer or future oracle',()=>{
  assert.doesNotMatch(sources('policy'),/\b(?:import|require|eval|seed|rng|runId|drawIds|cardInstanceId|analyzer|attackResolver|dispatch|process|Date|random)\b/);
  assert.doesNotMatch(sources('trip'),/\b(?:analyzeSentence|analyzer|attackResolver|drawIds|rng|propose|resolveAttack|random)\b/);
  const c=start('traveler');
  send(c,'START_BATTLE');
  const state=c.getState(), snapshot=structuredClone(state);
  const hidden=structuredClone(state);
  hidden.combat.drawIds.reverse();
  hidden.config.seed='different hidden seed';
  const opts={style:'S4'};
  const {view}=observe(state,opts);
  assert.deepEqual(view,observe(hidden,opts).view);
  const data=JSON.stringify(view);
  assert.doesNotMatch(data,/starter\.\d|runId|"id":"(?!form\.)|rng|seed|drawIds|runId|handIds|Profile|school-wednesday/);
  assert.deepEqual(decide(view),decide(JSON.parse(data)));
  assert.deepEqual(state,snapshot);
  assert.deepEqual(c.getState(),snapshot);
});

for(const id of [171,175,179,191,195,199]){
  test('S05 short opening and final-turn fallback '+id,()=>{
    const [,deck,d,style,seed,vocabularyMode]=plans[id-1].split(',');
    const difficulty=Number(d);
    const c=start(deck,{difficulty,seed,vocabularyMode});
    send(c,'START_BATTLE');
    const state=c.getState();
    const {view,ids}=observe(state,{style});
    assert.equal(view.hand.map(x=>x.key).join(' '),'run he because music you really');
    const candidate=options(view).find(x=>x.cards.map(w=>w.formId).join(' ')==='form.he.subject form.run.third');
    assert.ok(candidate);
    for(const remaining of [view.remaining,1]){
      const choice=decide({...view,remaining});
      assert.equal(choice.type,'ATTACK');
      assert.equal(choice.proposal.key,candidate.key);
    }
    const r=attack(c,candidate.cards.map(w=>({cardInstanceId:ids[w.index],selection:{formId:w.formId}})));
    assert.deepEqual([r.enemyHpBefore,r.finalPower,r.killed,r.analysis.credit.grade],[difficulty===1?75:77,81,true,'FULL']);
    assert.equal(c.getState().status,'REWARD');
  });
}
