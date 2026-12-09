import {SCORE_BALANCE} from './balance.js';
// Selected once by NEW_RUN. Missing means the original +5 policy, never an upgrade.
export const WORD_POLISH_POLICY='word-polish.0.18.1';
export const WORD_RARITY_POLICY='word-polish.0.18.5';
export const WORD_RARITY_BASES=Object.freeze({COMMON:10,UNCOMMON:15,RARE:20});
export const WORD_POLISH_BONUSES=Object.freeze([0,10,25,45]);
export function validateWordPolishId(policy){
  if(policy!==undefined&&policy!==WORD_POLISH_POLICY&&policy!==WORD_RARITY_POLICY)throw Error('Unknown WORD polish policy');
  return policy;
}
export function wordPolishBonus(level=0,policy,legacyPerLevel=SCORE_BALANCE.polishPerLevel){
  validateWordPolishId(policy);
  if(!Number.isSafeInteger(level)||level<0||level>3)throw RangeError('Invalid WORD polish level');
  return policy!==undefined?WORD_POLISH_BONUSES[level]:level*legacyPerLevel;
}
/** A definition/model/snapshot is required for the new rarity policy; never infer from POS/form. */
export function wordBaseScore(card=10,policy){
  validateWordPolishId(policy);
  if(typeof card==='object'&&card.cardKind&&card.cardKind!=='WORD')throw Error('WORD score requires a WORD card');
  const baseScore=policy===WORD_RARITY_POLICY?WORD_RARITY_BASES[card?.rarity]:typeof card==='number'?card:card.baseScore??10;
  if(!Number.isSafeInteger(baseScore)||baseScore<0)throw RangeError('Invalid WORD base score');
  return baseScore;
}
export function wordCardScore(card=10,level=0,policy,legacyPerLevel=SCORE_BALANCE.polishPerLevel){
  const value=wordBaseScore(card,policy)+wordPolishBonus(level,policy,legacyPerLevel);
  if(!Number.isSafeInteger(value))throw RangeError('Unsafe WORD score');
  return value;
}
export function validateWordPolishPolicy(run){
  const policy=validateWordPolishId(run.wordPolishPolicy);
  if(run.contentManifest?.wordPolishPolicy!==policy||(policy!==undefined&&run.version!=='0.14.0'))throw Error('Mismatched WORD polish policy');
  // These are run-local immutable receipts, not historical profile records.
  for(const receipt of [...(run.stats?.history??[]),run.stats?.lastAttack].filter(Boolean)){
    const recorded=receipt.versions?.balance;
    const recordedPolicy=[WORD_POLISH_POLICY,WORD_RARITY_POLICY].includes(recorded)?recorded:undefined;
    if(receipt.wordPolishPolicy!==policy||(recordedPolicy!==undefined&&recordedPolicy!==policy)||(policy!==undefined&&receipt.accepted&&recorded!==policy))throw Error('Mismatched attack WORD polish policy');
  }
  for(const snapshot of [run.finale?.bestAttackSnapshot,run.finale?.qaBestAttackSnapshot].filter(Boolean)){
    const recorded=snapshot.scorePolicyVersion;
    if(policy!==undefined?recorded!==policy:[WORD_POLISH_POLICY,WORD_RARITY_POLICY].includes(recorded))throw Error('Mismatched best attack WORD polish policy');
  }
  return true;
}
