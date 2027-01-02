// A small receipt for the profile's recent submissions. Never consult today's
// monster, the current turn or a re-parsed version of the student's sentence.
export function bossReview(r){
 const before=r.bossStateBefore,after=r.bossStateAfter,id=before?.id;
 if(!id||id!==after?.id||!(r.preBossScore>0))return null;
 const notes=[];
 let headline='';
 const floor=r.preventedDamage>0&&r.enemyHpAfter===1;
 const reductions=(r.scoreTimeline??[]).filter(e=>e.phase==='BOSS'&&e.after<e.before);
 const shield={SVOO_VEIL:'보호 장막',CLAUSE_LINK_SHIELD:'연결 보호막',EMBER_SCALE_SHIELD:'검댕 비늘'}[id];
 if(shield&&before.active){
  if(!after.active)notes.push(shield+' 해제 · 이번 공격부터 피해가 줄지 않아요.');
  else if(reductions.length){
   const e=reductions[0];
   notes.push(shield+' 때문에 위력이 '+e.before+'에서 '+e.after+'로 줄었어요.');
  }
 }else if(id==='DUAL_RELATIVE_SEAL'){
  const names={SUBJECT:'주격',OBJECT:'목적격'};
  const matched=new Set(r.analysis.relativeClauses?.filter(validRole).map(c=>c.relativeRole));
  const labels=Object.keys(names).filter(k=>matched.has(k)).map(k=>names[k]);
  if(labels.length)headline=labels.join('·')+' 관계대명사 인정';
  if(after.unlocked)notes.push(before.unlocked?'이중 인장을 이미 해제했어요.':'이중 인장을 해제했어요.');
  else if(after.roleEvidence){
   for(const [role,name] of Object.entries(names)){
    if(matched.has(role)&&after.roleEvidence[role])
     notes.push(name+' 인장'+(before.roleEvidence?.[role]?'은 이미 해제했어요.':'을 해제했어요.'));
   }
   notes.push(Object.keys(names).filter(k=>!after.roleEvidence[k]).map(k=>names[k]).join('·')+' 관계대명사가 필요해요.');
  }else notes.push('한 문장에 주격과 목적격 관계대명사가 모두 필요해요.');
 }else if(id==='TIME_GOLEM'&&reductions.length){
  notes.push(reductions[0].labelKo);
 }else if(id==='FROST_CRYSTAL_LOCK'&&before.crystalsRemaining){
  const n=before.crystalsRemaining-after.crystalsRemaining;
  notes.push((n?'빙결핵 '+n+'개 파괴 · ':'')+'남은 빙결핵 '+after.crystalsRemaining+'개');
 }else if(id==='LIBRARY_REGENERATION'&&r.turnEndReceipt&&!r.killed){
  const turn=r.turnEndReceipt;
  if(turn.suppressed)notes.push('이번 턴의 회복을 막았어요.');
  else if(turn.actualHeal>0)notes.push('공격 후 적이 체력을 '+turn.actualHeal+' 회복했어요.');
 }else if(id.startsWith('FATE_')){
  if(r.foresightResult?.blocked||r.clauseThreadResult?.blocked)
   notes.push('같은 문형을 예견해 공격을 막았어요. 주절 형식을 바꾸거나 가정법을 쓰세요.');
  const names={ACTIVE:'현재분사',PASSIVE:'과거분사',PARTICIPIAL:'분사구문',COUNTERFACTUAL:'가정법'};
  const left=Object.entries(after.threads??{}).filter(([,done])=>!done).map(([k])=>names[k]);
  if(left.length)notes.push('남은 실 · '+left.join(' · '));
 }else if(id==='FINALE_SURFACE'&&before.layersRemaining){
  notes.push((after.layersRemaining<before.layersRemaining?'방어막 한 겹 해제 · ':'')+'남은 방어막 '+after.layersRemaining+'겹');
 }
 if(floor)notes.push('조건이 남아 체력 1을 보호했어요. 막힌 피해 '+r.preventedDamage);
 if(!notes.length&&r.zeroReason==='BOSS_BLOCKED')notes.push('보스가 피해를 막았어요.');
 return notes.length||headline?{headline,notes}:null;
}

const validRole=c=>c.kind==='RELATIVE_PRONOUN'&&['SUBJECT','OBJECT'].includes(c.relativeRole)&&
 c.validity==='VALID'&&c.bonusEligible===true&&!c.ownIssueIds?.length;

export function relativeExplanations(record){
 const words=new Map(record.sentenceSnapshot?.orderedTokens?.map(t=>[t.cardInstanceId,t.surface]));
 return (record.relativeClauses??[]).filter(validRole).flatMap(c=>{
  const verb=words.get(c.predicateHeadCardId);
  const marker=c.markerOmitted?'생략된 관계대명사':words.get(c.markerCardId);
  if(!verb||!marker)return [];
  const subject=c.relativeRole==='SUBJECT';
  const role=subject?'주어':c.objectRole==='PREPOSITION_OBJECT'?'전치사의 목적어':'목적어';
  const particle=c.markerOmitted?'는':/^(that|whom)$/i.test(marker)?'은':'는';
  const relation=c.objectRole==='PREPOSITION_OBJECT'?role:verb+'의 '+role;
  return [marker+particle+' '+relation+'입니다. 따라서 '+(subject?'주격':'목적격')+' 관계대명사입니다.'];
 });
}
