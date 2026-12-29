// Sensitivity only. Take the first #7 and #27 loss per starter/difficulty.
// Replay the exact commands up to the loss battle. Change only its choices.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {start,send} from '../../tests/helpers/starter096.js';
import {travel} from './trip.mjs';
import assert from 'node:assert/strict';
const [root,out,mode]=process.argv.slice(2);
const quantity=mode==='quantity';
const seen=new Set(),rows=[];
for(let i=1;i<=200;i++){
  const r=JSON.parse(readFileSync(join(root,String(i).padStart(3,'0')+'.json'),'utf8'));
  const {plan,commands,reached:n}=r,key=plan.deck+plan.difficulty+'-'+n;
  if(![7,27].includes(n)||r.status!=='DEFEAT')continue;
  if(quantity?n!==27:seen.has(key))continue;
  seen.add(key);
  const controller=start(plan.deck,plan);
  const old=commands.find(x=>x.type==='FINISH_PRESENTATION').attackId.split(':')[0];
  const prefix=JSON.parse(JSON.stringify(commands.slice(1,r.battles.at(-1).actionsStart)).replaceAll(old,controller.getState().runId));
  const prior=r.battles.flatMap(b=>b.attacks);
  let k=0;
  for(const cmd of prefix){
    const result=send(controller,cmd.type,cmd);
    if(cmd.type==='SUBMIT')assert.equal(result.resolution.finalPower,prior[k++].power);
  }
  const s=controller.getState();
  assert.equal(s.progress.battleNumber,n);
  assert.deepEqual(s.combat.handIds.map(i=>s.cardInstances[i].cardDefId.slice(5)),r.battles.at(-1).opening);
  const alternate=travel(plan,0,{controller,until:n,alternate:quantity?'quantity':true});
  assert.notEqual(alternate.status,'STOP',alternate.error);
  const points=b=>b.attacks.reduce((v,a)=>v+a.loss,0);
  const alt=alternate.battles.at(-1);
  const cost=b=>[b.attacks.length,b.prepares,b.exchanges.length,b.ops.length,b.remaining];
  rows.push([plan.id,plan.deck,plan.style,plan.difficulty,plan.seed,n,k,points(r.battles.at(-1)),points(alt),
    Number(alt.attacks.at(-1)?.killed??false),alt.attacks.map(a=>a.text).join(' / '),
    ...cost(r.battles.at(-1)),...cost(alt),alt.attacks.flatMap(a=>a.boss??[]).join(' / ').replaceAll(',',' ')]);
  console.log(rows.at(-1).join(','));
}
if(quantity)assert.ok(rows.length>0);
else assert.equal(rows.filter(row=>row[5]===7).length,10);
assert.ok(rows.some(row=>row[5]===27));
writeFileSync(join(out,quantity?'journeys-quantity.csv':'journeys-sensitivity.csv'),'case,deck,style,difficulty,seed,battle,matchedPriorAttacks,beforeDamage,alternateDamage,win,alternateAttacks,beforeSubmits,beforePrepare,beforeExchanges,beforeOperations,beforeRemaining,afterSubmits,afterPrepare,afterExchanges,afterOperations,afterRemaining,feedback\n'+rows.map(x=>x.join(',')).join('\n')+'\n');
