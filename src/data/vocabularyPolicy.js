// Chosen only when creating a run. Missing preserves the frozen historical lexicon.
export const VOCABULARY_POLICY = 'vocabulary.0.19.0';
export const VOCABULARY_LANGUAGE_VERSION = '0.19.0';
export const SUPPLY_EXCLUDED_019 = Object.freeze(['card.information','card.technology','card.environment','card.interesting']);
export const hasVocabulary019 = value => value?.vocabularyPolicy === VOCABULARY_POLICY;
export function vocabularySupplyAllowed(cardDefId,run) {
  return !hasVocabulary019(run) || !SUPPLY_EXCLUDED_019.includes(cardDefId);
}
export function validateVocabularyPolicy(run) {
  const policy=run.vocabularyPolicy;
  if(policy!==undefined&&policy!==VOCABULARY_POLICY)throw Error('Unknown vocabulary policy');
  if(run.contentManifest?.vocabularyPolicy!==policy)throw Error('Mismatched vocabulary manifest');
  if(policy!==undefined) {
    if(run.version!=='0.14.0'||run.contentVersions?.language!==VOCABULARY_LANGUAGE_VERSION||run.contentVersions?.generator!==VOCABULARY_LANGUAGE_VERSION||run.generationTrace?.generatorVersion!==VOCABULARY_LANGUAGE_VERSION)throw Error('Mismatched vocabulary contract');
  } else if(run.contentVersions?.language===VOCABULARY_LANGUAGE_VERSION||run.contentVersions?.generator===VOCABULARY_LANGUAGE_VERSION||run.generationTrace?.generatorVersion===VOCABULARY_LANGUAGE_VERSION)throw Error('Missing vocabulary policy');
  for(const receipt of [...(run.stats?.history??[]),run.stats?.lastAttack,run.tutorialSession?.lastAttack].filter(Boolean)) {
    if(policy!==undefined&&receipt.sentenceSnapshot?.languageVersion!==VOCABULARY_LANGUAGE_VERSION||policy===undefined&&receipt.sentenceSnapshot?.languageVersion===VOCABULARY_LANGUAGE_VERSION)throw Error('Mismatched attack vocabulary policy');
  }
  for(const snapshot of [run.finale?.bestAttackSnapshot,run.finale?.qaBestAttackSnapshot].filter(Boolean))if(snapshot.vocabularyPolicy!==policy)throw Error('Mismatched best attack vocabulary policy');
  return true;
}
