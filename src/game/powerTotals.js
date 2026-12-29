import {safeInteger,addSafe} from '../engine/numeric.js';
import {hasGrammar0917} from '../data/betaPolicy.js';

const power=n=>safeInteger(n,'finalPower',{min:0});
export function appendPower(previous,attack){
 return addSafe(power(previous===undefined?0:previous),power(attack.finalPower));
}

// Never estimate power from HP. Only verified full receipt windows can
// reconstruct an entire run. Otherwise, start at the resume boundary.
function receiptTotal(run,count){
 const {history,lastAttack}=run.stats;
 if(!count)return 0;
 if(!Array.isArray(history)||history.length<count||history[0].attackId!==lastAttack?.attackId)return;
 const window=history.slice(0,count);
 if(new Set(window.map(r=>r.attackId)).size!==count||!window.every(r=>
   r.accepted&&r.runId===run.runId&&r.sentenceSnapshot?.gradingPolicy&&
   (r.scoreTimeline.at(-1)?.after??0)===r.finalPower))return;
 return window.reduce(appendPower,0);
}

export function validatePower(run){
 const {stats}=run;
 if(stats?.totalPower===undefined){
  if(hasGrammar0917(run.gradingPolicy)||stats?.powerStartAttack!==undefined)throw Error('누적 위력 기록이 없습니다.');
  return;
 }
 const value=power(stats.totalPower);
 const skipped=stats.powerStartAttack===undefined?0:power(stats.powerStartAttack);
 if(skipped>power(stats.attacks)||skipped&&hasGrammar0917(run.gradingPolicy))throw Error('누적 위력 시작점이 잘못되었습니다.');
 const count=stats.attacks-skipped;
 const recent=receiptTotal(run,Math.min(count,stats.history?.length??0));
 if(recent!==undefined&&(value<recent||count<=stats.history?.length&&value!==recent))
  throw Error('공격 기록과 누적 위력이 다릅니다.');
}

export function restorePower(run){
 const s=run.stats;
 if(!s||s.totalPower!==undefined||!s.attacks)return;
 const total=receiptTotal(run,s.attacks);
 if(total!==undefined)s.totalPower=total;
 else {s.totalPower=0;s.powerStartAttack=s.attacks;}
}
