import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const load=p=>import(pathToFileURL(resolve(p)));
const {start,send,attack}=await load('tests/helpers/starter096.js');
const {observe}=await load('tools/beta0921/journeys/observe.mjs');
const {decide,options}=await load('tools/beta0921/journeys/policy.mjs');
const plans=readFileSync('tools/beta0920/plans.csv','utf8').trim().split(/\r?\n/);
const results=[];
for(const id of [171,175,179,191,195,199]){
 const [,deck,d,style,seed,vocabularyMode]=plans[id].split(',');
 for(const defer of [0,5]){
  const difficulty=Number(d),c=start(deck,{difficulty,seed,vocabularyMode});
  send(c,'START_BATTLE');
  for(let t=0;t<defer;t++)send(c,'PREPARE',{confirmed:true});
  const {view,ids}=observe(c.getState(),{style});
  assert.equal(view.remaining,6-defer);
  const short=options(view).find(x=>x.cards.map(w=>w.formId).join(' ')==='form.he.subject form.run.third');
  assert.ok(short);
  const current=decide(view);
  assert.ok(!['HOLD','PREPARE'].includes(current.type));
  const r=attack(c,short.cards.map(w=>({cardInstanceId:ids[w.index],selection:{formId:w.formId}})));
  assert.equal(c.getState().status,'REWARD');
  assert.equal(r.finalPower,81);
  results.push({id,difficulty,style,prepare:defer,hp:r.enemyHpBefore,hand:view.hand.map(w=>w.key).join(' '),
   power:r.finalPower,grade:r.analysis.credit.grade,win:r.killed,next:c.getState().status,
   policyDecision:current.type,policyForms:current.proposal?.key});
 }
}
console.log(JSON.stringify(results,null,2));
