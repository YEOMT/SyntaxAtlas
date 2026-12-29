import {gradingRegistry} from '../data/language/index.js';
import {hasIndividualParticiples} from '../data/betaPolicy.js';
import {runeForVersion} from '../data/runes.js';
import {hasStructure} from './clauseCredit.js';
const frames=['SV','SVC','SVO','SVOO','SVOC'];

// Project the submitted analysis and score events only. In particular, zero
// damage from a shield says nothing about which runes fired earlier.
export function inactiveRuneReview(r){
 if(!r.equippedRuneSnapshot?.length||!r.scoreTimeline)return [];
 const fired=new Set(r.scoreTimeline.filter(e=>e.sourceType==='RUNE').map(e=>e.runeInstanceId));
 const result=[];
 const boss=r.visualBasis?.enemyBefore?.bossMechanic;
 const disabled=r.deepRelease?.effectiveDisabledRuneIds??
  (r.status==='INVALID_CORE'&&boss?.id==='FINALE_DEEP'?[boss.sealedRuneInstanceId]:[]);
 for(const {instanceId,runeId,level} of r.equippedRuneSnapshot){
  const definition=runeForVersion(runeId,r.comboEligibility?.balancePolicy?r.comboEligibility:r.analysis);
  if(!definition||definition.group==='UTILITY'||fired.has(instanceId))continue;
  const reason=disabled.includes(instanceId)
   ?note('보스가 이 룬을 봉인했어요.'):explain(r,runeId);
  result.push({runeId,level,nameKo:definition.nameKo,...reason});
 }
 return result;
}

function note(messageKo,cardIds=[]){
 return {messageKo,cardIds:[...new Set(cardIds)]};
}

function explain(r,id){
 const {analysis:a,cardScoringSnapshot:cards,runeEvidence}=r;
 const {issues=[],verbPhrases=[],grammarHits=[]}=a;
 const tokens=r.sentenceSnapshot.orderedTokens;
 const token=key=>tokens.find(t=>t.cardInstanceId===key);
 const evidence=runeEvidence?.[id];
 if(a.status==='INVALID_CORE'||!hasStructure(a.credit))
  return note('먼저 문장 구조를 완성해 주세요.',issues.flatMap(i=>i.cardIds??[]));
 const expected=frames.indexOf(id.slice(5).toUpperCase());
 if(expected!==-1){
  const frame=grammarHits.find(h=>h.scope==='MAIN_CLAUSE'&&h.validity==='VALID'&&h.tag.startsWith('FRAME.'));
  const actual=frame&&frames.indexOf(frame.tag.slice(6));
  if(actual>=0&&expected!==actual)
   return note('주절이 '+(actual+1)+'형식이에요. 이 룬에는 '+(expected+1)+'형식이 필요해요.',frame.cardIds);
 }
 if(id==='rune.pinkDiamond'&&evidence?.reason==='INSUFFICIENT_FAMILIES')
  return note(evidence.count===1?'다른 종류의 고급 문법이 한 가지 더 필요해요.':'서로 다른 고급 문법 두 가지가 필요해요.',evidence.cardIds);
 if(id==='rune.presentPerfect'){
  const vp=verbPhrases.find(v=>v.tenseFamily==='PRESENT'&&v.aspects.includes('PERFECT')&&!v.modal&&
   issues.some(i=>i.code==='AUXILIARY_FORM_REQUIRED'&&i.requiredTense==='PAST_PARTICIPLE'&&i.cardIds.includes(v.lexicalVerbCardId)));
  const verb=vp&&token(vp.lexicalVerbCardId);
  if(verb&&gradingRegistry.formById[verb.selectionId]?.grammaticalFeatures?.tense==='PAST')
   return note(verb.surface+'를 과거형으로 골랐어요. 현재완료에는 과거분사가 필요해요.',vp.verbCardIds);
 }
 const gerund=grammarHits.find(h=>h.tag==='CLAUSE.GERUND');
 if(id==='rune.moonstone'&&hasIndividualParticiples(a)){
  const form=a.formUses?.find(f=>f.validity==='VALID'&&['ING','PP'].includes(f.resolvedMorphology)&&
   ['PROGRESSIVE','GERUND','PERFECT','PASSIVE'].includes(f.function));
  const word=form&&token(form.formCardId);
  if(word){
   const kind={PROGRESSIVE:'진행형',GERUND:'동명사',PERFECT:'완료형',PASSIVE:'수동태'}[form.function];
   return note(word.surface+' · '+kind+'에 쓰여 월장석의 분사로 세지 않아요.',[form.formCardId]);
  }
  return note('수식어나 보어, 분사구문 등으로 바르게 쓰인 분사가 필요해요.');
 }
 if(id==='rune.gerund'){
  const agreement=gerund&&issues.find(i=>i.code==='SUBJECT_VERB_AGREEMENT'&&gerund.cardIds.includes(i.subjectId));
  if(agreement)return note('동명사 주어와 동사의 수를 맞춰 주세요.',[...gerund.cardIds,...agreement.cardIds]);
  const vp=verbPhrases.find(v=>v.chainWellFormed&&v.aspects.includes('PROGRESSIVE')&&v.voice==='ACTIVE');
  const verb=vp&&token(vp.lexicalVerbCardId);
  if(!gerund&&verb)return note(verb.surface+'은 진행 중인 동작을 나타내요.',vp.verbCardIds);
 }
 if(id==='rune.progressive'&&gerund?.validity==='VALID'&&!verbPhrases.some(v=>v.aspects.includes('PROGRESSIVE')))
  return note('여기서는 동명사로 썼어요.',gerund.cardIds);
 if(id==='rune.short'&&cards?.length>4)
  return note('단어 카드가 4장을 넘었어요.',cards.map(c=>c.instanceId));
 if(id==='rune.longSentence'&&a.credit){
  // Partial-credit attacks emit CARD_BASE only for actual contributors.
  const credited=r.scoreTimeline.filter(e=>e.phase==='CARD_BASE').map(e=>e.sourceId);
  if(credited.length<5)return note('문장에 기여한 카드가 '+credited.length+'장이에요. 5장 이상 필요해요.',credited);
 }
 if(id==='rune.polished'&&cards?.length&&cards.every(c=>c.polishLevel===0))
  return note('연마한 카드를 사용하지 않았어요.');
 if(id==='rune.perfectSentence'&&issues.length)
  return note('문장에서 고칠 부분이 있어요.',issues.flatMap(i=>i.cardIds??[]));
 const excluded=evidence?.cardIds?.filter(key=>a.credit?.excludedCardIds?.includes(key));
 if(excluded?.length)return note('이 카드는 문장 점수에 포함되지 않았어요.',excluded);
 return note('이번 문장에서는 발동 조건을 확인하지 못했어요.');
}
