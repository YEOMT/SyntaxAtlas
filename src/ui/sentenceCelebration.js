import {formatSentence} from '../punctuation.js';
import {bossFeedback} from './bossFeedback.js';

// Only the killing receipt of this battle can explain a victory.
export function victoryLine(state){
 const r=state.stats?.lastAttack;
 if(!r?.killed||!r.battleId||r.battleId!==state.combat?.enemyState?.id)return '';
 const transition=bossFeedback(r);
 let line=transition?.progress;
 if(r.bossStateBefore?.id==='SVOO_VEIL'&&line)line='4형식으로 장막 해제';
 if(r.bossStateBefore?.id==='FROST_CRYSTAL_LOCK'&&line)line='마지막 빙결핵 파괴';
 if(!line)return '';
 const snapshot=r.sentenceSnapshot;
 const full=formatSentence(snapshot);
 if(!full)return '';
 if(full.length<=42)return full[0].toUpperCase()+full.slice(1)+(/[.?!]$/.test(full)?'':'.')+' · '+line;
 // Keep the evidence together so that a long sentence cannot push the
 // actual reason beyond the edge of a narrow reward dialog.
 const evidence=r.frostCrystalResult?.eligibleFrostCardIds??r.scoreTimeline?.find(e=>
   e.phase==='BOSS'&&e.highlightCardIds?.length)?.highlightCardIds??
   r.scoreTimeline?.find(e=>e.phase==='REGION')?.highlightCardIds;
 const tokens=snapshot.orderedTokens;
 const first=tokens?.findIndex(t=>evidence?.includes(t.cardInstanceId));
 if(!(first>=0))return line;
 const last=tokens.findLastIndex(t=>evidence.includes(t.cardInstanceId));
 const excerpt=tokens.slice(first,last+1).map(t=>t.surface).join(' ');
 return line+' · '+(first?'… ':'')+excerpt+(last===tokens.length-1?'':' …');
}

// Per presentation, independent of the score accumulator and of the profile.
export function sentenceCue(receipt,event,cue,seen){
 if(!cue||cue.actualDurationMs===0)return cue;
 const grade=receipt.analysis?.credit?.grade;
 const complete=grade==='FULL'&&event.phase==='COMPLETE_BONUS'&&event.sourceId==='COMPLETE_SENTENCE';
 if(complete&&!seen.lock){
  seen.lock=true;
  // The stitch closes and its glint peaks together, inside the existing slot.
  const duration=Math.min(280/(cue.speed??1),cue.actualDurationMs??0);
  return {...cue,fullLock:true,lockDurationMs:duration,lockDelayMs:duration*.68};
 }
 if(!seen.notice&&grade&&grade!=='FULL'&&receipt.finalPower>0&&
   (event.phase==='ACCURACY'||event.phase==='COMPLETE_BONUS')){
  seen.notice=true;
  return {...cue,partialNotice:true};
 }
 return cue;
}

export function impactCues(r,profile,speed=1){
 const crystals=r.bossStateAfter?.crystalsRemaining;
 const broken=r.frostCrystalResult?.brokenCrystalCount;
 return {
  phase:profile.phaseBreak||profile.transition,
  crystals:broken>0&&r.bossStateBefore?.crystalsRemaining-crystals===broken,
  protection:crystals>0&&r.preventedDamage>0,
  unlock:!broken&&!!bossFeedback(r)?.progress,
  crystalDelay:96/speed,
  dissolveDelay:(profile.hitStop+profile.settle*.36)/speed
 };
}
