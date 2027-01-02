import {APP_VERSION} from '../appVersion.js';
import {GRADING_0921,GRADING_0922} from '../data/betaPolicy.js';
import {vocabularySupplyAllowed} from '../data/vocabularyPolicy.js';
import {registryForVersion} from '../data/language/index.js';

// No inventory, seed, player identifier or mutable state goes in a review.
// Only ordinary grammatical helpers can be borrowed during practice.
export const supportWords=['card.a','card.the','card.to','card.for','card.of','card.in','card.at',
 'card.on','card.with','card.by','card.from','card.be','card.that','card.and','card.if','card.will','card.can'];

export function practiceContext(run){
 const {stageId,battleNumber}=run.progress;
 const registry=registryForVersion(run);
 const unlocked=new Set([...(run.eligibility?.runStartUnlockBaseline??[]),...(run.eligibility?.runOwnUnlocks??[])]);
 const support=supportWords.filter(id=>{
  const def=registry.cardById[id];
  if(!def||!vocabularySupplyAllowed(id,run)||!(def.availability?.runtimeReady??def.runtimeReady))return false;
  if(run.contentManifest?.cardDefIds&&!run.contentManifest.cardDefIds.includes(id))return false;
  const gate=def.requiredUnlockId??def.availability?.requiredUnlockId;
  return (def.availability?.rewardWeight??def.rewardWeight)>0&&(!gate||unlocked.has(gate));
 });
 // The receipt identifies the original classroom build. Finishing a saved
 // edit must produce the same history as submitting before the upgrade.
 const appVersion=run.gradingPolicy===GRADING_0921?'0.90.21':run.gradingPolicy===GRADING_0922?'0.90.22':APP_VERSION;
 return {appVersion,stageId,battleNumber,difficulty:run.config.difficulty,commaUnlocked:run.combat?.commaUnlocked===true,support};
}
