import {hasGrammar0915} from '../../data/betaPolicy.js';

// Bind feedback to the chosen constituent, not to every card with the same
// surface. The original cause ID still identifies the grammatical relation.
export function correction(tokens,registry,issue,indices,context={}){
 const i=indices.at(-1),t=tokens[i];
 if(!t)return issue;
 const head=tokens[indices[0]],previous=tokens[i-1];
 const forms=t.lex.formIds.map(id=>registry.formById[id]).filter(f=>f?.runtimeReady);
 const formFor=test=>forms.find(f=>test(f.grammaticalFeatures))?.surface;
 const span=(from,to)=>tokens.slice(from,to).map(w=>w.surface).join(' ');
 const point=(form,reason)=>form?{...issue,cardIds:[t.cardInstanceId],position:i,
  ...(registry.gradingPolicy&&issue.code==='SUBJECT_VERB_AGREEMENT'?{expected:form,subjectId:head.cardInstanceId}:{}),
  messageKo:`${i+1}번째 ${t.surface} → ${form} · ${reason}`}:issue;
 const base=reason=>{
  const result=point(t.lex.lemma,reason);
  if(!registry.syntax0920||!t.fixedTense||t.lex.lemma!==t.surface)return result;
  const plain=forms.find(f=>f.surface===t.surface&&['BASE','PRESENT'].includes(f.grammaticalFeatures.tense));
  if(!plain||plain.id===t.selectionId)return result;
  return {...result,expected:plain.surface,expectedFormId:plain.id,requiredTense:plain.grammaticalFeatures.tense,
   messageKo:`${i+1}번째 ${t.surface} · 철자는 같아요. ${reason} 형태에서 ‘원형’을 골라 보세요.`};
 };
 switch(issue.code){
 case 'EMBEDDED_QUESTION_ORDER':
  return {...issue,position:i,subjectEnd:context.end,
   messageKo:`간접의문문에서는 ${span(context.start,context.end)}를 ${head.surface} 앞에 놓아요.`};
 case 'SUBJECT_VERB_AGREEMENT':{
  const {person,number}=context.features??{};
  const third=person===3&&number==='SINGULAR';
  const subject=context.end>context.start?span(context.start,context.end):head?.surface;
  const past=t.forms.some(f=>f.grammaticalFeatures.tense==='PAST');
  const target=t.lex.lemma==='be'?
   (past?(number==='SINGULAR'&&person!==2?'was':'were'):third?'is':number==='SINGULAR'&&person===1?'am':'are')
   :formFor(f=>f.tense==='PRESENT'&&(third?f.person===3:f.number==='NON_3_SINGULAR'));
  if(hasGrammar0915(registry.gradingPolicy)&&target&&third&&
     context.children?.some(n=>n.nonfinite?.interpretation==='GERUND'&&n.nonfinite.function==='SUBJECT')){
   const activity=context.start===0?subject[0].toUpperCase()+subject.slice(1):subject;
   return {...point(target),messageKo:`${activity} 전체가 한 가지 활동이므로 ${i+1}번째 ${t.surface}를 ${target}로 바꿔요.`};
  }
  return point(target,`이 절의 주어 ${subject}에 맞는 ${past?'과거':'현재'}형을 써요.`);
 }
 case 'GERUND_REQUIRED':{
  const ing=forms.find(f=>f.grammaticalFeatures.tense==='PRESENT_PARTICIPLE')?.surface;
  if(!registry.betaPolicy||!ing||head?.surface!=='to')return issue;
  return {...issue,position:indices[0],messageKo:`${span(indices[0],i+1)} → ${ing} · 전치사 뒤에는 동명사를 써요.`};
 }
 case 'PRONOUN_CASE':{
  if(context.role==='POSSESSIVE_DETERMINER'){
   const owner=forms.find(f=>f.allowedRoleCandidates.includes(context.role));
   return {...issue,position:i,expectedFormId:owner.id,expected:owner.surface,
    messageKo:`${i+1}번째 ${t.surface} · 철자는 같아요. 명사 앞에서 소유를 나타낼 때는 소유격을 선택하세요.`};
  }
  const subject=context.role==='SUBJECT';
  const target=forms.find(f=>f.allowedRoleCandidates.includes(subject?'NP_SUBJECT':'NP_OBJECT'))?.surface;
  if(context.role==='GERUND_ACTOR'){
   const owner=forms.find(f=>f.allowedRoleCandidates.includes('POSSESSIVE_DETERMINER'))?.surface;
   return point(target,'활동의 주체를 목적격'+(owner?'이나 소유격 '+owner:'')+'로 써요.');
  }
  return point(target,subject?'주어 자리에는 주격을 써요.':`${previous?.surface??'동사'} 뒤에는 목적격을 써요.`);
 }
 case 'INFINITIVE_BASE_REQUIRED':
  return base(context.role==='BARE'?'이 자리에는 동사원형을 써요.':'to부정사에는 동사원형을 써요.');
 case 'AUXILIARY_FORM_REQUIRED':{
  const tense=context.required;
  const aux=indices.length>1?head:previous;
  const label={PRESENT_PARTICIPLE:'현재분사',PAST_PARTICIPLE:'과거분사'}[tense];
  if(label){
     const expected=formFor(f=>f.tense===tense);
     const result=point(expected,`${aux.surface} 뒤에는 ${label}를 써요.`);
     if(registry.gradingPolicy&&expected===t.surface){
      if(registry.syntax0920)result.expectedFormId=forms.find(f=>f.grammaticalFeatures.tense===tense).id;
      if(registry.syntax0918&&t.fixedTense&&tense==='PAST_PARTICIPLE'&&indices.length>1){
       const selected=registry.formById[t.selectionId]?.grammaticalFeatures.tense;
       const choice={PAST:'과거형',PRESENT:'현재형',BASE:'원형'}[selected];
       if(choice)return {...result,expected,requiredTense:tense,
        messageKo:`${i+1}번째 ${t.surface} · 선택한 ${choice}과 과거분사의 철자는 같아요. ${aux.surface} 뒤에서는 ‘과거분사’를 골라 보세요.`};
      }
      return {...result,expected,requiredTense:tense,
       messageKo:`${i+1}번째 ${t.surface} · 철자는 같아요. 형태에서 ${label}${tense==='PAST_PARTICIPLE'?'(p.p.)':''}를 선택하세요.`};
     }
     return result;
    }
  if(context.ellipsis)return point('삭제',`비교하는 동작이 같으면 ${aux.surface}까지만 써도 돼요. 반복하려면 동사원형 ${t.lex.lemma} 형태를 써요.`);
  const governor=context.role==='HAVE_TO'?aux.surface+' to':aux.surface;
  return base(`${governor} 뒤에는 동사원형을 써요.`);
 }
 case 'DUPLICATE_OBJECT':{
  const antecedent=context.objectGap?span(context.objectGap.start,context.objectGap.end):head?.surface;
  return point('삭제',`앞에 나온 ${antecedent} 부분이 ${tokens[indices[1]].surface}의 목적어예요. 뒤의 ${t.surface} 카드를 빼세요.`);
 }
 default:return issue;
 }
}

// A missing word has no card of its own. Point to the actual unfinished
// constituent, without inventing a noun, verb, or punctuation in its place.
// Describe the winning tree only. The lower verb may have its own
// object and a whole clause may surround this predicate.
export function activityFeedback(analysis,tokens){
 const node=id=>analysis.nodes.find(n=>n.id===id);
 const text=n=>tokens.filter(t=>n.cardIds.includes(t.cardInstanceId)).map(t=>t.surface).join(' ');
 for(const clause of analysis.clauses){
  if(clause.frameId!=='frame.svoc')continue;
  const object=node(clause.objectNodeId),predicate=node(clause.objectComplementNodeId);
  if(!object||!predicate||!analysis.nonfinitePhrases.some(p=>p.interpretation==='GERUND'&&(
   p.nodeId===object.id||p.function==='OBJECT'&&p.parentNodeId===object.id&&object.children.includes(p.controllerNodeId)
  )))continue;
  return text(object)+' 전체가 목적어인 활동이에요. '+text(predicate)+' 부분은 그 활동을 설명해요.';
 }
}

// Only a credited, selected participle can describe its controller.
// Group peers by physical target. A passive auxiliary's dependent p.p.
// and perfect, progressive or gerund forms cannot supply their own line.
export function participleFeedback(analysis,tokens){
 const labels={
  ADVERBIAL_ADJUNCT:'분사구문의 생략된 주어',
  OBJECT_COMPLEMENT:'분사가 설명하는 목적어',
  NOUN_MODIFIER:'분사가 꾸미는 명사',
  SUBJECT_COMPLEMENT:'분사가 설명하는 주어',
  ACTIVITY:'활동의 주어',
  MANNER:'동작의 주어'
 };
 const surface=id=>tokens.find(t=>t.cardInstanceId===id)?.surface;
 const groups=new Map();
 for(const use of analysis.formUses??[]){
  const {formCardId:head,function:fn,targetHeadCardId:target}=use;
  if(!labels[fn]||use.validity!=='VALID'||!surface(target))continue;
  if(!analysis.grammarHits.some(h=>h.validity==='VALID'&&h.headCardId===head&&
   (h.tag.startsWith('CLAUSE.PARTICIPIAL.')||h.tag.startsWith('PARTICIPLE.'))))continue;
  const key=fn+':'+target;
  if(!groups.has(key))groups.set(key,{fn,target,heads:[]});
  groups.get(key).heads.push(surface(head));
 }
 const phrases=[...groups.values()].map(({fn,target,heads})=>
  heads.join(' · ')+' — '+labels[fn]+'는 '+surface(target)+'입니다.');
 return phrases.join(' ')||null;
}

export function incompleteFeedback(analysis,tokens,punctuation){
 const issue=analysis.issues[0];
 if(!issue)return;
 if(issue.code==='INCOMPLETE_INFINITIVE'){
  const span=tokens.filter(t=>issue.cardIds.includes(t.cardInstanceId)).map(t=>t.surface).join(' ');
  issue.messageKo=`${span} 뒤에 할 일을 나타내는 동사원형이 필요해요.`;
  return;
 }
 if(!['CORE_WORD_ORDER','MISSING_REQUIRED_COMPLEMENT','MISSING_FINITE_VERB'].includes(issue.code))return;
 const point=(t,messageKo)=>Object.assign(issue,{cardIds:[t.cardInstanceId],position:t.position,messageKo});
 const det=tokens.find(t=>t.forms.every(f=>f.allowedRoleCandidates.length===1&&f.allowedRoleCandidates[0]==='DETERMINER')&&
   (t===tokens.at(-1)||tokens[t.position+1].forms.some(f=>f.allowedRoleCandidates.includes('CONJUNCTION'))));
 if(det)return point(det,`${det.surface} 뒤에 명사를 넣어 명사구를 완성해 보세요.`);
 const head=tokens[punctuation[0]?.gapIndex];
 if(head&&head===tokens.at(-1)&&head.lex.pos==='VERB'&&['when','if'].includes(tokens[0].lex.lemma)){
  const frames=head.senses.flatMap(s=>s.frameBindings.filter(b=>b.runtimeReady));
  if(frames.length&&frames.every(b=>b.frameId.startsWith('frame.svo')))
   point(head,`${head.surface} 뒤에 목적어를 넣어 동작의 대상을 알려 주세요.`);
 }
}

// Flatten only the selected content coordination, never an AND in an NP
// or a nested question. Ordinals refer to peers, not the matrix clause.
export function parallelFeedback(analysis,tokens,clauses){
 const nodes=new Map(analysis.nodes.map(n=>[n.id,n]));
 const group=n=>n?.type==='COORDINATED_CONTENT';
 const members=n=>group(n)?n.children.flatMap(id=>members(nodes.get(id))):n.type==='CONNECTOR'?[]:[n];
 const ordinal=i=>['첫','두','세','네','다섯','여섯','일곱','여덟'][i]??String(i+1);
 const surface=ids=>tokens.filter(t=>ids.includes(t.cardInstanceId)).map(t=>t.surface).join(' ');
 for(const node of analysis.nodes){
  if(!group(node)||group(nodes.get(node.scopeNodeId)))continue;
  const peers=members(node);
  if(!analysis.issues.some(i=>i.cardIds.some(id=>node.cardIds.includes(id))))continue;
  const accepted=[];
  for(const [index,peer] of peers.entries()){
   const label=ordinal(index)+' 번째';
   const clause=clauses.find(c=>c.id===(peer.clauseId??nodes.get(peer.children[0])?.clauseId));
   if(clause)clause.parallelIndex=index+1;
   const local=analysis.issues.filter(i=>i.cardIds.some(id=>peer.cardIds.includes(id)));
   if(!local.length)accepted.push(label);
   for(const issue of local){
    if(issue.code==='SUBJECT_VERB_AGREEMENT'&&issue.expected){
     const owner=analysis.clauses.find(c=>c.id===issue.clauseId);
     const subject=surface(nodes.get(owner?.subjectNodeId)?.cardIds??[issue.subjectId]);
     if(subject){
      issue.messageKo=`${label} 부분의 주어 ${subject}에 맞춰 바꿔요. ${surface(issue.cardIds)} → ${issue.expected}`;
      continue;
     }
    }
    issue.messageKo=`${label} 부분 · ${issue.messageKo}`;
   }
  }
  return accepted.length?`${accepted.join(', ')} 부분을 잘 만들었어요.`:'연결한 각 부분을 확인해 보세요.';
 }
}
