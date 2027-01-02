import {hasFairness,hasGrammar095,hasGrammar097,hasGrammar098,hasGrammar0910,hasGrammar0911,hasPropositions,GRADING_092} from '../../data/betaPolicy.js';
import {correction} from './correction.js';
import {EXTRAPOSITION_PREDICATES} from '../../data/language/libraryLanguage.js';
import {skyEvidence} from './skyEvidence.js';
import {unrealResult} from './corridorEvidence.js';
import {verbPhrases} from './verbPhrase.js';
import {isIngForm} from '../../data/language/desertLanguage.js';
/* Bounded phrase/valency parser. It composes registered NP/AP/PP constituents;
   no answer strings, permutation search, inserted words, or semantic plausibility scoring. */
const LABELS={
 CLAUSE_CONNECTOR_REQUIRED:'완전한 절을 두 개 이을 때는 접속사가 필요합니다.',
 MODAL_BASE_REQUIRED:'조동사 뒤에는 to 없이 동사원형을 쓰세요.',
 OBJECT_TO_REQUIRED:'목적어 다음에 to와 동사원형을 쓰세요.',
 GERUND_REQUIRED:'이 동사 뒤에는 to부정사 대신 동명사를 쓰세요.',
 MISSING_MAIN_PREDICATE:'관계절은 앞의 명사를 설명합니다. 주절의 동사를 이어 문장을 완성하세요.',
 DUPLICATE_OBJECT:'앞에서 연결한 목적어와 동사 뒤의 목적어가 같은 자리에 겹칩니다.',
 EMBEDDED_QUESTION_ORDER:'간접의문문에서는 의문사 뒤에 주어와 동사를 평서문 순서로 놓으세요.',
 INCOMPLETE_INFINITIVE:'to 뒤에 동사원형이 필요합니다.',
 CAUSATIVE_BASE_REQUIRED:'사역동사 make 뒤에는 목적어와 동사원형을 사용하세요. to를 빼세요.',RECIPIENT_THEME_REQUIRED:'give 뒤에 받는 사람만 있습니다. 무엇을 주는지 덧붙이세요.',COMMA_POSITION:'쉼표가 문장 성분을 끊고 있습니다.',COMMA_MISSING:'분사구문 뒤에 쉼표를 넣어 주세요.',COMMA_SPLICE:'두 독립절 사이에는 접속사가 필요합니다.',PARTICIPIAL_STRUCTURE:'분사구문과 완전한 주절의 연결을 확인하세요.',RELATIVE_MARKER_ANTECEDENT:'선행사에 맞는 관계사를 확인하세요.',COMPARISON_FORM_MISMATCH:'이 단어의 비교 형태를 확인하세요.',DOUBLE_COMPARISON_MARKING:'비교 표지를 두 번 붙이지 않습니다.',AS_REQUIRES_POSITIVE_DEGREE:'as와 as 사이에는 원급을 씁니다.',SUPERLATIVE_FORM_OR_DETERMINER:'최상급 형태와 the 또는 소유 한정사를 확인하세요.',COMPARISON_STANDARD_REQUIRED:'비교 기준을 완성하세요.',ASPECT_USAGE:'know의 기본 뜻은 보통 진행형으로 쓰지 않습니다.',AUXILIARY_FORM_REQUIRED:'조동사 뒤의 동사 형태를 확인하세요.',INFINITIVE_BASE_REQUIRED:'부정사에는 동사 원형을 사용하세요.',BE_FORM_REQUIRED:'be동사 형태를 선택하세요: am / is / are.',SUBJECT_VERB_AGREEMENT:'주어-동사 일치를 확인하세요.',DETERMINER_REQUIRED:'단수 명사 앞에 한정사가 필요합니다.',DETERMINER_NUMBER_AGREEMENT:'한정사와 명사의 수가 맞지 않습니다.',ARTICLE_FORM:'a/an 형태를 확인하세요.',ARTICLE_COUNTABILITY_MISMATCH:'셀 수 없는 명사에는 a/an을 쓰지 않습니다.',PRONOUN_CASE:'대명사의 격을 확인하세요.',INVALID_ADVERB_TARGET:'이 very는 동사를 직접 수식할 수 없습니다.',MISSING_FINITE_VERB:'동사가 필요합니다.',CORE_WORD_ORDER:'문장 순서를 확인하세요.',MISSING_REQUIRED_COMPLEMENT:'동사에 필요한 목적어나 보어가 없습니다.',MISSING_SUBJECT:'주어가 필요합니다.'};
const LIMITS={work:12000,depth:4,candidates:128};

export function parseSupportedClause(tokens,registry,{historicalReceipt=false,punctuation=[],harborTarget=false}={}) {
 const polished=registry.languagePolish024===true&&!historicalReceipt;
 const classroom=polished&&registry.languageClassroom243===true;
 const linked=classroom&&registry.languageLink244===true;
 const r2=linked&&hasFairness(registry.gradingPolicy);
 const syntax095=linked&&hasGrammar095(registry.gradingPolicy);
 const syntax097=linked&&hasGrammar097(registry.gradingPolicy);
 const syntax098=linked&&hasGrammar098(registry.gradingPolicy);
 const syntax0911=linked&&hasGrammar0911(registry.gradingPolicy);
 const syntax0915=syntax0911&&registry.syntax0915===true;
 const revisedRoles=syntax0915&&!!registry.runePolicy;
 const syntax0917=linked&&registry.syntax0917===true;
 const syntax0918=linked&&registry.syntax0918===true;
 const syntax0910=linked&&hasGrammar0910(registry.gradingPolicy);
 const fairGrading=linked&&hasPropositions(registry.gradingPolicy);
 const finalGrading=fairGrading||linked&&registry.gradingPolicy===GRADING_092;
 const beta=linked&&(finalGrading||Boolean(registry.betaPolicy));
 const grading=finalGrading||beta&&registry.gradingPolicy==='grading.091.v1';
 const extracted=gap=>gap?.interrogative||finalGrading&&gap?.relativeGap;
 // A zero-length object is absent from physical chunks. Resolve the
 // dependency on exactly one lower, transitive predicate instead.
 function ownsSingleGap(n,head){
  let owners=0;
  function visit(node){
   const c=node.clauseData?.complement;
   if(c?.antecedentHead===head&&(
    c.kind==='GAP'&&c.gapRole==='OBJECT'||
    c.kind==='OBJECTS'&&c.gapRole==='DIRECT_OBJECT'&&c.indirectObject&&eachHead(c.indirectObject,personHead)
   ))owners++;
   for(const child of node.children)visit(child);
  }
  visit(n);
  return owners===1;
 }
 function dependency(node,head){
  if(node.antecedentHead===head&&node.gapRole)return node.gapRole;
  for(const child of node.children??[]){const gap=dependency(child,head);if(gap)return gap;}
 }
 const clause014=registry.participialAdjunctPolicy&&!historicalReceipt;
 const comma=punctuation[0]?.gapIndex??null;
 const corridor=registry.version==='0.10.0',library=corridor||registry.version==='0.9.0',waterways=library||registry.version==='0.8.0',ember=waterways||registry.version==='0.7.0';
 const polish061=ember||registry.version==='0.6.1';
 const snow=ember||registry.validationScope==='snow.0.6';
 const desert=snow||registry.validationScope==='desert.0.5';
 const sky=desert||registry.validationScope==='sky.0.4';
 const limits=sky?{work:90000,depth:6,candidates:128}:LIMITS;
 const time=sky||registry.validationScope==='time.0.3';
 const learning=time||registry.validationScope==='learning.0.2.2';
 let work=0;
 const tick=()=>{if(++work>limits.work){const e=new Error('WORK_BUDGET');e.code='ENGINE_LIMIT';throw e;}};
 const tok=(i)=>tokens[i];
 const hasRole=(i,role)=>tok(i)?.forms?.some(f=>f.allowedRoleCandidates.includes(role));
 const word=(i)=>tok(i)?.surface.toLowerCase();
 // Scalar validity belongs to the modified noun or to the subject of
 // its local predicate. A claim elsewhere in the sentence isn't evidence.
 function assessesClaim(head){
  const scalar=t=>['idea','answer','plan','method','solution','reason','argument','point','opinion','claim','result','question','thought','decision','explanation','rule','theory','view','example','choice','way'].includes(t?.lex.lemma);
  if(hasRole(head+1,'NOUN_HEAD'))return scalar(tok(head+1));
  for(let i=head-1;i>=0;i--){
   const t=tok(i);
   if(hasRole(i,'NOUN_HEAD')&&t.lex.lemma!=='be')return scalar(t);
   if(['PRONOUN','CONJUNCTION','PREPOSITION'].includes(t.lex.pos))break;
  }
  return false;
 }
 const acceptsBase=i=>word(i)===tok(i).lex.lemma.toLowerCase()&&(!r2||!tok(i).fixedTense||
  tok(i).forms.some(f=>['BASE','PRESENT'].includes(f.grammaticalFeatures.tense)));
 const ingAt=i=>tok(i)?.lex.pos==='VERB'&&tok(i).forms.some(isIngForm);
 const ppAt=i=>ember&&tok(i)?.lex.pos==='VERB'&&tok(i).forms.some(f=>f.grammaticalFeatures.tense==='PAST_PARTICIPLE');
 const cardIds=(start,end)=>tokens.slice(start,end).map(t=>t.cardInstanceId);
 const usageFor=(i,pos)=>tok(i)?.forms.map(f=>registry.lexemeById[f.lexemeId]).find(l=>l.pos===pos);
 const role=(i,type,usage=usageFor(i,({ADJECTIVE:'ADJECTIVE',ADVERB:'ADVERB',...(beta?{PREPOSITION:'PREPOSITION',CLAUSE_MARKER:'PREPOSITION'}:{})})[type])??tok(i).lex)=>{
  const selected=registry.cardById[tok(i).cardDefId]?.secondaryLexemeIds?.length;
  const markerLabel=beta&&type==='CLAUSE_MARKER'?'회화체 절 표지':polished?({QUESTION_MARKER:'의문사',NOMINAL_MARKER:'명사절 표지'})[type]:null;
  const label=markerLabel??({SUBJECT:'주어 S',FINITE_VERB:'동사 V',OBJECT:'목적어 O',INDIRECT_OBJECT:'간접목적어 IO',DIRECT_OBJECT:'직접목적어 DO',COMPLEMENT:'보어 C',NONFINITE_VERB:'동사 원형',INFINITIVE_CONNECTOR:'부정사 to',RELATIVE_CONNECTOR:'관계사',DETERMINER:'한정사',ADJECTIVE:'형용사',ADVERB:'부사',PREPOSITION:'전치사',PP_OBJECT:'전치사 목적어',NOUN_HEAD:'명사'}[type]??type);
  return {cardInstanceId:tok(i).cardInstanceId,role:type,labelKo:label+(selected&&!historicalReceipt?(({NOUN:' · 명사',VERB:' · 동사',ADJECTIVE:' · 형용사',ADVERB:' · 부사'})[usage.pos]??''):''),...(selected&&!historicalReceipt?{selectedLexemeId:usage.id,selectedPos:usage.pos}:{})};
 };
 const hit=(tag,start,end,head=start)=>({tag,cardIds:cardIds(start,end),headCardId:tok(head).cardInstanceId,evidenceKey:`${tag}:${cardIds(start,end).join('|')}`});
 const issue=(code,indices,context)=>linked?correction(tokens,registry,rawIssue(code,indices),indices,context):rawIssue(code,indices);
 const rawIssue=(code,indices)=>({code,cardIds:indices.map(i=>tok(i).cardInstanceId),causeId:`${code}:${indices.map(i=>tok(i).cardInstanceId).join('|')}`,messageKo:LABELS[code]});
 const phrase=(kind,start,end,head,more={})=>({kind,start,end,head,features:{},issues:[],hits:[],roles:[],children:[],...more});
 const isDegree=(i)=>tok(i)?.lex.pos==='ADVERB'&&tok(i)?.sense.adverbPolicy?.degree;
 const advAllowed=(i,position)=>{const l=usageFor(i,'ADVERB');return l?registry.senseById[l.senseIds[0]].adverbPolicy?.positions?.includes(position):['0.12.1','0.14.0','0.19.0'].includes(registry.languagePolicyVersion)&&tok(i)?.sense.adverbPolicy?.additive&&position==='END';};
 const ppStart=(i)=>hasRole(i,'PREPOSITION');
 // One licensed gap consumes exactly one preposition. The antecedent remains
 // in its original clause; the PP is evidence, not a second physical token.
 function openPP(i,antecedent){
  return phrase('PP',i,i+1,i,{preposition:word(i),gapRole:'PREPOSITION_OBJECT',
   antecedentHead:antecedent.head,roles:[role(i,'PREPOSITION')],hits:[hit('PHRASE.PP',i,i+1)]});
 }
 const adjunctLicensed=(r,prep)=>!r.absolute&&['frame.sv','frame.svo'].includes(r.internalFrame)&&
   registry.strandedAdjuncts[word(prep)]?.includes(tok(r.verbIndex).lex.lemma);
 const merge=(a,b,extra={})=>({...a,...extra,issues:[...a.issues,...b.issues],hits:[...a.hits,...b.hits],roles:[...a.roles,...b.roles],children:[...a.children,b],...(desert?{interpretationPriority:(a.interpretationPriority??0)+(b.interpretationPriority??0)}:{})});


 const coord=i=>sky&&['and','but','or'].includes(word(i));
 const subordinate=i=>sky&&['because','when','if'].includes(word(i));
 const linkRole=(i,level)=>({...role(i,level==='CLAUSE'?'CLAUSE_CONNECTOR':'PHRASE_CONNECTOR'),labelKo:level==='CLAUSE'?'절 연결어':'단어·구 연결어'});
 const linkHit=(tag,start,end,connectorIndex,linkRoleName)=>({...hit(tag,start,end),connectorCardIds:connectorIndex===null?[]:[tok(connectorIndex).cardInstanceId],connectorRole:tag==='LINK.CLAUSE'?'CLAUSE':'PHRASE',linkRole:linkRoleName});
 function coordinatePhrase(left,right,connectorIndex){
  const features=left.kind==='NP'?(word(connectorIndex)==='or'?right.features:{person:Math.min(left.features.person??3,right.features.person??3),number:'PLURAL'}):left.features;
  return phrase(left.kind,left.start,right.end,left.head,{...left,end:right.end,features,issues:issueUnique([...left.issues,...right.issues]),hits:[...left.hits,...right.hits,linkHit('LINK.PHRASE',left.start,right.end,connectorIndex,'PHRASE_COORDINATION')],roles:[...left.roles,linkRole(connectorIndex,'PHRASE'),...right.roles],children:[left,right],connectorIndex,linkRole:'PHRASE_COORDINATION',...(desert?{interpretationPriority:(left.interpretationPriority??0)+(right.interpretationPriority??0)}:{})});
 }
 function expandCoordination(bases,read,{allowBut=true}={}){
  if(!sky)return bases;const out=[...bases];
  for(let i=0;i<out.length;i++){const left=out[i],k=left.end;if(!coord(k)||!allowBut&&word(k)==='but')continue;
   for(const right of read(k+1))if(right.kind===left.kind&&!(left.kind==='NP'&&[...left.issues,...right.issues].some(i=>i.code==='PRONOUN_CASE'))){tick();out.push(coordinatePhrase(left,right,k));if(out.length>limits.candidates){const e=new Error('PHRASE_COORDINATION_LIMIT');e.code='ENGINE_LIMIT';throw e;}}
  }return out;
 }
 function parseAP(start,options={}){const out=expandCoordination(parseAPAtom(start,options),i=>parseAPAtom(i,options));return sky&&options.attributive?out.sort((a,b)=>b.end-a.end):out;}
 const npMemo=new Map();
 function parseNP(start,npRole,options={}){
  if(!sky)return parseNPAtom(start,npRole,options);const key=JSON.stringify([start,npRole,options]);if(npMemo.has(key))return npMemo.get(key);npMemo.set(key,[]);
  const out=expandCoordination(parseNPAtom(start,npRole,options),i=>parseNPAtom(i,npRole,options),{allowBut:false});npMemo.set(key,out);return out;
 }
 function parsePP(start,options={}){return expandCoordination(parsePPAtom(start,options),i=>parsePPAtom(i,options));}
 function parseAdvP(start,position,modal,end=tokens.length){
  const base=parseAdvPAtom(start,position,modal);
  if(!base||!sky)return base;
  // A predicate boundary can fall between a trailing adverb and the
  // next verb's leading adverb. Do not merge across that boundary.
  const out=expandCoordination([base],i=>{
   if(revisedRoles&&i>=end)return [];
   const p=parseAdvPAtom(i,position);return p?[p]:[];
  });
  return out.sort((a,b)=>b.end-a.end)[0];
 }
 function asClause(result,start,end,clauseRole='MAIN'){
  return phrase('CLAUSE',start,end,result.verbIndex,{issues:result.issues,hits:result.chunks.flatMap(c=>c.hits),roles:result.chunks.flatMap(c=>c.roles),children:result.chunks,clauseData:result,clauseRole,...(desert?{interpretationPriority:result.interpretationPriority??0}:{})});
 }

 // Ellipsis after a comparative keeps an overt subject and agreeing BE/DO.
 // A pro-verb is not a second independent predicate or a free tense bonus.
 function comparativeEllipses(start,depth,aux){
  const out=[];
  if(!polished||depth>=limits.depth)return out;
  for(const subject of parseNP(start,'SUBJECT',{depth:depth+1,allowRelative:false})){
   const i=subject.end;
   if(tok(i)?.lex.lemma!==aux||!finiteCandidate(i))continue;
   out.push(phrase('COMPARISON_STANDARD',start,i+1,i,{
    issues:[...subject.issues,...agreement(subject,i)],roles:[...subject.roles,role(i,'FINITE_VERB')],
    hits:subject.hits,children:[subject]}));
  }
  return out;
 }
 // Comparison phrases reuse NP, finite clause and nonfinite constituents. Only the snow view enters this path.
 function comparisonPhrase(start,{kind='AP',modal=null,attributive=false,depth=0,position='END',determiner=null,subject=null}={}){
  if(!snow||depth>=limits.depth)return null;
  let p=start;const markerIndices=[];let prefix=null,multiplier=false;
  // A predicative superlative can stand alone after a linking verb.
  // Attributive APs still take their determiner from the enclosing NP.
  const definitePredicate=grading&&kind==='AP'&&!attributive&&subject&&word(p)==='the';
  if((kind==='AdvP'||definitePredicate)&&word(p)==='the'){markerIndices.push(p++);if(word(p)!=='most'&&registry.formById[tok(p)?.selectionId]?.grammaticalFeatures.degree!=='SUPERLATIVE')return null;}
  if(word(p)==='twice'&&word(p+1)==='as'){multiplier=true;markerIndices.push(p++);}
  if(['more','most','as','too'].includes(word(p))){prefix=word(p);markerIndices.push(p++);}
  const head=p,expectedRole=kind==='AP'?'ADJECTIVE':'ADVERB';
  if(!hasRole(head,expectedRole)||kind==='AdvP'&&!advAllowed(head,position))return prefix?[]:null;
  const form=tok(head).forms.find(f=>f.allowedRoleCandidates.includes(expectedRole)),degree=form.grammaticalFeatures.degree??'POSITIVE',policy=(usageFor(head,kind==='AP'?'ADJECTIVE':'ADVERB')??tok(head).lex).comparisonPolicy;
  const enough=word(head+1)==='enough';
  if(!prefix&&!enough&&!['COMPARATIVE','SUPERLATIVE'].includes(degree))return null;
  let tag=prefix==='as'?'COMPARISON.EQUALITY':prefix==='too'?'DEGREE.TOO':enough?'DEGREE.ENOUGH':prefix==='most'||degree==='SUPERLATIVE'?'COMPARISON.SUPERLATIVE':'COMPARISON.COMPARATIVE';
  let end=head+1;const issues=[];
  if(policy?.gradable===false||policy?.assessment&&(!tag.startsWith('COMPARISON.')||!assessesClaim(head)))issues.push(issue('COMPARISON_FORM_MISMATCH',[head]));
  if(enough){markerIndices.push(end++);}
  if(['more','most'].includes(prefix)){
   if(degree!=='POSITIVE')issues.push(issue('DOUBLE_COMPARISON_MARKING',[start,head]));
   else if(!(prefix==='more'?policy?.allowMore:policy?.allowMost))issues.push(issue(prefix==='most'?'SUPERLATIVE_FORM_OR_DETERMINER':'COMPARISON_FORM_MISMATCH',[start,head]));
  }
  if(prefix==='as'&&degree!=='POSITIVE')issues.push(issue('AS_REQUIRES_POSITIVE_DEGREE',[head]));
  if(tag==='COMPARISON.SUPERLATIVE'&&kind==='AP'&&!definitePredicate&&(!attributive||determiner===null||!(word(determiner)==='the'||hasRole(determiner,'POSSESSIVE_DETERMINER'))))issues.push(issue('SUPERLATIVE_FORM_OR_DETERMINER',[head]));
  const roles=[...markerIndices.map(i=>({...role(i,'COMPARISON_MARKER'),labelKo:tag.startsWith('DEGREE.')?'정도 표지':'비교 표지'})),role(head,kind==='AP'?'ADJECTIVE':'ADVERB')];
  const modifierHits=attributive?[hit('MODIFIER.ADJECTIVE',head,head+1)]:kind==='AdvP'?[hit('MODIFIER.ADVERB',head,head+1)]:[];
  if(multiplier)modifierHits.push(hit('MODIFIER.ADVERB',start,start+1));
  let bases=[];
  const finish=(standard=null)=>{
   const last=standard?.end??end;
   const own={...hit(tag,start,last,head),markerCardIds:markerIndices.map(i=>tok(i).cardInstanceId),comparisonHeadCardId:tok(head).cardInstanceId,bonusEligible:issues.length===0,comboImplemented:true};
   const base=phrase(kind,start,last,head,{issues:[...issues,...(standard?.issues??[])],hits:[...modifierHits,...(standard?.hits??[]),own,...(multiplier?[{...hit('COMPARISON.MULTIPLIER',start,last,head),markerCardIds:[tok(start).cardInstanceId],bonusEligible:issues.length===0}]:[])],roles:[...roles,...(standard?.roles??[])],children:standard?[standard]:[]});
   bases.push(base);
  };
  // A skill complement belongs to the predicate being compared, not the
  // standard. Keep both ordinary and expanded readings until the comparison marker.
  let skill=null;
  if(classroom&&kind==='AP'&&tag==='COMPARISON.COMPARATIVE'&&word(end)==='at'){
   skill=parsePP(end,{depth:depth+1}).find(pp=>word(pp.end)==='than');
   if(skill){end=skill.end;issues.push(...skill.issues);roles.push(...skill.roles);modifierHits.push(...skill.hits);}
  }
  if(prefix==='as'||word(end)==='than'){
   if(word(end)!==(prefix==='as'?'as':'than'))return [];
   markerIndices.push(end);roles.push({...role(end,'COMPARISON_STANDARD'),labelKo:'비교 기준 연결'});const standardStart=end+1;
   for(const np of parseNP(standardStart,'OBJECT',{depth:depth+1}))finish(np);
   if(classroom&&kind==='AP'&&hasRole(standardStart,'NP_SUBJECT')){
    // A formal bare subject can stand for subject + elided BE.
    for(const subject of parseNP(standardStart,'SUBJECT',{depth:depth+1,allowRelative:false}))finish(subject);
   }
   for(const c of comparativeEllipses(standardStart,depth,kind==='AP'?'be':'do'))finish(c);
   // The comparative borrows an antecedent VP. No synthetic verb or extra clause hit.
   if(linked&&kind==='AdvP'&&['can','could'].includes(modal)){
    for(const c of comparativeEllipses(standardStart,depth,'can'))if(word(c.head)===modal)finish(c);
   }
   for(let stop=standardStart+2;stop<=tokens.length;stop++)for(const c of parseRange(standardStart,stop,{depth:depth+1})){
    let standard=c.tree;
    // A malformed repetition of the same predicate can also be repaired by VP ellipsis.
    if(linked&&kind==='AdvP'&&['can','could'].includes(modal)&&word(stop-2)===modal&&
       standard.issues?.some(e=>e.code==='AUXILIARY_FORM_REQUIRED'&&e.position===stop-1)&&
       tok(start-1)?.lex.lemma===tok(stop-1)?.lex.lemma){
     standard={...standard,issues:standard.issues.map(e=>e.code==='AUXILIARY_FORM_REQUIRED'&&e.position===stop-1?
      issue(e.code,[stop-2,stop-1],{ellipsis:true}):e)};
    }
    finish({...standard,clauseRole:'COMPARISON_STANDARD'});
   }
  }else finish();
  if(skill)for(const b of bases)b.children.unshift(skill);
  if(tag.startsWith('DEGREE.')&&!attributive)for(const base of [...bases])if(word(base.end)==='to'){
   for(const n of nonfiniteOptions(base.end,tokens.length,depth,{kind:'TO',function:'DEGREE_COMPLEMENT'}))bases.push(merge(base,n,{end:n.end}));
   if(polish061&&kind==='AP'&&subject&&policy?.gradable===true)for(const n of nonfiniteOptions(base.end,tokens.length,depth,{kind:'TO',function:'DEGREE_COMPLEMENT',objectGap:subject,adjectiveObjectGap:true,governorHead:head}))bases.push(merge(base,n,{end:n.end}));
  }
  return bases;
 }
 function parseAPAtom(start,{attributive=false,depth=0,determiner=null,subject=null,governor=null}={}) {
  const head=start+(isDegree(start)?1:0),usage=usageFor(head,'ADJECTIVE');
  if(usage?.predicateVerbs&&(attributive||governor&&!usage.predicateVerbs.includes(governor)))return [];
  const compared=comparisonPhrase(start,{attributive,depth,determiner,subject});if(compared!==null)return compared;
  tick();let p=start;const degrees=[];
  while(isDegree(p)||!historicalReceipt&&registry.adjectiveModifierPolicy&&tok(p)?.sense.adverbPolicy?.adjectiveModifier&&hasRole(p+1,'ADJECTIVE')&&(registry.formById[tok(p+1).selectionId].grammaticalFeatures.degree??'POSITIVE')==='POSITIVE'){degrees.push(p++);tick();}
  if(!hasRole(p,'ADJECTIVE')){
   if(desert&&attributive&&(ingAt(p)||ppAt(p)))return nonfiniteOptions(p,p+1,depth,{kind:ppAt(p)?'PP':'ING',function:'NOUN_MODIFIER',interpretation:'PARTICIPLE'}).map(n=>phrase('AP',start,n.end,n.head,{hits:n.hits,issues:n.issues,roles:n.roles,children:[n]}));
   if(ember&&!attributive&&ppAt(p)&&tok(p).lex.participleStateForms?.some(id=>tok(p).forms.some(f=>f.id===id)))return [phrase('AP',start,p+1,p,{roles:[role(p,'COMPLEMENT')],hits:[{...hit('PARTICIPLE.PAST',p,p+1),function:'SUBJECT_COMPLEMENT',interpretation:'STATE',bonusEligible:false,validity:'VALID'}],participleState:true})];
   return [];
  }
  const explicitTarget=degrees.some(i=>tok(i).sense.adverbPolicy?.adjectiveModifier);
  const base=phrase('AP',start,p+1,p,{hits:[...degrees.map(i=>({...hit('MODIFIER.ADVERB',i,i+1),...(explicitTarget?{modifierCardIds:[tok(i).cardInstanceId],targetCardIds:[tok(p).cardInstanceId]}:{})})),...(attributive?[{...hit('MODIFIER.ADJECTIVE',p,p+1),...(explicitTarget?{targetCardIds:[]}:{})}]:[])],roles:[...degrees.map(i=>role(i,'ADVERB')),role(p,'ADJECTIVE')]});
  const out=[base];if(desert&&!attributive&&depth<limits.depth){
   const controlled=linked&&subject&&word(subject.head)!=='it'&&registry.toughAdjectives.includes(usage?.lemma);
   const placeholder=registry.syntax0922&&subject&&word(subject.head)==='it'&&registry.toughAdjectives.includes(usage?.lemma);
   if(!controlled&&(placeholder||tok(p).senses.some(s=>s.infinitiveComplement)))for(const n of nonfiniteOptions(p+1,tokens.length,depth,{kind:'TO',function:'ADJECTIVE_COMPLEMENT'}))out.push(merge(base,n,{end:n.end}));
   if(polish061&&subject&&!placeholder&&tok(p).senses.some(s=>s.subjectObjectInfinitive))for(const n of nonfiniteOptions(p+1,tokens.length,depth,{kind:'TO',function:'ADJECTIVE_COMPLEMENT',objectGap:subject,adjectiveObjectGap:true,governorHead:p}))out.push(merge(base,n,{end:n.end}));
  }return out;
 }
 // Finite clauses after a marker must account for a real subject and predicate.
 function markedClauses(start,end,depth,externalRole){
  if(!polished||depth>=limits.depth-1||!['that','whether'].includes(word(start)))return [];
  const out=[];
  for(let stop=start+3;stop<=end;stop++)for(const child of parseRange(start+1,stop,{depth:depth+1})){
   out.push(phrase('NOMINAL_CLAUSE',start,stop,start,{
    npRole:externalRole,features:{person:3,number:'SINGULAR'},childClauseRole:'NOMINAL',
    issues:child.issues,hits:child.tree.hits,roles:[role(start,'NOMINAL_MARKER'),...child.tree.roles],
    children:[child.tree],nominal:{kind:word(start)==='that'?'NOMINAL_THAT':'NOMINAL_WHETHER',externalRole,markerIndex:start}}));
  }
  return out;
 }
 // In an action pseudo-cleft the object gap belongs to lexical DO.
 // Follow only the complement chain, never an auxiliary or a modifier.
 function actionSubject(subject){
  if(subject?.nominal?.kind!=='NOMINAL_WHAT'||subject.nominal.gapRole!=='OBJECT')return;
  const clause=subject.children[0].clauseData;
  let predicate=clause;
  while(predicate?.complement?.kind==='NONFINITE_PHRASE')predicate=predicate.complement.clauseData;
  const gap=predicate?.complement;
  if(gap?.kind==='GAP'&&gap.gapRole==='OBJECT'&&gap.antecedentHead===subject.head&&
     tok(predicate.verbIndex)?.lex.lemma==='do')return clause.subject;
 }
 function parseNPAtom(start,npRole,{depth=0,prep=null,allowPostPP=true,allowRelative=true}={}) {
  tick();if(depth>limits.depth||!tok(start))return [];
  const out=[];const t=tok(start);
  if(npRole==='SUBJECT')out.push(...markedClauses(start,tokens.length-1,depth,npRole));
  if(library&&word(start)==='what'&&['SUBJECT','OBJECT','COMPLEMENT','DIRECT_OBJECT'].includes(npRole)&&depth<limits.depth-1){
   const antecedent=phrase('NP',start,start+1,start,{interrogative:classroom,features:{person:3,number:'SINGULAR'}});
   for(let end=start+2;end<=tokens.length;end++)for(const gapRole of ['SUBJECT','OBJECT'])for(const child of parseRange(start+1,end,{depth:depth+1,...(gapRole==='SUBJECT'?{subjectGap:antecedent}:{objectGap:antecedent})})){
    // A free-relative reading of WHAT cannot rescue the same inverted
    // pronoun as the complement of BE in an embedded question.
    if(gapRole==='SUBJECT'&&invertedCopula(start+1,child))continue;
    const tree=child.tree??asClause(child,start+1,end,'NOMINAL');
    out.push(phrase('NP',start,end,start,{npRole,features:antecedent.features,issues:child.issues,hits:tree.hits,roles:[role(start,'NOMINAL_MARKER'),...tree.roles],children:[tree],childClauseRole:'NOMINAL',nominal:{kind:'NOMINAL_WHAT',externalRole:npRole,gapRole,markerIndex:start},interpretationPriority:-1}));
   }
  }
  if(desert&&['SUBJECT','COMPLEMENT','PP_OBJECT'].includes(npRole)&&depth<limits.depth){
   const kind=word(start)==='to'&&npRole!=='PP_OBJECT'?'TO':startsGerund(start)?'ING':null;
   if(kind)for(const n of nonfiniteOptions(start,tokens.length,depth,{kind,function:({SUBJECT:'SUBJECT',COMPLEMENT:'SUBJECT_COMPLEMENT',PP_OBJECT:'PREPOSITION_OBJECT'})[npRole]}))out.push(phrase('NP',start,n.end,n.head,{npRole,features:{person:3,number:'SINGULAR'},issues:n.issues,hits:n.hits,roles:n.roles,children:[n],interpretationPriority:n.interpretationPriority??0}));
   if(registry.syntax0916&&npRole==='PP_OBJECT')
    out.push(...activities(start,tokens.length,depth,'PREPOSITION_OBJECT',{actor:true}));
   // A possessive or object pronoun can name the actor inside a
   // subject. The whole event, not its actor or theme, controls agreement.
   if(registry.syntax0916&&npRole==='SUBJECT')
    out.push(...activities(start,tokens.length-1,depth,'SUBJECT',{actor:true,pronounOnly:true}));
  }
  if(grading&&npRole==='SUBJECT'&&registry.timeSubjects.includes(word(start)))
   out.push(phrase('NP',start,start+1,start,{npRole,features:{person:3,number:'SINGULAR'},roles:[role(start,npRole)]}));
  const suitablePronoun=t.forms.filter(f=>f.allowedRoleCandidates.some(r=>['NP_SUBJECT','NP_OBJECT','POSSESSIVE_NP','DEMONSTRATIVE_NP'].includes(r)));
  if(suitablePronoun.length) {
   const wanted=npRole==='SUBJECT'?'NP_SUBJECT':'NP_OBJECT';
   const good=suitablePronoun.find(f=>f.allowedRoleCandidates.includes(wanted))??suitablePronoun.find(f=>f.allowedRoleCandidates.includes('POSSESSIVE_NP')||f.allowedRoleCandidates.includes('DEMONSTRATIVE_NP'));
   const f=good??suitablePronoun[0];
   const issues=good||npRole==='COMPLEMENT'?[]:[issue('PRONOUN_CASE',[start],{role:npRole})];
   out.push(phrase('NP',start,start+1,start,{npRole,features:{person:f.grammaticalFeatures.person??3,number:f.grammaticalFeatures.number??'SINGULAR'},issues,roles:[role(start,npRole)]}));
  }
  let p=start;let determinant=null;
  // A locked homograph may be the wrong case before a noun. Retain
  // the explicit form and point to the determiner, never discard its noun.
  const wrongPossessive=registry.syntax0916&&t.fixedCase&&hasRole(start,'NP_OBJECT')&&
   !hasRole(start,'POSSESSIVE_DETERMINER')&&t.lex.formIds.some(id=>{
    const f=registry.formById[id];
    return f.runtimeReady&&f.surface===t.surface&&f.allowedRoleCandidates.includes('POSSESSIVE_DETERMINER');
   });
  if((wrongPossessive||hasRole(p,'DETERMINER')||hasRole(p,'POSSESSIVE_DETERMINER'))&&!(snow&&['more','most'].includes(word(p))&&hasRole(p+1,'ADJECTIVE'))){determinant=p++;}
  // THE MOST directly quantifies a count plural or a mass noun. Leave
  // MOST + adjective to comparisonPhrase, and bare MOST to quantifiers.
  const most=syntax095&&determinant!==null&&word(determinant)==='the'&&word(p)==='most'&&
   hasRole(p+1,'NOUN_HEAD')&&!hasRole(p+1,'ADJECTIVE')?p++:null;
  // Nominal superlative licensed by a possessive (best effort).
  if(classroom&&determinant!==null&&hasRole(determinant,'POSSESSIVE_DETERMINER')&&
     ['good','well'].includes(tok(p)?.lex.lemma)&&tok(p).forms.some(f=>f.grammaticalFeatures.degree==='SUPERLATIVE')){
   out.push(phrase('NP',start,p+1,p,{npRole,features:{number:'SINGULAR',person:3},
    roles:[role(determinant,'DETERMINER'),{...role(p,npRole),labelKo:'최상급의 명사 용법'}]}));
  }
  // With an unmarked homograph, keep a selected verbal complement
  // from disappearing into an attributive past participle. An explicit
  // participle, a nominal determiner or an ordinary modifier still works.
  if(syntax0910&&p===start&&ppAt(p)&&!tok(p).fixedTense&&acceptsBase(p)&&
     hasRole(p+1,'NOUN_HEAD')&&
     (prep||tok(p-1)?.lex.pos==='VERB'&&(tok(p-1).lex.lemma==='be'||
       bindings(tok(p-1)).some(b=>['frame.svo.gerund','frame.svo.to'].includes(b.frameId)))))return out;
  const aps=[];
  while(true){const ap=parseAP(p,{attributive:true,depth,determiner:determinant})[0];if(!ap)break;aps.push(ap);p=ap.end;}
  if(hasRole(p,'NOUN_HEAD')) {
   const noun=tok(p);const f=noun.forms.find(f=>f.allowedRoleCandidates.includes('NOUN_HEAD'));
   const nounLex=registry.lexemeById[f.lexemeId],nounSense=nounLex.id===noun.lex.id?noun.sense:registry.senseById[nounLex.senseIds[0]];
   // Coordinated modifiers sit one AP deeper than simple prenominal
   // participles. Propagate the actual head without touching memoized APs.
   function bindModifier(n){
    if(n.nonfinite)return {...n,nonfinite:{...n.nonfinite,controllerHead:p}};
    return syntax0917&&n.kind==='AP'?{...n,children:n.children.map(bindModifier)}:n;
   }
   const nounAps=desert?aps.map(ap=>({...ap,hits:ap.hits.map(h=>h.tag==='MODIFIER.ADJECTIVE'&&(h.modifierCardIds||h.targetCardIds)?{...h,targetCardIds:[tok(p).cardInstanceId]}:h),children:ap.children.map(bindModifier)})):aps;
   // A useful person or thing can be "a help" as a predicate. The
   // assistance requested as a direct object remains a mass noun.
   const countable=syntax0910&&npRole==='COMPLEMENT'&&nounSense.countablePredicate;
   const features={person:3,number:f.grammaticalFeatures.number,countability:countable?'BOTH':nounSense.countability};
   const issues=wrongPossessive?[issue('PRONOUN_CASE',[start],{role:'POSSESSIVE_DETERMINER'})]:[];
   const indefinite=determinant!==null&&tok(determinant).lex.lemma==='a';
   const singularDet=determinant!==null&&(indefinite||['this','that'].includes(word(determinant)));
   const institution=grading&&npRole==='SUBJECT'&&start===p&&Object.hasOwn(registry.institutionalObjects,word(p));
   const bareAllowed=institution||polished&&prep==='for'&&word(start-2)==='ready'&&word(p)==='school'||nounSense.contextualBareRoles.some(rule=>rule.role==='PP_OBJECT'&&rule.prepositions.includes(prep));
   if(determinant===null&&features.number==='SINGULAR'&&features.countability==='COUNT'&&!bareAllowed)issues.push({...issue('DETERMINER_REQUIRED',[p]),...(grading?{phraseStart:tok(start).cardInstanceId}:{})});
   else if(singularDet&&features.number==='PLURAL')issues.push(issue('DETERMINER_NUMBER_AGREEMENT',[determinant,p]));
   else if(indefinite&&features.countability==='MASS')issues.push(issue('ARTICLE_COUNTABILITY_MISMATCH',[determinant,p]));
   else if(indefinite){
    // Inspect the immediately following surface, preserving historical pronunciation policy.
    const next=word(determinant+1);const needsAn=(registry.vocabularyPolicy==='vocabulary.0.19.0'&&next==='honest')||/^[aeiou]/.test(next)&&!['useful','usually'].includes(next);
    if((word(determinant)==='an')!==needsAn)issues.push(issue('ARTICLE_FORM',[determinant,determinant+1]));
   }
   if(snow&&determinant!==null&&['more','most','enough'].includes(word(determinant))&&features.number==='SINGULAR'&&features.countability==='COUNT')issues.push(issue('DETERMINER_NUMBER_AGREEMENT',[determinant,p]));
   if(most!==null&&features.number!=='PLURAL'&&!['MASS','BOTH'].includes(features.countability))
    issues.push(issue('DETERMINER_NUMBER_AGREEMENT',[most,p]));
   // An adverb in front of a participle can sit between an auxiliary
   // and its verb. Compare that verb with the head, not the first
   // modifier card. The NP reading survives when the VP lacks an argument.
   const firstModifier=syntax0918&&nounAps[0]?.children[0]?.nonfinite?nounAps[0].head:start;
   const np=phrase('NP',start,p+1,p,{npRole,features,issues:[...issues,...nounAps.flatMap(ap=>ap.issues)],hits:nounAps.flatMap(ap=>ap.hits),roles:[...(determinant===null?[]:[role(determinant,'DETERMINER')]),...nounAps.flatMap(ap=>ap.roles),role(p,npRole,nounLex)],children:nounAps,...(desert&&determinant===null&&(ingAt(firstModifier)||ppAt(firstModifier))?{interpretationPriority:2}:{})});
   if(most!==null){
    np.roles.splice(1,0,{...role(most,'COMPARISON_MARKER'),labelKo:'수량 최상급'});
    np.hits.push({...hit('COMPARISON.SUPERLATIVE',start,p+1,p),quantity:true,
     markerCardIds:[tok(most).cardInstanceId],comparisonHeadCardId:noun.cardInstanceId,
     comboImplemented:true,bonusEligible:!issues.length});
   }
   if(snow&&determinant!==null&&['more','most','enough'].includes(word(determinant)))np.hits.push({...hit(`QUANTIFIER.${word(determinant).toUpperCase()}`,determinant,p+1,p),markerCardIds:[tok(determinant).cardInstanceId],comboImplemented:false});
   out.push(np);
   // A noun can take a finite proposition without donating a relative gap.
   // Leave relativesAt free to test subject and object gaps independently.
   if(word(np.end)==='that'&&registry.contentClauseNouns?.includes(nounLex.lemma)){
    for(const content of markedClauses(np.end,tokens.length,depth,'NOUN_COMPLEMENT')){
     const expanded=merge(np,content,{end:content.end,attachment:'NOUN_COMPLEMENT'});
     // An optionally transitive verb without an overt object, or a
     // dative followed by a recipient pronoun, favors the relative gap.
     // Don't turn an ordinary full object into a recipient by default.
     const clause=content.children[0];
     const objects=clause.children.filter(n=>n.npRole==='OBJECT');
     if(!objects.length||objects.some(n=>usageFor(n.head,'PRONOUN'))&&
        bindings(tok(clause.head)).some(b=>b.frameId==='frame.svoo'))
      expanded.interpretationPriority++;
     out.push(expanded);
    }
   }
   if(syntax097&&word(np.end)==='than'&&depth<limits.depth){
    // The comparison standard of an attributive adjective follows the
    // noun it modifies. Extend that existing comparison exactly once.
    const ap=nounAps.findLast(a=>a.hits.some(h=>h.tag==='COMPARISON.COMPARATIVE'));
    const degree=ap?.hits.find(h=>h.tag==='COMPARISON.COMPARATIVE');
    if(degree){
     const than=np.end,from=than+1;
     const standards=[...parseNP(from,'OBJECT',{depth:depth+1}),...comparativeEllipses(from,depth,'do')];
     if(hasRole(from,'NP_SUBJECT'))standards.push(...parseNP(from,'SUBJECT',{depth:depth+1,allowRelative:false}));
     for(const standard of standards){
      const comparison={...degree,...hit(degree.tag,start,standard.end,ap.head),
       markerCardIds:[...degree.markerCardIds,tok(than).cardInstanceId],bonusEligible:degree.bonusEligible&&!standard.issues.length};
      const tail=phrase('COMPARISON_STANDARD',than,standard.end,than,{
       roles:[{...role(than,'COMPARISON_STANDARD'),labelKo:'비교 기준 연결'},...standard.roles],
       children:[standard],issues:standard.issues,hits:standard.hits
      });
      out.push(merge({...np,hits:np.hits.map(h=>h===degree?comparison:h)},tail,{end:standard.end}));
     }
    }
   }
   if(desert&&depth<limits.depth){
    if(word(np.end)==='to')for(const n of nonfiniteOptions(np.end,tokens.length,depth,{kind:'TO',function:'NOUN_MODIFIER',objectGap:np}))out.push(merge(np,n,{end:n.end,attachment:'NOUN_POSTMODIFIER'}));
    if(ingAt(np.end)||ppAt(np.end))for(const n of nonfiniteOptions(np.end,tokens.length,depth,{kind:ppAt(np.end)?'PP':'ING',interpretation:'PARTICIPLE',function:'NOUN_MODIFIER',controller:np}))out.push(merge(np,n,{end:n.end,attachment:'NOUN_POSTMODIFIER'}));
   }
   if(allowPostPP&&depth<limits.depth) {
    const addPost=(current)=>{
     if(out.length>limits.candidates){const e=new Error('NP_CANDIDATES');e.code='ENGINE_LIMIT';throw e;}
     for(const pp of parsePP(current.end,{depth:depth+1})) {
      // A preposed goal belongs to the motion predicate. Only a noun
      // licensing its own to-complement can absorb it as a postmodifier.
      if(grading&&npRole==='SUBJECT'&&pp.preposition==='to'&&
         registry.goalMotionVerbs.includes(tok(pp.end)?.lex.lemma)&&
         !registry.toComplementNouns.includes(nounLex.lemma))continue;
      const extended=merge(current,pp,{end:pp.end,...(beta&&pp.preposition==='like'?{interpretationPriority:-1}:{}),attachment:'NOUN_POSTMODIFIER'});out.push(extended);
      if(pp.end<tokens.length&&ppStart(pp.end))addPost(extended);
     }
    };
    addPost(np);
   }
  }
  if(!sky&&learning&&allowRelative&&depth>=2&&out.some(np=>word(np.end)==='that')){const e=new Error('RELATIVE_DEPTH');e.code='ENGINE_LIMIT';throw e;}
  if(waterways&&allowRelative&&depth<limits.depth-1)for(const base of [...out])out.push(...waterwaysRelatives(base,depth));
  if(!waterways&&learning&&allowRelative&&depth<(desert?limits.depth-1:2))for(const base of [...out]) {
   const marker=word(base.end)==='that',start=base.end+(marker?1:0);
   if(start>=tokens.length)continue;
   // A subject gap needs an explicit relative marker; an object gap needs a real subject.
   const subjectGap=marker&&finiteCandidate(start)?base:null;
   if(!subjectGap&&!hasRole(start,'NP_SUBJECT')&&!hasRole(start,'NOUN_HEAD')&&!hasRole(start,'DETERMINER')&&!hasRole(start,'POSSESSIVE_DETERMINER'))continue;
   for(let end=start+1;end<=tokens.length;end++)for(const clause of parseRange(start,end,{depth:depth+1,subjectGap,objectGap:subjectGap?null:base})) {
    const relative=phrase('RELATIVE_CLAUSE',base.end,end,clause.verbIndex,{issues:clause.issues,hits:[...clause.chunks.flatMap(c=>c.hits),{...hit('CLAUSE.RELATIVE',base.end,end,clause.verbIndex),comboImplemented:false}],roles:[...(marker?[role(base.end,'RELATIVE_CONNECTOR')]:[]),...clause.chunks.flatMap(c=>c.roles)],children:sky?[clause.tree]:clause.chunks,...(sky?{childClauseRole:'RELATIVE'}:{}),antecedentHead:base.head,gapRole:subjectGap?'SUBJECT':'OBJECT',...(desert?{interpretationPriority:clause.interpretationPriority??0}:{})});
    out.push(merge(base,relative,{end}));
   }
  }
  return out;
 }
 function waterwaysRelatives(base,depth){
  const parts=relativesAt(base,depth,base.end);
  if(!syntax0910)return parts.map(rel=>merge(base,rel,{end:rel.end}));
  // Coordinate complete modifiers of the *same* noun. Each marker starts
  // a fresh finite parse with its own gap. A bare second predicate, on the
  // other hand, stays within the preceding relative's VP.
  const peers=new Map();
  for(const left of parts){
   const k=left.end;
   if(!coord(k)||!(relativeMarker(k+1)||frontedWhich(k+1)))continue;
   if(!peers.has(k))peers.set(k,relativesAt(base,depth,k+1));
   for(const right of peers.get(k)){
    tick();
    const group=joinContent(left,right);
    // An overt parallel marker attaches here before a competing split
    // into an independent clause with a demonstrative subject.
    parts.push({...group,kind:'COORDINATED_RELATIVES',interpretationPriority:group.interpretationPriority-1});
    if(parts.length>limits.candidates){const e=new Error('RELATIVE_COORDINATION_LIMIT');e.code='ENGINE_LIMIT';throw e;}
   }
  }
  return parts.map(rel=>merge(base,rel,{end:rel.end,
   ...(rel.kind==='COORDINATED_RELATIVES'?{children:[base,rel]}:{})}));
 }
 function relativeMarker(i){
  return ['who','which','that','where','when'].includes(word(i))?word(i):null;
 }
 function frontedWhich(i){
  return ['in','at','with','to','for'].includes(word(i))&&word(i+1)==='which';
 }
 function relativesAt(base,depth,markerIndex){
  const out=[],frontPrep=frontedWhich(markerIndex);
  const mi=markerIndex+(frontPrep?1:0),marker=relativeMarker(mi);
  if(frontPrep&&!marker)return out;
  // Neither a zero relative nor restrictive "that" can start across a
  // comma. In particular, an inversion's result is not a noun modifier.
  if(syntax0918&&(!marker||marker==='that')&&punctuation.some(p=>p.gapIndex===markerIndex))return out;
  const adverb=['where','when'].includes(marker),start=marker?mi+1:markerIndex;
  // A zero relative needs a nominal antecedent. Personal pronouns do not
  // license an omitted object relative ("I you know run"). Historic receipts
  // alone replay the old parser so already settled saves remain loadable.
  if(!historicalReceipt&&!marker&&tok(base.head)?.lex.pos==='PRONOUN')return out;
  // A clause used in an NP slot is still a clause, not a registered noun
  // antecedent. Keep relatives inside its real noun arguments available.
  if(!historicalReceipt&&base.children.some(child=>child.nonfinite&&child.head===base.head))return out;
  if(library&&base.nominal)return out;
  const cls=tok(base.head)?.lex.relativeAntecedentClass;
  if(adverb&&(marker==='where'?cls!=='PLACE':cls!=='TIME'))return out;
  const mismatch=marker==='who'&&!['PERSON','ANIMAL'].includes(cls)||marker==='which'&&cls==='PERSON';
  const options=[];
  if(marker&&!adverb&&!frontPrep)options.push({relativeRole:'SUBJECT',subjectGap:base});
  if(!adverb&&!frontPrep)options.push({relativeRole:'OBJECT',objectRole:'DIRECT_OBJECT',objectGap:finalGrading?{...base,relativeGap:true,marked:!!marker}:base});
  if(adverb||frontPrep)options.push({relativeRole:adverb?'ADVERBIAL':'OBJECT',objectRole:frontPrep?'PREPOSITION_OBJECT':null,locationGap:marker==='where'||frontPrep});
  // A time antecedent can modify a complete proposition with zero or
  // that. Keep the object extraction above available: an unfilled
  // argument cannot be supplied by this temporal adjunct.
  if(syntax0918&&cls==='TIME'&&(!marker||marker==='that'))
   options.push({relativeRole:'ADVERBIAL',locationGap:false});
  for(let end=start+1;end<=tokens.length;end++){
   const parses=options.flatMap(o=>parseRange(start,end,{depth:depth+1,subjectGap:o.subjectGap,objectGap:o.objectGap,locationGap:o.locationGap}).map(c=>({c,o})));
   if(!adverb&&!frontPrep&&end>start+1&&['in','at','with','to','for'].includes(word(end-1)))for(const c of parseRange(start,end-1,{depth:depth+1,locationGap:true})){
    if(beta&&word(end-1)==='with'&&!adjunctLicensed(c,end-1))continue;
    // A selected infinitive cannot end the relative as a stray preposition.
    // Preserve actual recipients (give a book to) and movement adjuncts.
    if(fairGrading&&word(end-1)==='to'&&c.internalFrame==='frame.svo'){
     const frames=bindings(tok(c.verbIndex));
     if(frames.some(b=>b.frameId==='frame.svoc.to')&&!frames.some(b=>b.dativePreposition==='to'||b.requiredPreposition==='to'))continue;
    }
    const prep=beta?openPP(end-1,base):phrase('PP',end-1,end,end-1,{roles:[role(end-1,'PREPOSITION')],gapRole:'PREPOSITION_OBJECT',antecedentHead:base.head});
    const chunks=[...c.chunks,prep],augmented={...c,chunks};parses.push({c:{...augmented,tree:asClause(augmented,start,end)},o:{relativeRole:'OBJECT',objectRole:'PREPOSITION_OBJECT'}});
   }
   for(const {c,o:option}of parses){
    let o=option;
    if(finalGrading&&o.objectGap){
     const bound=dependency(c.tree,base.head);
     if(bound==='PREPOSITION_OBJECT')o={...o,objectRole:bound};
     if(bound==='SUBJECT')o={relativeRole:'SUBJECT'};
    }
    const markerIssues=mismatch?[issue('RELATIVE_MARKER_ANTECEDENT',[mi,base.head])]:[];
    const nestedCauses=new Set();const scan=n=>{if(n.relative){for(const i of n.issues)nestedCauses.add(i.causeId);return;}for(const ch of n.children??[])scan(ch);};scan(c.tree);
    const ownIssues=[...c.issues.filter(i=>!nestedCauses.has(i.causeId)),...markerIssues];
    const adverbKind=o.relativeRole==='ADVERBIAL'?(marker==='where'?'PLACE':'TIME'):null;
    const rel=phrase('RELATIVE_CLAUSE',markerIndex,end,c.verbIndex,{issues:[...c.issues,...markerIssues],hits:c.tree.hits,roles:[...(marker?[role(mi,'RELATIVE_CONNECTOR')]:[]),...(frontPrep?[role(markerIndex,'PREPOSITION')]:[]),...c.tree.roles],children:[c.tree],childClauseRole:'RELATIVE',antecedentHead:base.head,gapRole:o.relativeRole,relative:{relativeRole:o.relativeRole,objectRole:o.objectRole??null,adverbKind,markerIndex:marker?mi:null,markerLemma:marker,markerOmitted:!marker,antecedent:base,ownIssues},interpretationPriority:(c.interpretationPriority??0)-(adverbKind?1:0)});
    out.push(rel);
   }
  }return out;
 }
 function parsePPAtom(start,{depth=0}={}) {
  tick();if(!ppStart(start)||depth>limits.depth)return [];
  return parseNP(start+1,'PP_OBJECT',{depth,prep:word(start),allowPostPP:depth<limits.depth}).map(np=>phrase('PP',start,np.end,start,{
   issues:np.issues,hits:[...np.hits,hit('PHRASE.PP',start,np.end)],roles:[role(start,'PREPOSITION'),...np.roles],children:[np],preposition:word(start),...(desert?{interpretationPriority:np.interpretationPriority??0}:{}),
  }));
 }
 function advPhrase(i){return phrase('AdvP',i,i+1,i,{hits:[hit('MODIFIER.ADVERB',i,i+1)],roles:[role(i,'ADVERB')]});}
 function parseAdvPAtom(start,position,modal) {
  if(['0.12.1','0.14.0','0.19.0'].includes(registry.languagePolicyVersion)&&tok(start)?.sense.adverbPolicy?.additive&&position==='END'&&!hasRole(start+1,'ADJECTIVE')&&!hasRole(start+1,'ADVERB'))return advPhrase(start);
  const compared=comparisonPhrase(start,{kind:'AdvP',position,depth:1,modal});if(compared!==null)return compared.sort((a,b)=>b.end-a.end)[0]??null;
  tick();let p=start;
  while(isDegree(p))p++;
  if(p>start&&advAllowed(p,position)&&(['quickly','slowly','carefully','clearly','well','often','fast'].includes(word(p))||['0.12.1','0.14.0','0.19.0'].includes(registry.languagePolicyVersion)&&word(p)==='hard'))return phrase('AdvP',start,p+1,p,{
   hits:Array.from({length:p-start+1},(_,n)=>hit('MODIFIER.ADVERB',start+n,start+n+1)),
   roles:Array.from({length:p-start+1},(_,n)=>role(start+n,'ADVERB')),
  });
  const base=advAllowed(start,position)?advPhrase(start):null;
  if(base&&snow&&word(start)==='twice')base.hits.push({...hit('ADVERB.TWICE',start,start+1),markerCardIds:[tok(start).cardInstanceId],comboImplemented:false});return base;
 }
 function parseAdverbRun(start,position,{recoverVery=false}={}) {
  let p=start;let combined=phrase('ADVERBS',start,start,start);const variants=[combined];
  while(usageFor(p,'ADVERB')||snow&&['more','most','as','too'].includes(word(p))) {
   const adverb=parseAdvP(p,position);
   if(adverb){combined=merge(combined,adverb,{end:adverb.end});p=adverb.end;}
   else if(recoverVery&&word(p)==='very'&&tokens.slice(p).find(t=>t.surface.toLowerCase()!=='very')?.lex.pos==='VERB'){
    combined=merge(combined,phrase('UNLICENSED',p,p+1,p,{issues:[issue('INVALID_ADVERB_TARGET',[p])],roles:[role(p,'UNLICENSED')]}),{end:p+1});p++;
   }else break;
   variants.push(combined);tick();
  }
  return variants;
 }
 function finishAdjuncts(start,verbLemma,{requireLocation=false,hasObject=false,experience=false,end=tokens.length,depth=0,allowPurpose=true,modal=null,movingSubject=null}={}) {
  const out=[];
  const visit=(p,combined,location)=>{
   tick();if(p>end)return;if(out.length>limits.candidates){const e=new Error('ADJUNCT_CANDIDATES');e.code='ENGINE_LIMIT';throw e;}
   if(p===end){if(!requireLocation||location)out.push(combined);return;}
   const adverb=parseAdvP(p,'END',modal,end);if(adverb)visit(adverb.end,merge(combined,adverb,{end:adverb.end}),location);
   for(const pp of parsePP(p,desert?{depth}:{}))visit(pp.end,merge(combined,pp,{end:pp.end}),location||['in','on','at','with'].includes(pp.preposition)||experience&&pp.preposition==='to');
   if(desert&&allowPurpose&&depth<limits.depth&&word(p)==='to')for(const n of nonfiniteOptions(p,end,depth,{kind:'TO',function:'PURPOSE'}))visit(n.end,merge(combined,n,{end:n.end}),location);
   // The place noun licenses its own bare use. A transitively licensed
   // direction requires a realized object in this predicate, never a gap.
   if(hasRole(p,'PLACE_ADVERB')&&tok(p).sense.contextualBareRoles.some(rule=>
    rule.role==='PLACE_ADVERB'&&rule.verbs.includes(verbLemma)&&(!rule.intransitiveOnly||!hasObject)&&
    (!rule.requiresObject||syntax098&&hasObject&&!combined.children.some(c=>c.kind==='AdvP'&&hasRole(c.head,'PLACE_ADVERB'))))){
    const place=merge(combined,advPhrase(p),{end:p+1});
    visit(p+1,place,true);
    // A directional adverb completes an intransitive motion predicate.
    // An integrated depictive predicates a state of that same subject.
    const next=p+1;
    if(movingSubject&&next<end&&comma!==next){
     const tails=ingAt(next)?
      desertNonfinite(next,end,depth,{kind:'ING',function:'MANNER',interpretation:'PARTICIPLE',controller:movingSubject}):
      parseAP(next,{depth,subject:movingSubject,governor:verbLemma});
     for(const tail of tails)if(tail.end===end)out.push(merge(place,tail,{end}));
    }
   }
  };
  visit(start,phrase('ADJUNCTS',start,start,start),false);return out;
 }
 const issueUnique=(issues)=>[...new Map(issues.map(i=>[i.causeId,i])).values()];
 // A syncretic surface can be a valid finite past even when its default
 // present reading cannot agree. This never changes the selected spelling.
 function pastByAgreement(np,i) {
  if(!grading||np?.features?.person!==3||np.features.number!=='SINGULAR')return false;
  const forms=tok(i).forms.map(f=>f.grammaticalFeatures);
  return forms.some(f=>f.tense==='PAST')&&forms.some(f=>f.tense==='PRESENT'&&f.number==='NON_3_SINGULAR');
 }
 const agreement=(np,verbIndex,irrealis=false)=>{
  const v=tok(verbIndex);const third=np.features.person===3&&np.features.number==='SINGULAR';
  if(time&&v.lex.lemma==='will'||corridor&&v.lex.lemma==='can')return [];
  if(pastByAgreement(np,verbIndex))return [];
  if(corridor&&irrealis&&v.lex.lemma==='be'&&word(verbIndex)==='were')return [];
  if(time&&v.forms.some(f=>f.grammaticalFeatures.tense==='PAST')&&(v.lex.lemma!=='read'||registry.formById[v.selectionId].grammaticalFeatures.tense==='PAST')){
   if(v.lex.lemma!=='be')return [];
   return word(verbIndex)===(np.features.number==='SINGULAR'&&np.features.person!==2?'was':'were')?[]:[issue('SUBJECT_VERB_AGREEMENT',[np.head,verbIndex],np)];
  }
  if(v.lex.lemma==='be'&&word(verbIndex)==='be')return [issue('BE_FORM_REQUIRED',[verbIndex])];
  let good;
  if(v.lex.lemma==='be')good=word(verbIndex)===(np.features.person===1&&np.features.number==='SINGULAR'?'am':third?'is':'are');
  else good=v.forms.some(f=>f.grammaticalFeatures.tense==='PRESENT'&&(third?f.grammaticalFeatures.person===3:f.grammaticalFeatures.number==='NON_3_SINGULAR'));
  return good?[]:[issue('SUBJECT_VERB_AGREEMENT',[np.head,verbIndex],np)];
 };
 const invalid=(code,cardIds=tokens.map(t=>t.cardInstanceId))=>({status:'INVALID_CORE',...(classroom?{languageClassroom243:true}:{}),messageKo:LABELS[code],issues:[{id:'issue.0',code,causeId:code,cardIds,messageKo:LABELS[code]}],diagnostics:{workUnits:work}});
 const unsupported=(capabilityId)=>({status:'UNSUPPORTED',messageKo:'이 원정의 문법 범위에서는 아직 판정하지 않습니다.',diagnostics:{capabilityId,workUnits:work}});
 if(tokens.length===0)return invalid('MISSING_SUBJECT');
 const finiteCandidate=i=>hasRole(i,'FINITE_VERB')||hasRole(i,'UNSELECTED_BE');
 const verbPositions=tokens.flatMap((t,i)=>finiteCandidate(i)?[i]:[]);
 // Legacy campaigns retain their original grammar scope and acceptance policy.
 if(!learning) {
  if(tokens.some((t,i)=>word(i)==='to'&&tok(i+1)?.lex.pos==='VERB'))return unsupported('cap.infinitive');
  if(tokens.some((t,i)=>word(i)==='that'&&i>0&&hasRole(i-1,'NOUN_HEAD')&&tokens.slice(i+1).some(x=>x.lex.pos==='VERB')))return unsupported('cap.relative');
  if(verbPositions.length>1)return unsupported('cap.multiple.verbs');
 }
 if(!verbPositions.length&&!(polished&&word(0)==='what'))return invalid('MISSING_FINITE_VERB');
 if(verbPositions[0]===0&&!learning)return unsupported('cap.question.or.imperative');
 let incompleteActivity=null;
 let controlledDuplicate=null,missingArgument=null,duplicateObject=null,embeddedInversion=null,selectionError=null;
 let partialAdvanced=null;let subjectBeforeVerb=false;
 const bindings=(verb,activity=false)=>(learning?verb.senses:[verb.sense]).flatMap(sense=>{
  // Keep this extension out of finite-verb and missing-argument diagnostics.
  const frames=activity&&sense.activityBinding?[...sense.frameBindings,sense.activityBinding]:sense.frameBindings;
  return frames.map(binding=>({...binding,senseId:sense.id}));
 }).filter(b=>b.runtimeReady&&(!b.requiresPolish024||polished)&&b.requiredCapabilityIds.every(cap=>registry.capabilities.some(c=>c.id===cap&&c.runtimeReady)));
 function eachHead(np,accept){
  if(!np||np.kind!=='NP'||np.nominal)return false;
  return np.linkRole==='PHRASE_COORDINATION'?np.children.every(child=>eachHead(child,accept)):accept(np);
 }
 const objectPerson=np=>hasRole(np.head,'NP_OBJECT')&&tok(np.head).lex.pos==='PRONOUN'&&tok(np.head).lex.lemma!=='it';
 const nounHas=(i,test)=>usageFor(i,'NOUN')?.senseIds.some(id=>test(registry.senseById[id]));
 const personHead=np=>objectPerson(np)||nounHas(np.head,s=>s.referent==='PERSON');
 // A personal pronoun in subject case still identifies a recipient.
 // Keep the NP's PRONOUN_CASE issue and the original selected form.
 const beneficiary=n=>personHead(n)||nounHas(n.head,s=>s.collectiveRecipient||s.referent==='ANIMAL')||
  revisedRoles&&n.issues.some(i=>i.code==='PRONOUN_CASE')&&personalSubject(n);
 function licensesTransfer(binding,objects){
  if(!binding.transfer)return true;
  const {indirectObject:io,directObject:theme}=objects;
  if(!eachHead(io,beneficiary)){
   // Preserve the diagnostic of reversed participants where a dative
   // alternation exists, but never use an inanimate gift as the receiver.
   return !!binding.dativePreposition&&eachHead(theme,personHead)&&
    (thing(io)||word(io?.head)==='it');
  }
  if(!theme)return true; // extraction, not an overt pair
  if(binding.transfer==='CREATE')return !eachHead(theme,personHead);
  if(binding.transfer==='PERMISSION'&&nominalAction(theme))return false;
  return eachHead(theme,n=>nounHas(n.head,s=>binding.transfer==='OBTAIN'||s.referent!=='PERSON'));
 }
 const personalSubject=np=>eachHead(np,n=>nounHas(n.head,s=>s.referent==='PERSON')||
  tok(n.head).lex.pos==='PRONOUN'&&hasRole(n.head,'NP_SUBJECT')&&!['it','this','that'].includes(word(n.head)));
 const thing=np=>eachHead(np,n=>nounHas(n.head,s=>s.referent==='THING'&&!s.collectiveRecipient));
 const bareAction=i=>hasRole(i,'NOUN_HEAD')&&usageFor(i,'VERB')&&acceptsBase(i);
 const bareNominal=n=>n?.kind==='NP'&&n.start===n.head&&bareAction(n.head)&&
  !n.linkRole&&!n.nominal&&n.children.every(c=>c.kind==='PP');
 const nominalAction=n=>bareNominal(n)||
  (n.kind==='PREDICATES'||n.kind==='NP'&&n.linkRole==='PHRASE_COORDINATION')&&n.children.some(nominalAction);
 const manner=n=>n.kind==='AdvP'&&['hard','well','fast','quickly','slowly','carefully'].includes(usageFor(n.head,'ADVERB')?.lemma);
 // Manner and speed can belong to the matrix verb ("need help quickly").
 // An effort modifier directly following the bare action selects the lower
 // predicate. Do not let a shorter embedded parse export it to another VP.
 const effort=i=>{
  while(isDegree(i))i++;
  if(snow&&['more','most','as','too'].includes(word(i)))i++;
  return usageFor(i,'ADVERB')?.lemma==='hard';
 };
 // Count recipient PPs inside the same argument, never relative clauses,
 // purpose infinitives or modifiers of a different predicate.
 function recipients(node,prep){
  if(!node||!['NP','PP','OBJECTS','ADJUNCTS'].includes(node.kind))return 0;
  const person=node.kind==='PP'&&node.preposition===prep&&node.linkRole!=='PHRASE_COORDINATION'&&
   node.children.some(n=>eachHead(n,personHead));
  return Number(person)+node.children.reduce((n,c)=>n+recipients(c,prep),0);
 }
 function elapsedTime(c){
  const person=np=>hasRole(np.head,'NP_OBJECT')&&word(np.head)!=='it'||
   usageFor(np.head,'NOUN')?.relativeAntecedentClass==='PERSON';
  // A duration cannot double as a missing object of its own infinitive.
  const measure=np=>registry.durationMeasures.includes(usageFor(np.head,'NOUN')?.id)&&
   !np.children.some(n=>n.nonfinite?.gapRole);
  return eachHead(c.indirectObject,person)&&eachHead(c.directObject,measure);
 }
 // A transfer verb can license a recipient PP only with the theme already
 // present. Don't extract a second recipient from an already occupied slot.
 function dativeGap(r,prep){
  const object=r.complement;
  return r.internalFrame==='frame.svo'&&object.kind==='NP'&&
   bindings(tok(r.verbIndex)).some(b=>b.senseId===r.senseId&&b.frameId==='frame.svoo'&&b.dativePreposition===prep)&&
   ![...object.children,...r.suffix.children].some(n=>n.preposition===prep);
 }
 // BE can share a subject and copula across complements of unlike
 // categories. Only combine licensed predicate phrases, never two clauses.
 function predicateAP(ap){
  return {...ap,npRole:'COMPLEMENT',roles:ap.roles.map(r=>r.cardInstanceId===tok(ap.head).cardInstanceId?
   role(ap.head,'COMPLEMENT',usageFor(ap.head,'ADJECTIVE')??tok(ap.head).lex):r)};
 }
 function joinPredicates(first,depth,subject,end){
  const k=first.end;
  if(!coord(k)||k+1>=end||!['NP','AP'].includes(first.kind))return [];
  const out=[];
  for(const prefix of parseAdverbRun(k+1,'AFTER_BE')){
   const right=first.kind==='AP'?parseNP(prefix.end,'COMPLEMENT',{depth}):
    parseAP(prefix.end,{depth,subject,governor:'be'});
   for(const p of right){
    if(p.end>end||p.nominal||p.kind==='NP'&&!hasRole(p.head,'NOUN_HEAD'))continue;
    const predicate=p.kind==='AP'?predicateAP(p):p;
    const second=prefix.end>k+1?merge(prefix,predicate,{head:p.head,end:p.end}):predicate;
    const link=linkHit('LINK.PHRASE',first.start,p.end,k,'PHRASE_COORDINATION');
    out.push(phrase('PREDICATES',first.start,p.end,first.head,{
     npRole:'COMPLEMENT',children:[first,second],connectorIndex:k,linkRole:'PHRASE_COORDINATION',
     issues:[...first.issues,...second.issues],hits:[...first.hits,...second.hits,link],
     roles:[...first.roles,linkRole(k,'PHRASE'),...second.roles]
    }));
   }
  }
  return out;
 }
 const nonfiniteMemo=new Map();
 // The gerund owns its pre-verbal adverbs. Its start, not its lexical
 // head, is the left edge of the NP and of the resulting bonus evidence.
 const leadingModifiers=new Map();
 function gerundPrefix(start){
  if(!syntax0915||!usageFor(start,'ADVERB'))return null;
  if(!leadingModifiers.has(start)){
   const run=parseAdverbRun(start,'PRE_VERB').find(p=>p.end>start&&ingAt(p.end)&&
    !(comma>start&&comma<=p.end)&&!p.children.some(a=>a.linkRole));
   leadingModifiers.set(start,run??null);
  }
  return leadingModifiers.get(start);
 }
 const startsGerund=i=>ingAt(i)||!!gerundPrefix(i);
 // An activity can fill a nominal slot only where the governing frame
 // licenses it. The inner predicate must finish at a real constituent
 // boundary. Its object, if any, is a child, never the matrix object.
 function activities(start,end,depth,fn,{actor=false,pronounOnly=false,objectGap=null}={}){
  if(depth>=limits.depth||start>=end)return [];
  let actors=[null];
  if(actor){
   if(start+1>=end||pronounOnly&&!startsGerund(start+1))return [];
   if(!pronounOnly&&!tokens.some((_,i)=>i>start&&i<end&&ingAt(i)))return [];
   const pronoun=hasRole(start,'POSSESSIVE_DETERMINER')||hasRole(start,'NP_OBJECT')||hasRole(start,'NP_SUBJECT');
   if(pronoun&&startsGerund(start+1)){
    const possessive=hasRole(start,'POSSESSIVE_DETERMINER');
    const issues=possessive||hasRole(start,'NP_OBJECT')?[]:
     [issue('PRONOUN_CASE',[start],{role:'GERUND_ACTOR'})];
    actors=[phrase('NP',start,start+1,start,{npRole:'GERUND_ACTOR',issues,
     roles:[{...role(start,possessive?'DETERMINER':'OBJECT'),labelKo:'활동의 주체'}]})];
   }else{
    if(pronounOnly)return [];
    // Use a plain object NP for noun actors in either context. It does
    // not recurse through the preposition introducing this activity.
    actors=parseNP(start,'OBJECT',{depth,allowPostPP:false,allowRelative:false})
     .filter(n=>n.end<end&&startsGerund(n.end)&&!n.nominal);
   }
  }
  const choices=[];
  for(const controller of actors){
   const from=controller?.end??start;
   if(!startsGerund(from))continue;
   for(const n of nonfiniteOptions(from,end,depth,{kind:'ING',function:fn,controller,objectGap})){
    if(!controller){
     choices.push({...n,interpretationPriority:n.interpretationPriority-1});
     continue;
    }
    const children=[controller,n];
    choices.push(phrase('NP',start,n.end,n.head,{
     npRole:fn==='PREPOSITION_OBJECT'?'PP_OBJECT':fn==='SUBJECT_COMPLEMENT'?'COMPLEMENT':fn,
     activityNominal:true,features:{person:3,number:'SINGULAR'},
     children,issues:children.flatMap(c=>c.issues),hits:children.flatMap(c=>c.hits),
     roles:children.flatMap(c=>c.roles),interpretationPriority:n.interpretationPriority-1
    }));
   }
  }
  return choices;
 }
 // A single object slot can coordinate different nominal constituents. Keep
 // the original children so only the activity's own cards support GERUND.
 // Two controller-free -ing VPs already have a shared/coordinated VP parse.
 function coordinatedObjects(start,end,depth,nouns,actions,actors){
  if(!registry.syntax0916||!sky||end-start<3||depth>=limits.depth)return [];
  const bridge=i=>i+1<end&&coord(i)&&word(i)!=='but';
  if(!tokens.some((_,i)=>i>start&&bridge(i))||!tokens.some((_,i)=>i>=start&&i<end&&ingAt(i)))return [];
  const out=[];
  const withActor=i=>actors?activities(i,end,depth,'OBJECT',actors):[];
  // SVOC already supplied its own independently licensed actors.
  const lefts=nouns?[...nouns,...actions]:
   [...parseNP(start,'OBJECT',{depth}),...actions,...withActor(start)];
  for(const left of lefts){
   const k=left.end;
   if(!bridge(k))continue;
   const lActivity=left.activityNominal||left.nonfinite?.interpretation==='GERUND';
   const rights=withActor(k+1);
   if(!lActivity||left.activityNominal)rights.push(...activities(k+1,end,depth,'OBJECT'));
   if(lActivity)rights.push(...parseNP(k+1,'OBJECT',{depth}).filter(n=>n.end<=end));
   for(const right of rights){
    tick();
    const issues=issueUnique([...left.issues,...right.issues]);
    // Keep an unfinished finite clause available to recovery. An
    // embedded object's case error still belongs to that activity.
    if([left,right].some(n=>n.kind==='NP'&&!n.activityNominal&&n.issues.some(i=>i.code==='PRONOUN_CASE')))continue;
    // A new nominative after the linker starts its own clause. Keep
    // the preceding clause's floor when that predicate is missing BE.
    const actor=right.children.find(n=>n.npRole==='GERUND_ACTOR');
    if(actor?.issues.some(i=>i.code==='PRONOUN_CASE'))continue;
    const features=word(k)==='or'?right.features??{person:3,number:'SINGULAR'}:{person:3,number:'PLURAL'};
    out.push(phrase('NP',start,right.end,left.head,{
     npRole:'OBJECT',features,activityNominal:true,issues,children:[left,right],
     roles:[...left.roles,linkRole(k,'PHRASE'),...right.roles],
     hits:[...left.hits,...right.hits,linkHit('LINK.PHRASE',start,right.end,k,'PHRASE_COORDINATION')],
     connectorIndex:k,linkRole:'PHRASE_COORDINATION',
     interpretationPriority:(left.interpretationPriority??0)+(right.interpretationPriority??0)
    }));
   }
  }
  return out;
 }
 function nonfiniteOptions(start,end,depth,options){
  if(syntax0915&&options.kind==='ING'&&(!options.interpretation||options.function==='OBJECT_COMPLEMENT')&&!ingAt(start)){
   const leading=gerundPrefix(start);
   if(!leading||leading.end>=end)return [];
   options={...options,leading};
  }
  if(depth>=limits.depth){if(options.kind==='TO'&&word(start)==='to'&&tok(start+1)?.lex.pos==='VERB'||options.kind==='ING'&&ingAt(start)){if(finalGrading){nonfiniteDepthExceeded=true;return [];}const e=new Error('NONFINITE_DEPTH');e.code='ENGINE_LIMIT';throw e;}return [];}const out=[];
  for(let stop=(options.leading?.end??start)+1;stop<=end;stop++)out.push(...desertNonfinite(start,stop,depth,options));
  // On a tie, attach an optional trailing modifier locally. Keep every
  // shorter candidate: a matrix predicate can still require that material.
  if(registry.syntax0916&&options.kind==='ING'&&!options.interpretation)out.sort((a,b)=>b.end-a.end);
  return out;
 }
 function desertNonfinite(start,end,depth,{kind='TO',function:fn='OBJECT',interpretation=null,objectGap=null,complementGap=null,locationGap=false,controller=null,adjectiveObjectGap=false,governorHead=null,leading=null}={}){
  tick();if(depth>=limits.depth||start>=end||kind==='TO'&&word(start)!=='to')return [];
  const vi=leading?.end??start+(kind==='TO'?1:0);if(tok(vi)?.lex.pos!=='VERB'||kind==='ING'&&!ingAt(vi)||kind==='PP'&&!ppAt(vi))return [];
  const key=JSON.stringify([start,end,depth,kind,fn,interpretation,objectGap?.head,controller?.head,...(locationGap?['location']:[]),...(polish061?[adjectiveObjectGap,governorHead]:[]),...(fairGrading?[objectGap?.relativeGap,objectGap?.marked]:[]),...(classroom?[objectGap?.start,objectGap?.end,objectGap?.interrogative,complementGap?.head,controller?.start,controller?.end]:[])]);if(nonfiniteMemo.has(key))return nonfiniteMemo.get(key);nonfiniteMemo.set(key,[]);
  const base=acceptsBase(vi),out=[];
  const dependency=grading&&adjectiveObjectGap&&objectGap?{...objectGap,adjectiveObjectGap:true}:objectGap;
  const results=predicate(vi,null,end,depth+1,{finite:false,objectGap:dependency,complementGap,locationGap,nonfiniteKind:kind,
   activity:kind==='ING'&&(!interpretation||interpretation==='GERUND')});
  if(linked&&adjectiveObjectGap&&objectGap&&word(objectGap.head)!=='it'&&
     registry.toughAdjectives.includes(tok(governorHead)?.lex.lemma)&&end===tokens.length&&
     !results.length&&bindings(tok(vi)).some(b=>b.frameId==='frame.svo')){
   const overt=parseNP(vi+1,'OBJECT',{depth:depth+1,allowRelative:false}).find(n=>n.end===end&&!n.issues.length);
   if(overt)controlledDuplicate={objectGap,vi,overt};
  }
  // A stranded preposition consumes a real card and links its missing object to the antecedent.
  if(objectGap&&end>vi+1&&ppStart(end-1))for(const r of predicate(vi,null,end-1,depth+1,{finite:false,nonfiniteKind:kind})){
   const dative=syntax095&&kind==='TO'&&objectGap.interrogative&&dativeGap(r,word(end-1));
   if(beta&&extracted(objectGap)&&!dative&&!adjunctLicensed(r,end-1)&&!bindings(tok(r.verbIndex)).some(b=>b.frameId===r.internalFrame&&b.requiredPreposition===word(end-1)))continue;
   const gap=beta?openPP(end-1,objectGap):phrase('PP',end-1,end,end-1,{preposition:word(end-1),gapRole:'PREPOSITION_OBJECT',antecedentHead:objectGap.head,roles:[role(end-1,'PREPOSITION')]});results.push({...r,chunks:[...r.chunks,gap],nonfiniteGapRole:'PREPOSITION_OBJECT'});
  }
  // Two complete gerunds joined as subjects require plural agreement. Do
  // not absorb the second verb as a noun modifier in a competing singular
  // reading. A shared object can still belong to one coordinated VP.
  const subjectHeads=revisedRoles&&fn==='SUBJECT'&&kind==='ING'?
   results.filter(r=>r.independentHead&&!r.issues.length).map(r=>r.independentHead):[];
  for(const result of results){
   if(subjectHeads.length&&(result.independentHead||result.chunks.some(c=>c.hits.some(h=>
    h.function==='NOUN_MODIFIER'&&subjectHeads.includes(h.headCardId)))))continue;
   const r=leading?{...result,chunks:[leading,...result.chunks]}:result;
   out.push(realize(r,start,end,vi));
  }
  // The VP parser has already checked valency, scope, inflection and
  // possible shared objects on both sides. Only participial uses need
  // separate heads. A coordinated gerund still denotes a single activity.
  function realize(r,start,end,vi){
   if(interpretation==='PARTICIPLE'&&r.participlePair){
    const {left,right,rightHead,group}=r.participlePair,k=group.connectorIndex;
    const prefix=r.chunks.slice(0,r.chunks.indexOf(group));
    const first=prefix.length?{...left,chunks:[...prefix,...left.chunks]}:left;
    const children=[realize(first,start,k,vi),realize(right,k+1,end,rightHead)];
    return {...group,kind:'NONFINITE_COORDINATION',start,npRole:fn,children,
     roles:[...prefix.flatMap(n=>n.roles),...group.roles],
     hits:[...children.flatMap(n=>n.hits),group.hits.at(-1)]};
   }
   const ownIssues=!['ING','PP'].includes(kind)&&!base?[issue('INFINITIVE_BASE_REQUIRED',[vi],
    registry.syntax0916&&kind==='BARE'?{role:'BARE'}:{})]:[];
   const interp=interpretation??(kind==='ING'?'GERUND':'INFINITIVE'),tag=interp==='PARTICIPLE'?(kind==='PP'?'PARTICIPLE.PAST':'PARTICIPLE.PRESENT'):interp==='GERUND'?'CLAUSE.GERUND':'CLAUSE.INFINITIVE';
   const valid=!ownIssues.length&&!r.issues.some(i=>i.code==='AUXILIARY_FORM_REQUIRED'||
    syntax0911&&i.code==='INFINITIVE_BASE_REQUIRED');
   const raw={...hit(tag,start,end,vi),comboImplemented:kind!=='BARE'&&(ember||interp!=='PARTICIPLE'),bonusEligible:kind!=='BARE'&&(ember||interp!=='PARTICIPLE')&&valid,validity:valid?'VALID':'RECOVERED',function:fn,interpretation:interp};
   // A WH dependency passing through another infinitive belongs to its
   // deepest open argument. The intermediate verb already has its object.
   const passesGap=extracted(objectGap)&&(r.internalFrame==='frame.svo.to'||linked&&r.internalFrame==='frame.svoc.to'||
    syntax0918&&r.internalFrame==='frame.svoc.bare'||
    registry.syntax0916&&r.internalFrame==='frame.svo.gerund');
    const gapRole=passesGap?null:r.nonfiniteGapRole??(complementGap?'COMPLEMENT':objectGap?(adjectiveObjectGap?'DIRECT_OBJECT':'OBJECT'):null);
   return phrase('NONFINITE_PHRASE',start,end,vi,{issues:issueUnique([...r.issues,...ownIssues]),hits:[...r.chunks.flatMap(c=>c.hits),...(kind==='BARE'?[]:[raw]),...(interp==='PARTICIPLE'&&(!ember||fn==='NOUN_MODIFIER')?[{...hit('MODIFIER.ADJECTIVE',start,end,vi),modifierCardIds:[tok(vi).cardInstanceId],targetCardIds:controller?[tok(controller.head).cardInstanceId]:[]}]:[])],roles:[...(kind==='TO'?[role(start,'INFINITIVE_CONNECTOR')]:[]),...r.chunks.flatMap(c=>c.roles)],children:r.chunks,npRole:fn,nonfinite:{formKind:kind==='TO'?'TO_INFINITIVE':kind,interpretation:interp,function:fn,controllerHead:controller?.head??(adjectiveObjectGap||objectGap?.interrogative?null:objectGap?.head??null),gapRole,antecedentHead:passesGap?null:complementGap?.head??objectGap?.head??null,...(adjectiveObjectGap?{governorHead}:{})},clauseData:r,clauseRole:'NONFINITE',interpretationPriority:(r.interpretationPriority??0)+(adjectiveObjectGap?-1:0)});
  }
  nonfiniteMemo.set(key,out);return out;
 }
 function parseNonfinite(start,end,depth,withTo) {
  if(desert){
   const choices=nonfiniteOptions(start,end,depth,{kind:withTo?'TO':'BARE',function:'OBJECT'});
   if(polished&&withTo)for(const first of [...choices]){
    const k=first.end;
    if(!coord(k)||word(k+1)!=='to')continue;
    for(const second of nonfiniteOptions(k+1,end,depth,{kind:'TO',function:'OBJECT'})){
     choices.push(phrase('NONFINITE_COORDINATION',start,second.end,first.head,{
      issues:[...first.issues,...second.issues],children:[first,second],
      roles:[...first.roles,linkRole(k,'PHRASE'),...second.roles],
      hits:[...first.hits,...second.hits,linkHit('LINK.PHRASE',start,second.end,k,'PHRASE_COORDINATION')],
      connectorIndex:k,linkRole:'PHRASE_COORDINATION'}));
    }
   }
   if(syntax0911&&withTo){
    // Prefer two complete object complements when both have an overt
    // marker. Keep evidence for the good half even if its sibling errs.
    // A shared object still needs the single coordinated VP fallback.
    const pairs=choices.filter(c=>c.kind==='NONFINITE_COORDINATION');
    if(pairs.length)return [...pairs,...choices.filter(c=>c.kind!=='NONFINITE_COORDINATION')];
   }
   return choices;
  }
  if(depth>limits.depth){if(finalGrading){nonfiniteDepthExceeded=true;return [];}const e=new Error('NONFINITE_DEPTH');e.code='ENGINE_LIMIT';throw e;}if(withTo&&word(start)!=='to')return [];
  const vi=start+(withTo?1:0);if(tok(vi)?.lex.pos!=='VERB')return [];
  const base=acceptsBase(vi);
  return predicate(vi,null,end,depth+1,{finite:false}).map(result=>phrase('NONFINITE_CLAUSE',start,end,vi,{issues:[...result.issues,...(base?[]:[issue('INFINITIVE_BASE_REQUIRED',[vi])])],hits:[...result.chunks.flatMap(c=>c.hits),{...hit('CLAUSE.INFINITIVE',start,end,vi),comboImplemented:false}],roles:[...(withTo?[role(start,'INFINITIVE_CONNECTOR')]:[]),...result.chunks.flatMap(c=>c.roles)],children:result.chunks,npRole:'COMPLEMENT'}));
 }
 let contentDepthExceeded=false,nonfiniteDepthExceeded=false;
 function contentObjects(pos,end,depth,bridgeGap=null,requiresThat=false) {
  const marker=word(pos)==='that';
  if(requiresThat&&!marker)return [];
  const out=contentReadings(pos,end,depth,bridgeGap,marker);
  // A demonstrative can start the subject of a bare content clause.
  // Keep the demonstrative NP intact. A later verb error must not cause
  // a second, unwarranted correction to its determiner.
  if(fairGrading&&marker&&!requiresThat&&!bridgeGap&&depth<limits.depth&&
     (finiteCandidate(pos+1)||hasRole(pos+1,'NOUN_HEAD')||hasRole(pos+1,'ADJECTIVE'))){
   for(const c of contentReadings(pos,end,depth,null,false)){
    if(c.issues.every(i=>['SUBJECT_VERB_AGREEMENT','AUXILIARY_FORM_REQUIRED'].includes(i.code))&&
       c.roles.some(r=>r.cardInstanceId===tok(pos).cardInstanceId&&['SUBJECT','DETERMINER'].includes(r.role)))out.push(c);
   }
  }
  return out;
 }
 function contentReadings(pos,end,depth,bridgeGap,marker){
  const start=pos+(marker?1:0),out=[];
  if(grading&&depth>=limits.depth){
   // Signal a limit only at a recognized embedded subject and predicate,
   // never from a token count, a lone connector or a speculative NP.
   if(marker&&end===tokens.length&&parseNP(start,'SUBJECT',{depth}).some(np=>
    !np.issues.length&&np.end<end&&finiteCandidate(np.end)))contentDepthExceeded=true;
   return out;
  }
  const subjectExtraction=finalGrading&&bridgeGap?.marked&&!marker&&finiteCandidate(start);
  for(let stop=start+(subjectExtraction?1:2);stop<=end;stop++){
   const clauses=bridgeGap?parseSimpleRange(start,stop,{depth:depth+1,objectGap:bridgeGap}):parseRange(start,stop,{depth:depth+1});
   // English subject extraction requires a bare content complement. The
   // relative marker is outside this clause, and agreement uses its head.
   if(subjectExtraction)for(const lower of parseSimpleRange(start,stop,{depth:depth+1,subjectGap:bridgeGap})){
    const tree=asClause(lower,start,stop,'CONTENT_OBJECT');
    clauses.push({...lower,tree:{...tree,gapRole:'SUBJECT',antecedentHead:bridgeGap.head}});
   }
   for(const child of clauses){
    // After a complete noun + relative, a fresh pronoun and predicate
    // start the next clause. Don't silently join the pronoun to the NP
    // as the plural subject of a conjectured markerless proposition.
    const subject=child.subject;
    if(fairGrading&&!marker&&subject?.linkRole==='PHRASE_COORDINATION'&&
       subject.children[0].children.some(n=>n.relative)&&hasRole(subject.children[1].head,'NP_SUBJECT'))continue;
    const tree=child.tree??asClause(child,start,stop,'CONTENT_OBJECT');
    out.push(phrase('CONTENT_CLAUSE',pos,stop,child.verbIndex,{
     npRole:'OBJECT',issues:child.issues,hits:[...tree.hits,linkHit('LINK.CLAUSE',pos,stop,marker?pos:null,'CONTENT_CLAUSE')],
     roles:[...(marker?[linkRole(pos,'CLAUSE')]:[]),...tree.roles],children:[tree],
     connectorIndex:marker?pos:undefined,linkRole:'CONTENT_CLAUSE',childClauseRole:'CONTENT_OBJECT',
     ...(desert?{interpretationPriority:child.interpretationPriority??0}:{})
    }));
   }
  }
  return out;
 }
 // Combine only full constituents of a single licensed complement. The
 // agenda advances by their end positions, so an internal NP/VP coordinator
 // remains available to the constituent parser and peers cost no extra depth.
 // The slot admits no incoming extraction. Its readers retain all finite
 // and nonfinite alternatives; their own range/gap caches distinguish them.
 const parallelMemo=new Map();
 function parallelContent(start,end,depth,governor,slot,read){
  const key=JSON.stringify([start,end,depth,governor,slot]);
  if(parallelMemo.has(key))return parallelMemo.get(key);
  const parts=new Map();
  const at=i=>{
   if(!parts.has(i))parts.set(i,[...read(i)]);
   return parts.get(i);
  };
  const out=[...at(start)];
  for(let i=0;i<out.length;i++){
   const left=out[i],k=left.end;
   if(!coord(k)||k+1>=end)continue;
   for(const right of at(k+1)){
    tick();
    out.push(joinContent(left,right));
    if(out.length>limits.candidates){const e=new Error('CONTENT_COORDINATION_LIMIT');e.code='ENGINE_LIMIT';throw e;}
   }
  }
  parallelMemo.set(key,out);
  return out;
 }
 function joinContent(left,right){
  const k=left.end;
  // A mixed argument has a finite child but is not a pair of finite
  // clauses. Each child retains its own nominal and infinitive evidence.
  const finite=!left.question?.nonfinite&&!right.question?.nonfinite&&left.linkRole!=='PHRASE_COORDINATION';
  const level=finite?'CLAUSE':'PHRASE',link=finite?'COORDINATED_CLAUSES':'PHRASE_COORDINATION';
  const connector=phrase('CONNECTOR',k,k+1,k,{roles:[linkRole(k,level)]});
  const issues=issueUnique([...left.issues,...right.issues]);
  return phrase('COORDINATED_CONTENT',left.start,right.end,left.head,{
   children:[left,connector,right],connectorIndex:k,linkRole:link,issues,
   roles:[...left.roles,...connector.roles,...right.roles],
   hits:[...left.hits,...right.hits,...(issues.length?[]:[linkHit('LINK.'+level,left.start,right.end,k,link)])],
   interpretationPriority:(left.interpretationPriority??0)+(right.interpretationPriority??0)
  });
 }
 function extraposedClauses(start,end,depth,adjective,mandative){
  function* read(marker){
   if(word(marker)!=='that')return;
   for(let stop=marker+3;stop<=end;stop++)for(const child of parseRange(marker+1,stop,{depth:depth+1,mandative})){
    yield phrase('EXTRAPOSED_CONTENT',marker,stop,child.verbIndex,{
     issues:child.issues,hits:child.tree.hits,roles:[linkRole(marker,'CLAUSE'),...child.tree.roles],
     children:[child.tree],childClauseRole:'EXTRAPOSED_SUBJECT',
     ...(syntax098&&mandative?{interpretationPriority:child.interpretationPriority??0}:{})
    });
   }
  }
  return syntax098&&mandative?parallelContent(start,end,depth,adjective,'MANDATIVE_THAT',read):read(start);
 }
 function polarClause(start,child,externalRole){
  const tree=child.tree;
  return phrase('NOMINAL_CLAUSE',start,tree.end,child.verbIndex,{
   npRole:'OBJECT',issues:child.issues,hits:tree.hits,roles:[role(start,'NOMINAL_MARKER'),...tree.roles],
   children:[tree],childClauseRole:'NOMINAL',
   nominal:{kind:word(start)==='if'?'NOMINAL_IF':'NOMINAL_WHETHER',externalRole,markerIndex:start}
  });
 }
 function questionContents(start,end,depth,governor,slot){
  const externalRole=slot==='frame.svoo.wh'?'DIRECT_OBJECT':'OBJECT';
  function* read(marker){
   for(let stop=marker+2;stop<=end;stop++){
    for(const {tree} of waterwaysQuestion(marker,stop,depth+1,true)){
     if(!syntax098){yield tree;continue;}
     const q=tree.question;
     const kind=q.nonfinite?'EMBEDDED_WH_INFINITIVE':word(marker)==='whether'?'NOMINAL_WHETHER':'NOMINAL_QUESTION';
     yield {...tree,nominal:{kind,externalRole,markerIndex:marker,gapRole:q.whRole}};
    }
    if(syntax098&&word(marker)==='whether'&&stop>=marker+3){
     for(const child of parseRange(marker+1,stop,{depth:depth+1}))yield polarClause(marker,child,externalRole);
    }
   }
  }
  if(syntax098)return parallelContent(start,end,depth,governor,slot,read);
  // Historical submissions allow at most two same-finiteness WH peers.
  const out=[];
  for(const first of read(start)){
   out.push(first);
   if(!syntax097||!coord(first.end))continue;
   for(const second of read(first.end+1)){
    if(first.question.nonfinite!==second.question.nonfinite)continue;
    tick();out.push(joinContent(first,second));
   }
  }
  return out;
 }
 function predicateSingle(vi,subject,end,depth,{finite=true,activity=false,objectGap=null,nonfiniteKind=null,locationGap=false,inversionSubject=null,complementGap=null,irrealis=false,mandative=false,stranded=null,ellipsisAnchor=null}={}) {
  tick();if(depth>limits.depth||vi>=end)return [];
  const out=[];
  if(classroom&&['can','will'].includes(tok(vi).lex.lemma)&&word(vi+1)==='to'&&tok(vi+2)?.lex.pos==='VERB'){
   selectionError=issue('MODAL_BASE_REQUIRED',[vi,vi+1,vi+2]);
  }
  const chains=time?verbPhrases(tokens,vi,end,{finite,tick,polish061,ember,inversionSubject,waterways,corridor,polished,classroom,linked,preferPast:finite&&pastByAgreement(subject,vi)}):[{start:vi,end:vi+1,lexicalIndex:vi}];
  // Only the head of the selected that-clause can take the plain form.
  // Auxiliary complements still obey the ordinary VP chain and valency.
  // Keep a compatible indicative (including modal and perfect readings).
  // A genuinely uninflected head is needed for BE or singular third person.
  const plain=mandative&&finite&&acceptsBase(vi)&&
   tok(vi).forms.some(f=>['BASE','PRESENT'].includes(f.grammaticalFeatures.tense))&&
   (tok(vi).lex.lemma==='be'||subject?.features.person===3&&subject.features.number==='SINGULAR');
  const agreementIssues=chains.length&&finite&&!plain?agreement(subject,vi,irrealis):[];
  for(const source of chains){
  // A reduced passive starts at the lexical p.p. A bare p.p. is not a
  // finite perfect auxiliary licensing a second participle. The perfect
  // participial adjunct has an independent -ing head (having ...).
  if(syntax0915&&nonfiniteKind==='PP'&&source.lexicalIndex!==vi)continue;
  // A malformed action complement is not a broken BE auxiliary.
  // Have its lexical verb provide the base-form or valency diagnosis.
  if(registry.syntax0921&&tok(vi).lex.lemma==='be'&&source.lexicalIndex===vi+1&&
     source.issues?.length&&actionSubject(subject))continue;
  const chain=plain?{...source,mood:'MANDATIVE',tenseFamily:null,chainWellFormed:!source.issues.length}:source;
  const lexicalIndex=chain.lexicalIndex,verb=tok(lexicalIndex);
  const intervening=chain.interveningAdverbIndices??[];
  const markers=chain.auxiliaries?.filter(a=>a.markerIndex!==undefined).map(a=>a.markerIndex)??[];
  const verbCards=[...(chain.verbIndices??[vi]),...intervening,...markers].sort((a,b)=>a-b);
  const verbNode=phrase('V',vi,chain.end,lexicalIndex,{...(waterways?{cardIndices:verbCards}:{}),roles:(waterways?verbCards:Array.from({length:chain.end-vi},(_,n)=>vi+n)).map(i=>markers.includes(i)?{...role(i,'INFINITIVE_CONNECTOR'),labelKo:chain.futureMarker==='GOING_TO'?'예정 표현 to':'의무 표현 to'}:intervening.includes(i)?role(i,'ADVERB'):({...role(i,finite?'FINITE_VERB':'NONFINITE_VERB'),...(desert&&!finite?{labelKo:ingAt(i)?'-ing형 동사':'비정형 동사구'}:{})})),hits:intervening.map(i=>hit('MODIFIER.ADVERB',i,i+1)),issues:(chain.issues??[]).map(e=>({...issue(e.code,e.indices,e),causeId:e.causeId})),...(time?{verbPhrase:chain}:{})});
  const passive=ember&&(chain.voice==='PASSIVE'||nonfiniteKind==='PP');
  const availableBindings=passive?bindings(verb).flatMap(b=>(b.passiveAlternatives??[]).map(a=>({...b,...a,sourceFrameId:b.frameId}))):bindings(verb,activity&&!finite&&nonfiniteKind==='ING'&&vi===lexicalIndex&&ingAt(vi)),availableFrames=availableBindings.map(b=>b.frameId);
  const postRuns=verb.lex.lemma==='be'?parseAdverbRun(chain.end,'AFTER_BE'):[phrase('ADVERBS',chain.end,chain.end,chain.end)];
  for(const post of postRuns)for(const binding of availableBindings) {
   const internalFrame=binding.frameId,pos=post.end;
   const aspectIssues=sky&&registry.senseById[binding.senseId]?.aspectPolicy?.progressive==='ISSUE'&&chain.aspects?.includes('PROGRESSIVE')?[issue('ASPECT_USAGE',[lexicalIndex])]:[];
   if(pos>end||binding.governedLike&&word(pos)!=='like')continue;
   if(binding.absolute&&(objectGap||stranded||word(pos)==='to'&&usageFor(pos+1,'VERB')))continue;
   // Do not let the intransitive reading turn an unlicensed infinitive
   // into a purpose clause (or a PP with a homographic participle).
   const toVerb=word(pos)==='to'&&tok(pos+1)?.lex.pos==='VERB'&&!availableFrames.includes('frame.svo.to');
   // A content clause may stop immediately before an infinitive.
   // Do not move the governor's unlicensed complement to the matrix verb.
   if(syntax098&&internalFrame==='frame.sv'&&(pos+1<end||syntax0910&&depth>0&&pos===end)&&toVerb&&acceptsBase(pos+1)&&
      availableFrames.includes('frame.svo.gerund'))continue;
   if(classroom&&depth===0&&end===tokens.length&&!objectGap){
    if(internalFrame==='frame.svo.gerund'&&toVerb){
     selectionError=issue('GERUND_REQUIRED',[lexicalIndex,pos,pos+1]);
    }
    if(internalFrame==='frame.svoc.to'&&!availableFrames.includes('frame.svoc.bare')){
     const actor=parseNP(pos,'OBJECT',{depth,allowRelative:false}).find(n=>tok(n.end)?.lex.pos==='VERB');
     if(actor)selectionError=issue('OBJECT_TO_REQUIRED',[lexicalIndex,actor.head,actor.end]);
    }
   }
   if(binding.interrogativeObject&&!objectGap?.interrogative)continue;
   let complements=[];
   const np=(position,role)=>parseNP(position,role,{depth}).filter(n=>n.end<=end);
   if(internalFrame==='frame.sv'||internalFrame==='frame.beLocative')complements=[phrase('EMPTY',pos,pos,vi)];
   const motion=binding.motionComplements?.[tok(pos)?.lex.lemma];
   if(motion&&ingAt(pos)&&!objectGap&&!passive){
    // Manner of travel is neither a progressive auxiliary nor an
    // unrestricted license for -ing objects of intransitive verbs.
    const licensed=n=>n.kind==='NONFINITE_COORDINATION'?n.children.every(licensed):
     n.clauseData.internalFrame==='frame.sv'&&binding.motionComplements[tok(n.head).lex.lemma]===motion;
    for(const manner of nonfiniteOptions(pos,end,depth,{kind:'ING',function:motion,interpretation:'PARTICIPLE',controller:subject})){
     if(licensed(manner))complements.push(manner);
    }
   }
   if(internalFrame==='frame.svc.adj')complements=parseAP(pos,{depth,governor:verb.lex.lemma,...(polish061?{subject}:{})}).map(predicateAP);
   if(polished&&internalFrame==='frame.svc.adj'){
    for(const ap of [...complements]){
     // Tough movement: explicit actor after FOR, missing *object*
     // controlled by the matrix subject. Dummy IT is handled separately.
     const degree=ap.hits.some(h=>h.tag.startsWith('DEGREE.'));
     if(classroom&&subject&&word(ap.end)==='for'&&(tok(ap.head).senses.some(s=>s.subjectObjectInfinitive)||registry.syntax0922&&degree)){
      for(const actor of parseNP(ap.end+1,'PP_OBJECT',{depth,prep:'for',allowPostPP:false,allowRelative:false})){
       if(word(actor.end)!=='to')continue;
       const agent=phrase('INFINITIVE_ACTOR',ap.end,actor.end,actor.head,{issues:actor.issues,roles:[role(ap.end,'PREPOSITION'),...actor.roles],children:[actor]});
       const fn=degree?'DEGREE_COMPLEMENT':'ADJECTIVE_COMPLEMENT';
       const options={kind:'TO',function:fn,controller:actor};
       const extended=merge(ap,agent,{end:actor.end});
       // Bind a real open argument first, ahead of the competing PP + noun
       // modifier. An intransitive or saturated VP needs only a controller.
       const explicit=registry.syntax0922&&degree;
       if(!explicit||word(subject.head)!=='it'){
        for(const n of nonfiniteOptions(actor.end,end,depth,{...options,objectGap:subject,adjectiveObjectGap:true,governorHead:ap.head})){
         const linked=merge(extended,n,{end:n.end});
         if(explicit)linked.interpretationPriority-=2;
         complements.push(linked);
        }
       }
       if(explicit)for(const n of nonfiniteOptions(actor.end,end,depth,options)){
        // Do not use the saturated fallback to reintroduce the same
        // object after a tough adjective (the gap already owns it).
        if(word(subject.head)!=='it'&&registry.toughAdjectives.includes(usageFor(ap.head,'ADJECTIVE')?.lemma)&&
           n.children.some(c=>c.npRole==='OBJECT'))continue;
        const full=merge(extended,n,{end:n.end});
        full.interpretationPriority--;
        complements.push(full);
       }
      }
     }
     if(!['happy','sad'].includes(word(ap.head))||word(ap.end)!=='that')continue;
     for(const clause of markedClauses(ap.end,end,depth,'ADJECTIVE_COMPLEMENT'))complements.push(merge(ap,clause,{end:clause.end}));
    }
   }
   if(library&&finite&&verb.lex.lemma==='be'&&internalFrame==='frame.svc.adj'&&subject?.end===subject?.start+1&&word(subject.head)==='it'){
    for(const ap of [...complements]){
     const allowed=(registry.extrapositionPredicates??EXTRAPOSITION_PREDICATES)[tok(ap.head)?.lex.lemma]??[];
     if(ap.children.some(n=>n.nonfinite))continue;
     if(registry.extrapositionPredicates&&allowed.includes(word(ap.end)?.toUpperCase()+'_TO'))for(const actor of parseNP(ap.end+1,'PP_OBJECT',{depth,prep:word(ap.end),allowPostPP:false,allowRelative:false})){
      if(word(actor.end)!=='to')continue;
      for(const n of nonfiniteOptions(actor.end,end,depth,{kind:'TO',function:'SUBJECT',controller:actor})){
       const actorPhrase=phrase('INFINITIVE_ACTOR',ap.end,actor.end,actor.head,{issues:actor.issues,roles:[role(ap.end,'PREPOSITION'),...actor.roles],children:[actor]});
       complements.push({...merge(merge(ap,actorPhrase,{end:actor.end}),n,{end:n.end}),interpretationPriority:-1,nominal:{kind:'EXTRAPOSED_SUBJECT_TO',externalRole:'SUBJECT',dummyIndex:subject.head,finiteIndex:vi,contentStart:ap.end,actorMarkerIndex:ap.end,actorHead:actor.head,actorRange:[actor.start,actor.end],actorRelation:word(ap.end)==='of'?'EVALUATION_TARGET':'SEMANTIC_SUBJECT',adjectiveIndex:ap.head}});
      }
     }
     if(allowed.includes('TO')&&word(ap.end)==='to')for(const n of nonfiniteOptions(ap.end,end,depth,{kind:'TO',function:'SUBJECT'}))complements.push({...merge(ap,n,{end:n.end}),...(registry.extrapositionPredicates?{interpretationPriority:-1}:{}),nominal:{kind:'EXTRAPOSED_SUBJECT_TO',externalRole:'SUBJECT',dummyIndex:subject.head,finiteIndex:vi,contentStart:ap.end}});
     const mandativeThat=syntax097&&registry.mandativePredicates.includes(tok(ap.head)?.lex.lemma);
     if(allowed.includes('THAT')&&word(ap.end)==='that')for(const n of extraposedClauses(ap.end,end,depth,ap.head,mandativeThat)){
      const childPriority=mandativeThat?n.interpretationPriority??n.children[0].interpretationPriority??0:0;
      complements.push({...merge(ap,n,{end:n.end}),...(r2?{interpretationPriority:childPriority-2}:{}),nominal:{kind:'EXTRAPOSED_SUBJECT_THAT',externalRole:'SUBJECT',dummyIndex:subject.head,finiteIndex:vi,contentStart:ap.end}});
     }
    }
   }
   if(internalFrame==='frame.svc.np'||internalFrame==='frame.svo')complements=np(pos,internalFrame==='frame.svo'?'OBJECT':'COMPLEMENT');
   // A linking BE can identify a problem or a goal with an activity.
   // Do not reinterpret a person as the event, or license it after BECOME.
   if(registry.syntax0916&&internalFrame==='frame.svc.np'&&verb.lex.lemma==='be'&&subject&&!personalSubject(subject))
    complements.push(...activities(pos,end,depth,'SUBJECT_COMPLEMENT',{actor:true,pronounOnly:true}));
   if(registry.syntax0921&&internalFrame==='frame.svc.np'&&verb.lex.lemma==='be'&&tok(pos)?.lex.pos==='VERB'){
    const controller=actionSubject(subject);
    if(controller)complements.push(...nonfiniteOptions(pos,end,depth,{kind:'BARE',function:'SUBJECT_COMPLEMENT',controller})
     .map(n=>({...n,npRole:'COMPLEMENT'})));
   }
   if(grading&&internalFrame==='frame.svo'&&registry.institutionalObjects[word(pos)]?.includes(verb.lex.lemma)){
    complements=complements.map(c=>c.head===pos&&c.end===pos+1?
     {...c,issues:c.issues.filter(i=>i.code!=='DETERMINER_REQUIRED')}:c);
   }
   // Keep a rejection witness for an occupied object slot. An independently
   // valid interpretation (e.g. a ditransitive with a recipient) still wins.
   if(classroom&&objectGap&&internalFrame==='frame.svo'&&end===tokens.length&&
      objectGap.start<vi&&objectGap.head!==null&&!passive){
    const overt=complements.find(c=>c.end===end&&!c.issues.length);
    if(overt)duplicateObject=[tok(objectGap.head).cardInstanceId,tok(lexicalIndex).cardInstanceId,...cardIds(overt.start,overt.end)];
   }
   if(polished&&internalFrame==='frame.svo'&&!objectGap&&depth<limits.depth){
    for(const object of [...complements]){
     const quantifier=object.hits.some(h=>h.tag==='QUANTIFIER.MORE'&&h.markerCardIds.includes(tok(pos).cardInstanceId));
     const more=quantifier?pos:object.end,than=quantifier?object.end:more+1;
     if(word(more)!=='more'||word(than)!=='than'||than+1>=end)continue;
     for(const standard of [...np(than+1,'OBJECT'),...comparativeEllipses(than+1,depth,'do')]){
      const markerCardIds=[tok(more).cardInstanceId,tok(than).cardInstanceId],head=quantifier?object.head:more;
      const comparison=phrase('COMPARISON_STANDARD',object.end,standard.end,than,{
       roles:[...(quantifier?[]:[{...role(more,'COMPARISON_MARKER'),labelKo:'비교 표지'}]),
        {...role(than,'COMPARISON_STANDARD'),labelKo:'비교 기준 연결'},...standard.roles],
       issues:standard.issues,children:[standard],hits:[...standard.hits,{
        ...hit('COMPARISON.COMPARATIVE',more,standard.end,head),markerCardIds,
        comparisonHeadCardId:tok(head).cardInstanceId,bonusEligible:!object.issues.length&&!standard.issues.length,comboImplemented:true}]});
      complements.push(merge(object,comparison,{end:standard.end}));
     }
    }
   }
   const beneficiary=grading&&word(pos)==='for'&&verb.lex.lemma==='be';
   if(beta&&internalFrame==='frame.svc.np'&&(beneficiary||((binding.governedLike||verb.lex.lemma==='be')&&word(pos)==='like'))&&ppStart(pos)){
    complements=parsePP(pos,{depth}).filter(p=>p.end<=end).map(p=>({...p,npRole:'COMPLEMENT',interpretationPriority:-2}));
    if(binding.governedLike&&depth<limits.depth-1){
     // Conversational complement of a licensed sense. A subject and a
     // complete, finite predicate must both be present in the child.
     for(const child of parseRange(pos+1,end,{depth:depth+1})){
      if(!child.subject||child.mood==='IMPERATIVE')continue;
      complements.push(phrase('NOMINAL_CLAUSE',pos,end,pos,{npRole:'COMPLEMENT',
       nominal:{kind:'LIKE_CLAUSE',externalRole:'COMPLEMENT',markerIndex:pos},
       roles:[role(pos,'CLAUSE_MARKER'),...child.tree.roles],children:[child.tree],
       childClauseRole:'NOMINAL',issues:child.issues,hits:child.tree.hits,interpretationPriority:-1}));
     }
     if(verb.lex.lemma==='feel'&&word(pos+1)==='to'&&tok(pos+2)?.lex.pos==='VERB'&&end===tokens.length)
      selectionError=issue('GERUND_REQUIRED',[pos+1,pos+2]);
    }
   }else if(binding.governedLike&&!beta){
    complements=np(pos+1,'PP_OBJECT').map(object=>phrase('PP',pos,object.end,pos,{
     npRole:'COMPLEMENT',preposition:'like',children:[object],issues:object.issues,
     hits:[...object.hits,hit('PHRASE.PP',pos,object.end)],
     roles:[role(pos,'PREPOSITION'),...object.roles]}));
   }
   if(polished&&internalFrame==='frame.svc.np'&&verb.lex.lemma==='be'){
    complements.push(...markedClauses(pos,end,depth,'COMPLEMENT'));
    if(classroom&&subject&&word(subject.head)==='it'&&word(pos)==='time'){
     // The infinitive in impersonal TIME is complete in its own right.
     // TIME does not supply its object or a missing gift in an SVOO frame.
     complements=complements.filter(n=>n.head!==pos||!n.children.some(c=>c.nonfinite));
     // Predicative time can take a FOR phrase, a TO complement, or both.
     // The allowance belongs to this predication, not all singular nouns.
     for(const n of np(pos,'COMPLEMENT')){
      if(n.head!==pos||n.kind!=='NP'||n.children.some(c=>c.nonfinite))continue;
      const bareHeads=[tok(pos).cardInstanceId];
      const event=n.children.find(p=>p.preposition==='for')?.children[0];
      if(event&&word(event.head)==='school')bareHeads.push(tok(event.head).cardInstanceId);
      const temporal={...n,issues:n.issues.filter(i=>i.code!=='DETERMINER_REQUIRED'||!bareHeads.includes(i.cardIds[0]))};
      if(n.end>pos+1&&word(pos+1)==='for')complements.push(temporal);
      if(word(n.end)==='to')for(const inf of nonfiniteOptions(n.end,end,depth,{kind:'TO',function:'NOUN_MODIFIER',controller:n.children.at(-1)?.children.at(0)})){
       complements.push({...merge(temporal,inf,{end:inf.end}),interpretationPriority:-1});
      }
     }
    }
    if(word(pos)==='what')for(const child of waterwaysQuestion(pos,end,depth+1,true)){
     complements.push({...child.tree,npRole:'COMPLEMENT',nominal:{kind:'NOMINAL_QUESTION',externalRole:'COMPLEMENT',markerIndex:pos}});
    }
   }
   // The content clause can receive a WH object through an attested bridge
   // sense. Do not forward it through relatives, coordination or adjuncts.
   const bridge=linked&&extracted(objectGap)&&internalFrame==='frame.svo.content'&&registry.clauseBridgeSenses.includes(binding.senseId);
   if(sky&&(!objectGap||bridge)&&internalFrame==='frame.svo.content'&&(!binding.requiresThat||word(pos)==='that')){
    complements=contentObjects(pos,end,depth,bridge?objectGap:null,binding.requiresThat);
    if(grading&&word(pos)!=='that'&&availableBindings.some(b=>b.construction==='PERCEPTION')){
     // An ambiguous bare object + verb with a perception predicate retains
     // the established object-complement reading; no unearned finite link.
     complements=complements.map(c=>({...c,interpretationPriority:c.interpretationPriority+3}));
    }
   }
   if(classroom&&internalFrame==='frame.svo.content'&&word(pos)==='that'){
    // Parallel content clauses occupy a single object slot. The coordinator
    // belongs to that argument and both clauses need a finite predicate.
    for(const first of [...complements]){
     const k=first.end;
     if(!coord(k)||word(k+1)!=='that')continue;
     for(const clause of markedClauses(k+1,end,depth,'OBJECT')){
      const second={...clause,kind:'CONTENT_CLAUSE',connectorIndex:k+1,linkRole:'CONTENT_CLAUSE',childClauseRole:'CONTENT_OBJECT',
       roles:[linkRole(k+1,'CLAUSE'),...clause.roles.slice(1)]};
      const connector=phrase('CONNECTOR',k,k+1,k,{roles:[linkRole(k,'CLAUSE')]});
      complements.push(phrase('COORDINATED_CONTENT',pos,second.end,first.head,{
       npRole:'OBJECT',issues:issueUnique([...first.issues,...second.issues]),children:[first,connector,second],
       hits:[...first.hits,...second.hits,linkHit('LINK.CLAUSE',k+1,second.end,k+1,'CONTENT_CLAUSE')],
       roles:[...first.roles,...connector.roles,...second.roles],connectorIndex:k,childClauseRole:'CONTENT_OBJECT',
      }));
     }
    }
   }
   if(waterways&&!objectGap&&['frame.svo.wh','frame.svoo.wh'].includes(internalFrame)){
    const ios=internalFrame==='frame.svoo.wh'?np(pos,'INDIRECT_OBJECT'):[null];complements=[];
    for(const io of ios)for(const q of questionContents(io?.end??pos,end,depth,lexicalIndex,internalFrame)){
     complements.push(phrase(io?'OBJECTS':'QUESTION_CONTENT',pos,q.end,q.head,{
      npRole:'OBJECT',issues:[...(io?.issues??[]),...q.issues],hits:[...(io?.hits??[]),...q.hits],
      roles:[...(io?.roles??[]),...q.roles],children:[...(io?[io]:[]),q],
      ...(io?{indirectObject:io,directObject:q}:{}),childClauseRole:'EMBEDDED_QUESTION',
      interpretationPriority:q.interpretationPriority??0}));
    }
   }
   if(library&&!objectGap&&['frame.svo.wh','frame.svoo.wh'].includes(internalFrame)){
    const ios=internalFrame==='frame.svoo.wh'?np(pos,'INDIRECT_OBJECT'):[null];
    for(const io of ios){const start=io?.end??pos;if((syntax098||word(start)!=='whether')&&!(corridor&&word(start)==='if'))continue;
     for(let ce=start+3;ce<=end;ce++)for(const child of parseRange(start+1,ce,{depth:depth+1})){
      const n=polarClause(start,child,io?'DIRECT_OBJECT':'OBJECT');
      complements.push(io?phrase('OBJECTS',pos,ce,n.head,{issues:[...io.issues,...n.issues],hits:[...io.hits,...n.hits],roles:[...io.roles,...n.roles],children:[io,n],indirectObject:io,directObject:n}):n);
     }
    }
   }
   if(objectGap&&!bridge)complements=internalFrame==='frame.svo' ?[phrase('GAP',pos,pos,vi,{gapRole:'OBJECT',antecedentHead:objectGap.head})]:[];
   // A relative object may be the missing argument of a lower verb
   // selected by an activity-taking predicate. Do not pass the gap to
   // patient-control frames (needs washing) or to an already filled slot.
   const relativeActivity=registry.syntax0916&&objectGap?.relativeGap&&objectGap.end<=vi&&
    internalFrame==='frame.svo.gerund'&&!binding.nonfiniteObjectGap&&!binding.gerundActor;
   if(beta&&objectGap?.interrogative||relativeActivity){
    const insidePP=binding.governedLike&&verb.lex.lemma==='feel'&&ppStart(pos);
    const gerund=insidePP?pos+1:pos;
    if((insidePP||internalFrame==='frame.svo.gerund')&&startsGerund(gerund)){
     const args=nonfiniteOptions(gerund,end,depth,{kind:'ING',function:insidePP?'PREPOSITION_OBJECT':'OBJECT',objectGap})
      .filter(n=>!relativeActivity||ownsSingleGap(n,objectGap.head));
     complements=args.map(n=>insidePP?phrase('PP',pos,n.end,pos,{npRole:'COMPLEMENT',preposition:word(pos),children:[n],
      issues:n.issues,hits:[...n.hits,hit('PHRASE.PP',pos,n.end)],roles:[role(pos,'PREPOSITION'),...n.roles],interpretationPriority:-3}):
      {...n,npRole:'OBJECT',interpretationPriority:-3});
    }
   }
   if(classroom&&extracted(objectGap)&&internalFrame==='frame.svo.to'&&word(pos)==='to'){
    // Pass the WH dependency down only licensed infinitival complements.
    // It is consumed by one open slot (object or predicative complement).
    const gap=tok(pos+1)?.lex.lemma==='be'?{complementGap:objectGap}:{objectGap};
    complements=nonfiniteOptions(pos,end,depth,{kind:'TO',function:'OBJECT',controller:subject,...gap})
     .map(n=>({...n,npRole:'OBJECT',interpretationPriority:-2}));
   }
   if(desert&&objectGap&&internalFrame==='frame.svoo')complements=np(pos,'INDIRECT_OBJECT').filter(io=>!waterways||!['it','this','that'].includes(word(io.head))).map(io=>phrase('OBJECTS',io.start,io.end,io.head,{issues:io.issues,hits:io.hits,roles:io.roles,children:[io],indirectObject:io,gapRole:'DIRECT_OBJECT',antecedentHead:objectGap.head}));
   if(syntax095&&nonfiniteKind==='TO'&&objectGap?.interrogative&&binding.dativePreposition){
    // In WH + to V + NP + recipient PP the NP is the theme. Closing the
    // clause before the PP, or attaching it to the NP, cannot turn that NP
    // into an indirect object and leave a second gap for WH.
    complements=complements.filter(({indirectObject:io})=>
     word(io.end)!==binding.dativePreposition&&!io.children.some(n=>n.preposition===binding.dativePreposition));
   }
   if(!objectGap&&internalFrame==='frame.svoo')complements=np(pos,'INDIRECT_OBJECT').flatMap(io=>np(io.end,'DIRECT_OBJECT').map(object=>phrase('OBJECTS',io.start,object.end,io.head,{issues:[...io.issues,...object.issues],hits:[...io.hits,...object.hits],roles:[...io.roles,...object.roles],children:[io,object],indirectObject:io,directObject:object,...(desert?{interpretationPriority:(io.interpretationPriority??0)+(object.interpretationPriority??0)}:{})})));
   if(grading&&binding.recipientContent&&!objectGap&&depth<limits.depth){
    for(const io of np(pos,'INDIRECT_OBJECT')){
     if(['it','this','that'].includes(word(io.head)))continue;
     for(const content of contentObjects(io.end,end,depth,null,binding.requiresThat)){
      const directObject={...content,npRole:'DIRECT_OBJECT',
       nominal:{kind:'NOMINAL_THAT',externalRole:'DIRECT_OBJECT',markerIndex:content.connectorIndex??null}};
      complements.push(phrase('OBJECTS',pos,content.end,io.head,{
       indirectObject:io,directObject,children:[io,directObject],
       issues:[...io.issues,...content.issues],roles:[...io.roles,...content.roles],hits:[...io.hits,...content.hits],
       // Saturated content takes precedence over post-modifying the recipient.
       interpretationPriority:content.interpretationPriority-3
      }));
     }
    }
   }
   // Only a licensed object-control complement can pass a direct
   // dependency through a separate, overt actor. Never pass a tough gap.
   const throughActor=linked&&(internalFrame==='frame.svoc.to'||syntax0918&&internalFrame==='frame.svoc.bare')&&
    (objectGap?.interrogative||fairGrading&&objectGap?.relativeGap&&objectGap.end<=vi);
   if(binding.audience){
    // Read-aloud takes a listener. A book or story already supplied as the
    // object cannot stand in for a recipient to free an extra WH gap.
    complements=complements.filter(c=>{
     const h=c.indirectObject.head;
     // In a tough construction a matching third-person object pronoun
     // resumes the subject. It is not evidence for an extra listener.
     const listener=c.indirectObject.features;
     if(objectGap?.adjectiveObjectGap&&hasRole(h,'NP_OBJECT')&&listener?.person===3&&
        listener.number===objectGap.features?.number)return false;
     return hasRole(h,'NP_OBJECT')||tok(h).senses.some(s=>['PERSON','ANIMAL'].includes(s.referent))||
      registry.audienceNouns.includes(tok(h).lex.lemma);
    });
   }
   if(binding.durationOnly){
    // Elapsed time has a restricted experiencer and duration complement.
    complements=subject&&word(subject.head)==='it'&&(!syntax095||subject.end===subject.start+1)?
     complements.filter(c=>syntax095?elapsedTime(c):
      c.directObject&&word(c.directObject.head)==='time'&&hasRole(c.indirectObject.head,'NP_OBJECT'))
      .map(c=>({...c,interpretationPriority:-2})):[];
   }
   // An extracted object can still have an overt adjective predicate.
   // The relative/WH antecedent fills O once; parse only the AP at the gap.
   const adjectivalGap=registry.syntax0916&&extracted(objectGap)&&!passive&&
    internalFrame==='frame.svoc.adj'&&objectGap.end<=vi;
   if(learning&&internalFrame.startsWith('frame.svoc.')&&(!objectGap||throughActor||adjectivalGap)){
    const objects=adjectivalGap?
     [phrase('GAP',pos,pos,objectGap.head,{gapRole:'OBJECT',antecedentHead:objectGap.head})]:
     np(pos,'OBJECT');
    if(binding.activityObject&&!passive&&!adjectivalGap){
     // Reserve at least one card for the outer predicate. The same
     // lower VP can also occur as the subject of a finite content clause.
     const activitiesHere=[...activities(pos,end-1,depth,'OBJECT'),
      ...activities(pos,end-1,depth,'OBJECT',{actor:true,pronounOnly:true})];
     // Prefer the whole licensed AP (including degree or stance adverbs)
     // to a clipped AP when both readings consume the entire sentence.
     if(internalFrame==='frame.svoc.adj')activitiesHere.sort((a,b)=>a.end-b.end);
     objects.push(...coordinatedObjects(pos,end-1,depth,objects,activitiesHere,{actor:true,pronounOnly:true}));
     objects.push(...activitiesHere);
     if(depth===0&&end===tokens.length&&internalFrame==='frame.svoc.adj'){
      const complete=activitiesHere.find(n=>!n.issues.length&&n.end===end-1&&tok(n.end).lex.lemma==='be');
      if(complete)incompleteActivity=complete;
     }
    }
    complements=objects.flatMap(object=>{
    const kind=internalFrame.split('.').at(-1);
    if(binding.rolePreposition){
     if(word(object.end)!==binding.rolePreposition)return [];
     return np(object.end+1,'COMPLEMENT').filter(n=>usageFor(n.head,'NOUN')).map(n=>wrap({
      ...n,start:object.end,roles:[role(object.end,'PREPOSITION'),...n.roles]}));
    }
    const cs=kind==='adj'?parseAP(object.end,{depth,...(registry.syntax0922?{subject:object}:{})}):kind==='np'?np(object.end,'COMPLEMENT'):desert?nonfiniteOptions(object.end,end,depth,{kind:kind==='to'?'TO':kind==='ing'?'ING':kind==='pp'?'PP':'BARE',function:'OBJECT_COMPLEMENT',controller:object,...(throughActor?{objectGap}:{}),...(ember&&['ing','pp'].includes(kind)?{interpretation:'PARTICIPLE'}:{})}):parseNonfinite(object.end,end,depth,kind==='to');
    if(registry.syntax0922&&kind==='adj'){
     for(const ap of cs){
      // Prefer the selected adjectival sense only in a licensed OC frame.
      const chosen=registry.formById[tok(ap.head).selectionId];
      if(registry.lexemeById[chosen?.lexemeId]?.pos==='ADJECTIVE'&&usageFor(ap.head,'ADVERB'))
       ap.interpretationPriority=(ap.interpretationPriority??0)-1;
      if(ap.children.some(n=>n.nonfinite?.function==='ADJECTIVE_COMPLEMENT'))
       ap.interpretationPriority=(ap.interpretationPriority??0)-2;
     }
    }
    // The lower predicate must actually license the gap. In a chain of
    // infinitives only the innermost open argument owns the antecedent.
    const linkedComplements=throughActor&&fairGrading&&objectGap.relativeGap?cs.filter(c=>{
     let owners=0;
     const visit=n=>{
      if(n.nonfinite?.antecedentHead===objectGap.head&&n.nonfinite.gapRole==='OBJECT')owners++;
      for(const child of n.children??[])visit(child);
     };
     visit(c);
     return owners===1;
    }):cs;
    // The whole nonfinite phrase is OC; its lexical head remains its own predicate.
    if(kind==='np'&&binding.activityObject&&eachHead(object,personHead)){
     // A participant cannot be identified with a following activity.
     // Keep the separately licensed bare predicate or participle instead.
     const activity=n=>n.linkRole==='PHRASE_COORDINATION'?n.children.some(activity):
      n.children.some(child=>child.nonfinite?.interpretation==='GERUND');
     return linkedComplements.filter(c=>!activity(c)).map(wrap);
    }
    if(kind==='np'&&binding.activityObject&&(object.activityNominal||object.nonfinite?.interpretation==='GERUND')){
     // Only a predicative description can classify the activity.
     // Never split off the embedded participant to fill a missing OC.
     return linkedComplements.filter(c=>nounHas(c.head,s=>s.describesActivity)).map(wrap);
    }
    return linkedComplements.map(wrap);
    function wrap(c){const complement={...c,npRole:desert?'OBJECT_COMPLEMENT':'COMPLEMENT',roles:desert&&(c.nonfinite||syntax0917&&c.kind==='NONFINITE_COORDINATION')?c.roles:c.roles.map(r=>r.cardInstanceId===tok(c.head)?.cardInstanceId?role(c.head,'COMPLEMENT'):r)};return phrase('OBJECT_COMPLEMENT',pos,c.end,object.head,{issues:[...object.issues,...c.issues],hits:[...object.hits,...c.hits],roles:[...object.roles,...complement.roles],children:[object,complement],object,complement,...(desert?{interpretationPriority:(object.interpretationPriority??0)+(c.interpretationPriority??0)+(ember&&['ing','pp'].includes(kind)?-1:0)}:{})});}
    });
   }
   if(ember&&!(linked&&objectGap)&&internalFrame.startsWith('frame.svc.')&&['to','ing','pp'].includes(internalFrame.split('.').at(-1))){const kind=internalFrame.split('.').at(-1).toUpperCase();complements=nonfiniteOptions(pos,end,depth,{kind,function:'SUBJECT_COMPLEMENT',controller:subject,...(kind!=='TO'?{interpretation:'PARTICIPLE'}:{})}).map(c=>({...c,npRole:'COMPLEMENT'}));}
   if(learning&&!objectGap&&['frame.svo.to','frame.svo.bare'].includes(internalFrame))complements=parseNonfinite(pos,end,depth,internalFrame==='frame.svo.to').map(c=>({...c,npRole:'OBJECT'}));
   if(desert&&!objectGap&&internalFrame==='frame.svo.gerund'){
    if(registry.syntax0916&&binding.gerundActor){
     complements=activities(pos,end,depth,'OBJECT',{actor:true});
    }else if(binding.gerundActor){
     // An explicit object-case actor belongs to the gerund object itself,
     // unlike a state predicated of the matrix object (want/picture).
     complements=np(pos,'OBJECT').flatMap(actor=>nonfiniteOptions(actor.end,end,depth,{
      kind:'ING',function:'OBJECT',controller:actor
     }).map(n=>phrase('NP',pos,n.end,n.head,{npRole:'OBJECT',children:[actor,n],
      issues:[...actor.issues,...n.issues],roles:[...actor.roles,...n.roles],
      hits:[...actor.hits,...n.hits],interpretationPriority:-1})));
    }else complements=nonfiniteOptions(pos,end,depth,{kind:'ING',function:'OBJECT',...(binding.nonfiniteObjectGap?{objectGap:subject??{head:vi}}:{})}).map(c=>({...c,npRole:'OBJECT'}));
    if(registry.syntax0916&&!binding.gerundActor&&!binding.nonfiniteObjectGap&&!passive&&
       availableBindings.some(b=>b.frameId==='frame.svo'&&!b.objectClass&&!b.objectLexeme&&!b.requiredPreposition)){
     const actors=availableBindings.some(b=>b.gerundActor)?{actor:true}:null;
     complements.push(...coordinatedObjects(pos,end,depth,null,complements,actors));
    }
   }
   if(complementGap){
    const target=complementGap.frontedAdjective?'frame.svc.adj':'frame.svc.np';
    complements=internalFrame===target&&!(beta&&word(pos)==='like'&&!stranded)?[phrase('GAP',pos,pos,complementGap.head,{gapRole:'COMPLEMENT'})]:[];
   }
   if(grading){
    const wh=objectGap??complementGap;
    // Pass a dependency through a licensed clausal or infinitival object.
    // The lower linking verb consumes the preposition and its one WH gap.
    if(extracted(wh)&&internalFrame==='frame.svc.np'&&(binding.governedLike||verb.lex.lemma==='be')&&
       word(pos)==='like'&&ppStart(pos)&&pos===end-1){
     complements=[{...openPP(pos,wh),npRole:'COMPLEMENT',interpretationPriority:-3}];
    }
    if(finalGrading&&extracted(objectGap)&&internalFrame==='frame.sv'&&pos===end-1&&ppStart(pos)&&
       (binding.requiredPreposition===word(pos)||registry.gapPrepositions[verb.lex.lemma]===word(pos))){
     complements=[openPP(pos,objectGap)];
    }
    if(!wh&&internalFrame==='frame.sv'){
     for(const expression of registry.mannerExpressions[verb.lex.lemma]??[]){
      if(expression.every((w,i)=>word(pos+i)===w))complements.push(phrase('MANNER',pos,pos+expression.length,pos,{
       roles:expression.map((_,i)=>({...role(pos+i,'ADVERB'),labelKo:'방식 표현'}))
      }));
     }
    }
    if(ellipsisAnchor!==null&&internalFrame==='frame.svo.to'&&word(pos)==='to'&&pos===end-1&&registry.ellipsisVerbs.includes(verb.lex.lemma)){
     complements.push(phrase('VP_ELLIPSIS',pos,end,pos,{npRole:'OBJECT',gapRole:'PREDICATE',antecedentHead:ellipsisAnchor,roles:[role(pos,'INFINITIVE_CONNECTOR')]}));
    }
   }
   if(syntax0910&&verb.lex.lemma==='be'&&!objectGap&&!complementGap){
    if(internalFrame==='frame.svc.np'&&isDegree(pos)&&word(pos+1)==='like'){
     for(const pp of parsePP(pos+1,{depth}))
      complements.push(merge(advPhrase(pos),pp,{end:pp.end,npRole:'COMPLEMENT'}));
    }
    if(['frame.svc.adj','frame.svc.np'].includes(internalFrame))
     complements.push(...complements.flatMap(c=>joinPredicates(c,depth,subject,end)));
   }
   for(const complement of complements) {
    if(complement.end>end)continue;
    if(syntax0915&&!passive){
     if(!licensesTransfer(binding,complement))continue;
     // A verb-selected TO predicate must not disappear into the object
     // NP or into an adjunct as a free directional PP with a gerund.
     if(internalFrame==='frame.svo'&&(availableFrames.includes('frame.svoc.to')||
        availableBindings.some(b=>b.construction==='PERCEPTION'))&&personHead(complement)&&
        (word(complement.end)==='to'&&startsGerund(complement.end+1)||
         complement.children.some(n=>n.preposition==='to'&&startsGerund(n.start+1))))continue;
     if(binding.objectClass&&!eachHead(objectGap??complement,n=>nounHas(n.head,s=>s.objectClass===binding.objectClass)))continue;
     if(binding.resultIdentity&&complement.children?.some(n=>n.nonfinite?.interpretation==='GERUND')&&
        !nounHas(subject?.head,s=>s.semanticTags?.includes('ACTIVITY_NAME')))continue;
     if(binding.resultState&&!tok(complement.head)?.senses.some(s=>s.resultState))continue;
     if(binding.roleNoun&&(!personalSubject(subject)||subject.features.number!==complement.features.number||
        !eachHead(complement,n=>nounHas(n.head,s=>s.referent==='PERSON'))))continue;
     if(binding.stativePredicate&&tok(complement.complement.head)?.lex.lemma!=='be')continue;
    }
    // A recipient PP cannot be absorbed by the first object to license
    // yet another argument in the double-object construction.
    if(syntax0910&&internalFrame==='frame.svoo'&&binding.dativePreposition&&
       recipients(complement.indirectObject,binding.dativePreposition))continue;
    if(syntax0910&&internalFrame.startsWith('frame.svc.')&&personalSubject(subject)){
     // BE + -ing with a personal subject needs a complete progressive VP.
     // An implied object licensed only in an activity cannot complete it.
     if(verb.lex.lemma==='be'&&complement.children?.some(c=>
       c.nonfinite?.interpretation==='GERUND'&&c.clauseData?.gerundOnly))continue;
     // A bare action after a personal subject is not a job title. Also
     // exclude the fallback that turns the passive into an NP modifier.
     if(nominalAction(complement)&&(verb.lex.lemma==='be'||passive&&
        binding.sourceFrameId==='frame.svoc.np'&&availableFrames.includes('frame.svc.to')))continue;
     if(verb.lex.lemma==='be'&&complement.kind==='NP'&&bareAction(complement.head)&&
        ppAt(pos)&&bindings(tok(pos)).some(b=>b.construction==='CAUSATIVE')&&
        complement.children.some(c=>c.head===pos&&c.hits.some(h=>h.tag==='PARTICIPLE.PAST')))continue;
    }
    if(syntax0910&&!passive&&['frame.svo','frame.svoc.adj'].includes(internalFrame)&&
       availableFrames.some(f=>f==='frame.svo.to'||f==='frame.svo.gerund')){
     const object=complement.object??complement;
     if(bareNominal(object)&&effort(object.head+1))continue;
    }
    // A dual-use base after an explicit actor may otherwise be swallowed
    // by two free PPs, bypassing the licensed adjective + actor relation.
    if(r2&&finite&&internalFrame==='frame.svc.adj'&&word(subject?.head)==='it'&&
       word(complement.end)==='of'&&hasRole(complement.end+1,'NP_OBJECT')&&
       word(complement.end+2)==='to'&&tok(complement.end+3)?.lex.pos==='VERB'&&acceptsBase(complement.end+3))continue;
    if(binding.objectLexeme){
     const head=objectGap??complement;
     if(!['NP','GAP'].includes(complement.kind)||usageFor(head.head,'NOUN')?.id!==binding.objectLexeme||
        head.nominal||head.kind!=='NP'||head.children.some(ch=>ch.kind==='CONNECTOR'))continue;
    }
    if(classroom&&extracted(objectGap)&&internalFrame==='frame.svo'&&
       availableFrames.includes('frame.svo.to')&&word(pos)==='to'&&tok(pos+1)?.lex.pos==='VERB')continue;
    if(finalGrading&&internalFrame==='frame.svoc.to'){
     // An overt pronoun cannot fill an already extracted LIKE object.
     // Avoid silently closing the relative before its selected infinitive.
     const rel=complement.object?.children.at(-1),pp=complement.complement?.clauseData?.complement;
     if(rel?.relative?.objectRole==='DIRECT_OBJECT'&&rel.end===rel.head+1&&
        bindings(tok(rel.head)).some(b=>b.frameId==='frame.svo.to')&&pp?.preposition==='like'&&
        pp.children.some(n=>hasRole(n.head,'NP_OBJECT'))){
      continue;
     }
    }
    if(polished&&!passive&&!objectGap){
     // Do not reinterpret an incomplete recipient as a gift, or an active
     // causative as a purpose PP / nominal TO predicate.
     const firstObject=complement.indirectObject??complement.object??complement;
     const head=firstObject.head;
     const recipient=hasRole(head,'NP_OBJECT')&&!['it','this','that'].includes(word(head));
     // A purpose clause cannot supply the missing theme of a transfer.
     if(syntax0910&&verb.lex.lemma==='give'&&internalFrame==='frame.svo'&&
        personHead(firstObject)&&word(head+1)==='to'&&usageFor(head+2,'VERB')&&head+2<end){
      if(depth===0&&end===tokens.length)missingArgument='RECIPIENT_THEME_REQUIRED';
      continue;
     }
     if(verb.lex.lemma==='give'&&internalFrame==='frame.svo'&&complement.end===end&&
        (recipient&&complement.end===pos+1||syntax0910&&eachHead(complement,personHead)&&
         !complement.issues.length&&complement.end===head+1)){
      if(depth===0&&end===tokens.length)missingArgument='RECIPIENT_THEME_REQUIRED';
      continue;
     }
     if(word(head+1)==='to'&&tok(head+2)?.lex.pos==='VERB'&&head+2<end){
      if(verb.lex.lemma==='make'&&(recipient||tok(head)?.senses.some(s=>s.referent==='PERSON'))){
       if(depth===0&&end===tokens.length)missingArgument='CAUSATIVE_BASE_REQUIRED';
       continue;
      }
      // A purpose after a thing is not the second object or a noun complement.
      if(internalFrame==='frame.svoo'||internalFrame==='frame.svoc.np')continue;
     }
    }
    if((!learning||depth===0&&!objectGap)&&complement.end<end&&internalFrame==='frame.svo') {
     if(!availableFrames.includes('frame.svoo')&&verb.sense.futureFrameBindings.some(b=>b.frameId==='frame.svoo')&&parseNP(complement.end,'OBJECT').some(np=>np.end===end))partialAdvanced='cap.svoo';
     if(verb.sense.futureFrameBindings.some(b=>b.frameId==='frame.svoc')&&(parseAP(complement.end).some(ap=>ap.end===end)||(verb.sense.futureFrameBindings.some(b=>b.frameId==='frame.svoc'&&b.allowedComplements.includes('NP'))&&parseNP(complement.end,'COMPLEMENT').some(np=>np.end===end))))partialAdvanced='cap.svoc';
    }
    // A promoted object is realized by the passive subject, not a missing argument.
    const hasObject=internalFrame==='frame.svo'&&complement.kind==='NP'&&complement.npRole==='OBJECT'||
     syntax0910&&passive&&!!subject&&binding.sourceFrameId==='frame.svo';
    for(const suffix of finishAdjuncts(complement.end,verb.lex.lemma,{
     movingSubject:registry.syntax0921&&internalFrame==='frame.sv'&&!passive&&registry.motionPredicates.includes(verb.lex.lemma)?subject:null,
     hasObject,modal:chain.modal,experience:polished&&chain.aspects?.includes('PERFECT'),
     requireLocation:internalFrame==='frame.beLocative'&&!locationGap,end,depth,
     allowPurpose:!desert||internalFrame!=='frame.svc.adj'&&!(
      registry.syntax0922&&internalFrame==='frame.svoc.adj'&&
      registry.toughAdjectives.includes(usageFor(complement.complement?.head,'ADJECTIVE')?.lemma))
    })) {
     // A selected predicative adjective must not escape valency checks
     // through an SVO + manner adverb + purpose infinitive reading.
     if(registry.syntax0922&&internalFrame==='frame.svo'&&availableFrames.includes('frame.svoc.adj')){
      const modifier=suffix.children[0];
      if(modifier?.kind==='AdvP'&&registry.lexemeById[registry.formById[tok(modifier.head).selectionId]?.lexemeId]?.pos==='ADJECTIVE'&&
         registry.toughAdjectives.includes(usageFor(modifier.head,'ADJECTIVE')?.lemma)&&word(modifier.end)==='to')continue;
     }
     if(beta&&objectGap&&suffix.children.some(p=>p.preposition==='like')&&availableBindings.some(b=>b.governedLike))continue;
     if(ember&&internalFrame==='frame.svo'&&bindings(verb).some(b=>b.construction==='PERCEPTION')&&suffix.children.some(p=>p.nonfinite?.function==='PURPOSE'))continue;
     if(ember&&verb.lex.lemma==='be'&&internalFrame==='frame.svc.np'&&ingAt(complement.start)&&complement.kind==='NP'&&complement.children.some(p=>p.kind==='AP'))continue;
     if(syntax0910&&internalFrame==='frame.svo'&&!passive){
      // A bare participant after a gerund-selecting verb does not license
      // an infinitive disguised as a purpose adjunct or a directional PP.
      if(registry.syntax0916&&personHead(complement)&&availableBindings.some(b=>b.gerundActor)&&
         !availableFrames.includes('frame.svoc.to')&&[...complement.children,...suffix.children].some(n=>
          n.nonfinite?.function==='PURPOSE'||n.nonfinite?.function==='NOUN_MODIFIER'&&n.nonfinite.formKind==='TO_INFINITIVE'||
          n.preposition==='to'&&n.children.some(bareNominal)))continue;
      // A perception verb selects a bare predicate. A PP headed by TO
      // survives only in the separate escort + destination reading.
      if(personHead(complement)&&availableBindings.some(b=>b.construction==='PERCEPTION')){
       if(complement.children.some(c=>c.nonfinite?.function==='NOUN_MODIFIER'&&
          c.nonfinite.formKind==='TO_INFINITIVE'&&bindings(tok(c.head)).some(b=>b.frameId==='frame.sv')))continue;
       const toAction=p=>p.kind==='PP'&&p.preposition==='to'&&p.children.some(bareNominal);
       const pp=[...complement.children,...suffix.children].find(toAction);
       if(pp&&!(registry.senseById[binding.senseId].escortToDestination&&
          nounHas(pp.start+1,s=>s.destination)&&!suffix.children.some(manner)&&!effort(pp.end)))continue;
      }
     }
     if(binding.performanceAdverb&&!suffix.children.some(n=>n.kind==='AdvP'&&usageFor(n.head,'ADVERB')?.lemma===binding.performanceAdverb))continue;
     if(binding.requiredPreposition&&binding.requiredPreposition!==stranded&&complement.preposition!==binding.requiredPreposition&&!suffix.children.some(p=>p.kind==='PP'&&p.preposition===binding.requiredPreposition))continue;
     const boundVerb=ember?{...verbNode,verbPhrase:{...chain,sourceSenseId:binding.senseId,sourceFrameId:binding.sourceFrameId??binding.frameId,voice:passive?'PASSIVE':'ACTIVE'}}:verbNode;
     const committedVerb=polish061&&agreementIssues.length?{...boundVerb,verbPhrase:{...boundVerb.verbPhrase,chainWellFormed:false}}:boundVerb;
     const chunks=[committedVerb,post,complement,suffix].filter(x=>x.end>x.start);
     const issues=issueUnique([...chunks.flatMap(x=>x.issues),...aspectIssues,...agreementIssues]);
     if(syntax0910&&!passive&&!objectGap){
      const dative=availableBindings.find(b=>b.frameId==='frame.svoo'&&b.dativePreposition);
      if(dative&&['frame.svo','frame.svoo'].includes(internalFrame)){
       // A coordinated list of things (including a verb/noun homograph)
       // cannot serve as the joint recipient of a second gift.
       if(syntax0911&&internalFrame==='frame.svoo'&&
          complement.indirectObject?.linkRole==='PHRASE_COORDINATION'&&
          thing(complement.indirectObject)&&!eachHead(complement.directObject,personHead))continue;
       const prep=dative.dativePreposition;
       const supplied=recipients(complement,prep)+recipients(suffix,prep);
       if(supplied>(internalFrame==='frame.svo'?1:0))continue;
      }
      // A reversed transfer cannot recover as a role assigned to a gift.
      if(internalFrame==='frame.svoc.np'&&availableFrames.includes('frame.svoo')&&
         thing(complement.object)&&eachHead(complement.complement,personHead))continue;
      if(internalFrame==='frame.svoo'&&binding.dativePreposition&&
         (thing(complement.indirectObject)||word(complement.indirectObject?.head)==='it')&&
         eachHead(complement.directObject,personHead)){
       const {indirectObject:theme,directObject:recipient}=complement;
       const order=rawIssue('DATIVE_ORDER',Array.from({length:recipient.end-theme.start},(_,j)=>theme.start+j));
       const name=tokens.slice(recipient.start,recipient.end).map(t=>t.surface).join(' ');
       issues.push({...order,position:theme.start,anchorId:tok(lexicalIndex).cardInstanceId,
        start:theme.start,recipient:recipient.start,recipientEnd:recipient.end,preposition:binding.dativePreposition,
        messageKo:'받는 사람 '+name+' → 전달할 대상 순으로 놓아 보세요.'});
      }
     }
     const activity=subject&&(syntax0915?nounHas(subject.head,s=>s.semanticTags?.includes('ACTIVITY_NAME')):
      tok(subject.head)?.senses.some(s=>s.semanticTags?.includes('ACTIVITY_NAME')));
     const beNominalIng=desert&&internalFrame==='frame.svc.np'&&startsGerund(complement.start);
     // A bare direction belongs to the moving predicate. An outer copula
     // cannot lend its locative licence to the preceding gerund.
     if(syntax0910&&beNominalIng&&suffix.children.some(n=>n.kind==='AdvP'&&hasRole(n.head,'PLACE_ADVERB')))continue;
     // A person followed by an infinitive can control the action. A role
     // noun predicates identity, unlike a transferred gift. Only compare
     // already licensed frames; never synthesize an object or a predicate.
     const person=i=>hasRole(i,'NP_OBJECT')||tok(i)?.senses.some(s=>s.referent==='PERSON');
     const predication=binding.roleNoun||grading&&complement.object&&person(complement.object.head)&&
      (internalFrame==='frame.svoc.to'||internalFrame==='frame.svoc.np'&&person(complement.complement?.head));
     // Break ties locally, including in embedded clauses. Prefer a
     // complete causative to a second gift, and the bare verb after
     // an actor to an unmarked homographic participle.
     // A licensed, complete bare predicate beats an optional PP with
     // the same surface. Fixed prepositions have no verb binding here.
     const bare=syntax0910&&internalFrame==='frame.svoc.bare'&&!issues.length&&
      (binding.construction==='CAUSATIVE'&&bareAction(complement.complement.head)||
       syntax0918&&ppStart(complement.complement.head)&&acceptsBase(complement.complement.head)||
       binding.construction==='PERCEPTION'&&bareAction(complement.complement.head)&&effort(complement.complement.head+1)||
       personHead(complement.object)&&ppAt(complement.complement.head)&&acceptsBase(complement.complement.head));
     const interpretationPriority=desert?(bare?-2:predication?-1:0)+(chain.futureMarker==='GOING_TO'?-2:0)+chunks.reduce((sum,n)=>sum+(n.interpretationPriority??0),0)+(beNominalIng?(activity?-2:2):0)+(ember&&binding.requiredPreposition?-1:0)+(ember&&passive&&complement.nonfinite?-1:0):0;
     out.push({...(binding.gerundOnly?{gerundOnly:true}:{}),...(binding.absolute?{absolute:true}:{}),internalFrame,frameId:registry.frameById[internalFrame].schoolFrameId??internalFrame,chunks,issues,subject,verbIndex:lexicalIndex,complement,suffix,senseId:binding.senseId,...(ember?{sourceFrameId:binding.sourceFrameId??internalFrame,voice:passive?'PASSIVE':'ACTIVE',promotion:binding.promotion??null,construction:binding.construction??null}:{}),...(desert?{interpretationPriority}:{} ),...(grading&&complement.gapRole==='PREPOSITION_OBJECT'?{nonfiniteGapRole:complement.gapRole}:{})});
     if(out.length>limits.candidates){const e=new Error('CLAUSE_CANDIDATES');e.code='ENGINE_LIMIT';throw e;}
    }
   }
  }
  }
  if(registry.syntax0916&&out.length>1){
   // A complete causative can be disguised as a transfer or a job
   // title when an inflected predicate attaches to either noun instead.
   // Compare only full VP candidates with the same actor and boundary.
   const actions=out.filter(p=>p.construction==='CAUSATIVE'&&p.internalFrame==='frame.svoc.bare'&&
    personHead(p.complement.object)&&ingAt(p.complement.object.end)&&
    p.issues.some(i=>i.code==='INFINITIVE_BASE_REQUIRED'));
   if(actions.length)return out.filter(p=>{
    if(!['frame.svo','frame.svoo','frame.svoc.np','frame.svc.np'].includes(p.internalFrame))return true;
    const {indirectObject,object}=p.complement;
    const theme=p.complement.directObject??p.complement.complement;
    const person=indirectObject??object??p.complement;
    return !actions.some(a=>{
     const actor=a.complement.object;
     if(actor.head!==person.head||actor.start!==person.start)return false;
     // Do not split an internal argument off as a second gift. A genuine
     // theme outside an already completed modifier is independent.
     const first=person.linkRole==='PHRASE_COORDINATION'?person.children[0]:person;
     if(first.end>actor.end)return first.children.some(n=>{
      const group=n.kind==='NONFINITE_COORDINATION';
      const firstForm=group?n.children[0].nonfinite:n.nonfinite;
      return n.start===actor.end&&firstForm?.function==='NOUN_MODIFIER'&&firstForm.formKind==='ING'&&
       (!theme||group||n.end===n.head+1||n.children.some(c=>c.linkRole==='PHRASE_COORDINATION'));
     });
     return theme?.start===actor.end&&thing(theme)&&
      a.complement.complement.end===theme.end;
    });
   });
  }
  return out;
 }
 function predicate(vi,subject,end,depth,options={}){
  const out=predicateSingle(vi,subject,end,depth,options);if(!sky||depth>=limits.depth||options.objectGap)return out;
  // Resolve an unsatisfied left SVO against the right predicate's own NP.
  // Keep the physical object in the tree once, under the coordinated VP.
  function leftPredicates(k,rightStart){
   const complete=predicateSingle(vi,subject,k,depth,options);
   if(!polished||tok(rightStart)?.lex.pos!=='VERB')return complete;
   const pending=predicateSingle(vi,subject,k,depth,{...options,objectGap:{head:k}})
    .filter(p=>p.internalFrame==='frame.svo'&&p.complement.kind==='GAP'&&p.complement.end===k);
   return [...pending,...complete];
  }
  function* peers(k){
   // A repeated marker still belongs to the infinitive. Keep it in the
   // selected VP (including shared-object readings), never in a finite VP.
   const repeated=syntax0911&&options.nonfiniteKind==='TO'&&options.finite===false&&word(k+1)==='to';
   const nextStart=k+(repeated?2:1);
   const prefixes=syntax0910?parseAdverbRun(nextStart,'PRE_VERB',{recoverVery:true}):[phrase('ADVERBS',nextStart,nextStart,nextStart)];
   for(const prefix of prefixes){
    const start=prefix.end;
    if(syntax0910&&(start>=end||tok(start)?.lex.pos!=='VERB'))continue;
    const lefts=leftPredicates(k,start);
    // An extraposed infinitive supplies the logical subject. Its dummy
    // subject cannot double as the agent of a second, finite verb. Reject
    // the competing purpose attachment at the same boundary, too.
    if(syntax0911&&lefts.some(l=>l.complement.nominal?.kind==='EXTRAPOSED_SUBJECT_TO'))continue;
    for(const left of lefts){
     const vp=left.chunks.find(c=>c.verbPhrase)?.verbPhrase;
     const auxRole=vp?.auxiliaries.at(-1)?.role??options.sharedAuxiliary;
     // A shared auxiliary selects a non-finite form. The same subject
     // can also control another finite VP, including a different modal,
     // even after a series of shared peers. Never promote an infinitive
     // or an imperative to a finite predicate via this path.
     const finite=options.finite!==false||!!options.sharedAuxiliary;
     const independent=syntax0910&&auxRole&&(finite&&finiteCandidate(start)||
      syntax0917&&!finite&&options.nonfiniteKind==='ING'&&ingAt(start));
     for(const shared of independent?[true,false]:[!!auxRole]){
      const mode={...options,finite:!shared&&finite};
      if(syntax0910&&auxRole){
       if(finite)mode.sharedAuxiliary=shared?auxRole:null;
       if(auxRole==='PASSIVE')mode.nonfiniteKind=shared?'PP':null;
      }
      for(const result of predicate(start,subject,end,depth+1,mode)){
       const parts=[];
       if(repeated)parts.push(phrase('INFINITIVE_MARKER',k+1,nextStart,k+1,{roles:[role(k+1,'INFINITIVE_CONNECTOR')]}));
       if(start!==nextStart)parts.push(prefix);
       const right=parts.length?{...result,chunks:[...parts,...result.chunks],issues:[...prefix.issues,...result.issues]}:result;
       yield {left,right,shared,auxRole,start};
      }
     }
    }
   }
  }
  for(let k=vi+1;k<end-1;k++)if(coord(k)){
   for(const {left,right,shared,auxRole,start} of peers(k)){
    const sharedObject=left.complement.kind==='GAP';
    if(sharedObject&&(right.internalFrame!=='frame.svo'||right.complement.kind!=='NP'))continue;
    const required=shared?({'HAVE_TO':'BASE','GOING_TO':'BASE','DO':'BASE','WILL':'BASE','MODAL':'BASE','PERFECT':'PAST_PARTICIPLE','PROGRESSIVE':'PRESENT_PARTICIPLE','PASSIVE':'PAST_PARTICIPLE'})[auxRole]:null;
    const effectiveRequired=required??(desert&&options.finite===false&&!options.sharedAuxiliary?(options.nonfiniteKind==='ING'?'PRESENT_PARTICIPLE':ember&&options.nonfiniteKind==='PP'?'PAST_PARTICIPLE':'BASE'):null);
    const correct=!effectiveRequired||tok(start)?.forms.some(f=>effectiveRequired==='BASE'?(syntax0910?acceptsBase(start):f.surface.toLowerCase()===tok(start).lex.lemma.toLowerCase()):f.grammaticalFeatures.tense===effectiveRequired);
    const infinitive=syntax0911&&!shared&&options.nonfiniteKind==='TO';
    const mismatch=correct?[]:[issue(infinitive?'INFINITIVE_BASE_REQUIRED':'AUXILIARY_FORM_REQUIRED',[start],{required:effectiveRequired})];
    if(classroom&&!linked&&mismatch.length&&subject?.kind==='IMPLICIT_SUBJECT'&&!shared){
     mismatch[0].messageKo='명령문에서 연결한 두 번째 동사도 원형으로 쓰세요.';
    }
    const issues=issueUnique([...left.issues,...right.issues,...mismatch]);
    const parallelGerunds=syntax0915&&options.nonfiniteKind==='ING'&&ingAt(start);
    const priorities=desert?{interpretationPriority:(left.interpretationPriority??0)+(right.interpretationPriority??0)-(sharedObject&&!issues.length||parallelGerunds?1:0)}:{};
    const group=phrase('VP_COORDINATION',vi,end,left.verbIndex,{issues,hits:[...left.chunks.flatMap(c=>c.hits),...right.chunks.flatMap(c=>c.hits),linkHit('LINK.PHRASE',vi,end,k,'PHRASE_COORDINATION')],roles:[...left.chunks.flatMap(c=>c.roles),linkRole(k,'PHRASE'),...right.chunks.flatMap(c=>c.roles)],children:[...left.chunks,...right.chunks],connectorIndex:k,linkRole:'PHRASE_COORDINATION',...priorities});
    const independentActivities=revisedRoles&&parallelGerunds&&!sharedObject&&word(k)==='and';
    // Save only peers that really have this morphology. A shared
    // auxiliary selects a dependent form, not a new participial role.
    const independentParts=syntax0917&&!shared&&correct&&options.finite===false&&
     ['ING','PP'].includes(options.nonfiniteKind);
    out.push({...left,...(sharedObject?{complement:right.complement}:{}),chunks:[group],issues,...priorities,
     ...(independentParts?{participlePair:{group,left:sharedObject?{...left,complement:right.complement}:left,right,rightHead:start}}:{}),
     ...(independentActivities?{independentHead:tok(start).cardInstanceId}:{})});
   }
  }return out;
 }
 function parseSimpleRange(start,end,{depth=0,subjectGap=null,objectGap=null,locationGap=false,complementGap=null,irrealis=false,mandative=false,ellipsisAnchor=null}={}) {
  if(depth>limits.depth)return [];
  const out=[];
  for(const front of parseAdverbRun(start,'FRONT')) {
   const subjects=subjectGap?[{...subjectGap,start:front.end,end:front.end,issues:[],hits:[],roles:[],children:[]}]:parseNP(front.end,'SUBJECT',{depth});
   for(const subject of subjects)for(const pre of parseAdverbRun(subject.end,'PRE_VERB',{recoverVery:true})) {
    const vi=pre.end;if(vi>=end||!finiteCandidate(vi))continue;
    if(depth===0)subjectBeforeVerb=true;
     for(const result of predicate(vi,subject,end,depth,{objectGap,locationGap,complementGap,irrealis,mandative,ellipsisAnchor})) {
     const chunks=[front,subject,pre,...result.chunks].filter(x=>x.end>x.start);
     out.push({...result,chunks,issues:issueUnique([...front.issues,...subject.issues,...pre.issues,...result.issues]),...(desert?{interpretationPriority:(result.interpretationPriority??0)+(subject.interpretationPriority??0)}:{})});
     if(out.length>limits.candidates){const e=new Error('CLAUSE_CANDIDATES');e.code='ENGINE_LIMIT';throw e;}
    }
   }
  }
  return out;
 }

 const pronounSubject=i=>tok(i)?.lex.pos==='PRONOUN'&&hasRole(i,'NP_SUBJECT');
 function invertedCopula(body,r){
  return syntax097&&tok(body)?.lex.lemma==='be'&&r.verbIndex===body&&
   r.complement.kind==='NP'&&r.complement.head===body+1&&pronounSubject(body+1);
 }
 const questionMemo=new Map();
 let incompleteQuestion=null;
 function waterwaysQuestion(start,end,depth,embedded){
  if(!waterways||depth>=limits.depth||start>=end)return [];
  const key=JSON.stringify([start,end,depth,embedded]);if(questionMemo.has(key))return questionMemo.get(key);questionMemo.set(key,[]);
  const whMarkers=polished?['where','when','who','which','what']:['where','when','who','which'];
  const polar=polished&&embedded&&word(start)==='whether';
  const whetherTo=polar&&word(start+1)==='to';
  const marker=whMarkers.includes(word(start))||whetherTo||syntax098&&polar?word(start):null,out=[];
  if(embedded&&!marker)return out;
  const adverb=marker==='where'||marker==='when',nominal=marker==='who'||marker==='which'||marker==='what';
  let whs=[null];
  if(marker==='which'||marker==='what'&&hasRole(start+1,'NOUN_HEAD')&&(classroom||!finiteCandidate(start+1)))whs=parseNP(start+1,'SUBJECT',{depth,allowRelative:true}).map(n=>({...n,start,issues:n.issues.filter(i=>i.code!=='DETERMINER_REQUIRED'||!i.cardIds.includes(tok(n.head).cardInstanceId)),roles:[role(start,'QUESTION_MARKER'),...n.roles]}));
  if(marker&&(whs[0]===null||classroom&&finiteCandidate(start+1))){
   // WHICH/WHAT may stand alone even when the next card also licenses
   // a nominal reading. Keep the longer phrase candidate alongside it.
   if(whs[0]===null)whs=[];
   whs.push(phrase(nominal?'NP':'WH_ADVERB',start,start+1,start,{npRole:nominal?'SUBJECT':null,features:{person:3,number:'SINGULAR'},roles:[role(start,'QUESTION_MARKER')]}));
  }
  if(classroom&&marker==='what'&&tok(start+1)?.lex.lemma==='kind'&&word(start+1)==='kind'){
   // A type noun selecting an OF phrase, with no article required for its
   // category complement (kind of book / kind of music).
   const type=start+1,of=type+1;
   if(word(of)==='of')for(const category of parseNP(of+1,'PP_OBJECT',{depth,allowRelative:false})){
    const noun={...category,issues:category.issues.filter(i=>i.code!=='DETERMINER_REQUIRED'||!i.cardIds.includes(tok(category.head).cardInstanceId))};
    whs.push(phrase('NP',start,noun.end,type,{features:{person:3,number:'SINGULAR'},issues:noun.issues,hits:noun.hits,
     roles:[role(start,'QUESTION_MARKER'),role(type,'NOUN_HEAD'),role(of,'PREPOSITION'),...noun.roles],children:[noun]}));
   }
  }
  // Coordinate adverb interrogatives before reading their shared
  // predicate. Separate predicates still go through parallelContent.
  if(syntax0918&&embedded&&adverb&&word(start+1)==='and'&&start+3<end){
   const peer=start+2;
   if(['where','when'].includes(word(peer))&&word(peer)!==marker){
    const right=phrase('WH_ADVERB',peer,peer+1,peer,{roles:[role(peer,'QUESTION_MARKER')]});
    whs.push(coordinatePhrase(whs[0],right,start+1));
   }
  }
  if(classroom)for(const wh of whs)if(wh)wh.interrogative=true;
  function add(r,wh,whRole,{inverted=false,nonfinite=false}={}){
   if(classroom&&whRole==='OBJECT'){
    let argument=r.complement;
    while(argument?.nonfinite&&!argument.nonfinite.gapRole)argument=argument.clauseData?.complement;
    if(argument?.nonfinite?.gapRole==='COMPLEMENT')whRole='COMPLEMENT';
    if(finalGrading&&r.chunks.some(n=>dependency(n,wh.head)==='PREPOSITION_OBJECT'))whRole='PREPOSITION_OBJECT';
   }
   const isSubject=whRole==='SUBJECT',chunks=[...(wh?[{...wh,npRole:isSubject?'SUBJECT':whRole,roles:wh.roles.map(x=>x.cardInstanceId===tok(wh.head).cardInstanceId?{...x,role:isSubject?'SUBJECT':'QUESTION_MARKER'}:x)}]:[]),...r.chunks];
   if(polished&&nonfinite)chunks[chunks.length-1]={...chunks.at(-1),clauseData:null};
   const gap=polished&&wh&&r.complement?.kind==='GAP'?{complement:chunks[0]}:{};
   if(syntax098&&wh&&r.complement?.gapRole==='DIRECT_OBJECT'&&r.complement.antecedentHead===wh.head){
    gap.complement={...r.complement,directObject:chunks[0]};
   }
   const next={...r,...gap,chunks,issues:issueUnique([...(wh?.issues??[]),...r.issues]),...(isSubject?{subject:wh}:{}),questionPriority:embedded?-1:0};
   const tree=asClause(next,start,end,embedded?'EMBEDDED_QUESTION':'MAIN');
   const whIndices=wh?Array.from({length:wh.end-wh.start},(_,i)=>wh.start+i):[];
   tree.question={kind:embedded?(nonfinite?'EMBEDDED_WH_TO':'EMBEDDED_WH'):marker?'DIRECT_WH':'DIRECT_YES_NO',whRole,markerIndex:marker?start:null,whIndices:wh?.kind==='WH_ADVERB'?whIndices.filter(i=>i!==wh.connectorIndex):whIndices,inverted,nonfinite};
   out.push({...next,tree});
  }
  function strandedQuestions(wh,subject,vi,inverted){
   if(beta&&nominal){
    // Experiential it carries an extraposed, complete infinitival subject.
    // Only the linking PP takes the interrogative object.
    if(grading&&marker==='what'&&word(subject.head)==='it'&&depth<limits.depth){
     for(let i=Math.max(vi+1,subject.end);i<end-2;i++){
      if(!ppStart(i)||word(i)!=='like'||word(i+1)!=='to')continue;
      for(const r of predicateSingle(vi,subject,i,depth,{inversionSubject:inverted?subject:null,complementGap:wh,stranded:word(i)})){
       if(r.internalFrame!=='frame.svc.np'||tok(r.verbIndex).lex.lemma!=='be')continue;
       for(const infinitive of desertNonfinite(i+1,end,depth,{kind:'TO',function:'EXTRAPOSED_SUBJECT'})){
        const pp={...openPP(i,wh),npRole:'COMPLEMENT'};
        add({...r,complement:pp,chunks:[subject,...r.chunks,pp,infinitive],
         issues:issueUnique([...subject.issues,...r.issues,...infinitive.issues]),
         interpretationPriority:(infinitive.interpretationPriority??0)-2},wh,'PREPOSITION_OBJECT',{inverted});
       }
      }
     }
    }
    // A completed verb phrase can take an accompaniment/instrument adjunct,
    // followed by another fully parsed place or time adjunct.
    for(let i=Math.max(vi+1,subject.end);i<end;i++){
     if(!ppStart(i))continue;
     // A linking preposition already filled by an overt NP cannot also
     // take a fronted object. Keep a diagnostic only for a licensed VP.
     if(word(i)==='like'&&i+1<end&&end===tokens.length){
      const overt=parseNP(i+1,'PP_OBJECT',{depth,prep:word(i)}).find(n=>n.end===end);
      if(overt&&predicateSingle(vi,subject,i,depth,{inversionSubject:inverted?subject:null,complementGap:wh,stranded:word(i)})
       .some(r=>r.internalFrame==='frame.svc.np'&&(tok(r.verbIndex).lex.lemma==='be'||bindings(tok(r.verbIndex)).some(b=>b.governedLike))))
       duplicateObject=[tok(wh.head).cardInstanceId,tok(i).cardInstanceId,...cardIds(overt.start,overt.end)];
     }
     if(!registry.strandedAdjuncts[word(i)])continue;
     for(const r of predicateSingle(vi,subject,i,depth,{inversionSubject:inverted?subject:null})){
      if(!adjunctLicensed(r,i))continue;
      for(const rest of finishAdjuncts(i+1,tok(r.verbIndex).lex.lemma,{end,depth,allowPurpose:false})){
       add({...r,chunks:[subject,...r.chunks,openPP(i,wh),...(rest.end>rest.start?[rest]:[])],
        issues:issueUnique([...subject.issues,...r.issues,...rest.issues]),interpretationPriority:-2},wh,'PREPOSITION_OBJECT',{inverted});
      }
     }
    }
   }
   const prep=end-1,tail=word(prep);
   if(beta&&(!ppStart(prep)||registry.strandedAdjuncts[tail]))return;
   if(!nominal||vi>=prep||subject.end>prep||(!ppStart(prep)&&tail!=='like'))return;
   // LIKE has a separate finite verb reading. In this path it is governed
   // by a selected copula or a linking-verb binding, never a free PP.
   const opt=tail==='like'?{complementGap:wh}:{locationGap:true};
   for(const r of predicateSingle(vi,subject,prep,depth,{...opt,inversionSubject:inverted?subject:null,stranded:tail})){
    const verb=tok(r.verbIndex),source=bindings(verb).filter(b=>b.frameId===r.internalFrame&&b.senseId===r.senseId);
    const governed=source.some(b=>b.requiredPreposition===tail)||
     r.internalFrame==='frame.svo'&&bindings(verb).some(b=>b.dativePreposition===tail);
    const companion=r.internalFrame==='frame.sv'&&registry.strandedAdjuncts[tail]?.includes(verb.lex.lemma);
    const adjective=r.internalFrame==='frame.svc.adj'&&registry.adjectivePrepositions[tok(r.complement.head)?.lex.lemma]?.includes(tail);
    const linking=tail==='like'&&r.internalFrame==='frame.svc.np'&&(verb.lex.lemma==='be'||source.some(b=>b.governedLike));
    if(!governed&&!companion&&!adjective&&!linking)continue;
    const pp=phrase('PP',prep,end,prep,{preposition:tail,gapRole:'PREPOSITION_OBJECT',antecedentHead:wh.head,
     roles:[role(prep,'PREPOSITION')],hits:[hit('PHRASE.PP',prep,end)]});
    add({...r,...(linking?{complement:pp}:{}),chunks:[subject,...r.chunks,pp],
     issues:issueUnique([...subject.issues,...r.issues]),interpretationPriority:-2},wh,'PREPOSITION_OBJECT',{inverted});
   }
  }
  for(const wh of whs){
   const body=wh?.end??start;if(body>=end)continue;
   // Parse the original inverted VP in place. WHERE/WHEN require a
   // separate subject; nominal WH can itself be the subject of BE.
   // Keep the established core diagnostic when DO removal would also
   // require reinterpreting an entire multiword WH phrase as an adjunct.
   const complexDo=nominal&&wh?.end>start+1&&tok(body)?.lex.lemma==='do';
   const hasLocation=marker==='where'||adverb&&wh.linkRole==='PHRASE_COORDINATION';
   if(syntax098&&embedded&&word(body)==='to'&&body+1===end&&(end===tokens.length||coord(end))){
    incompleteQuestion=cardIds(start,end);
   }
   const inversion=syntax097&&embedded&&!whetherTo&&!complexDo&&(pronounSubject(body+1)||adverb||syntax098&&polar);
   if((!embedded||inversion)&&(['do','be','have','will'].includes(tok(body)?.lex.lemma)||polished&&tok(body)?.lex.lemma==='can')&&finiteCandidate(body)){
    for(const subject of parseNP(body+1,'SUBJECT',{depth}).filter(n=>n.end<=end)){
     if(inversion&&(subject.kind!=='NP'||subject.issues.length||
        !(pronounSubject(subject.head)||hasRole(subject.head,'NOUN_HEAD'))))continue;
     const choices=nominal?[{objectGap:wh,whRole:'OBJECT'},...(tok(body).lex.lemma==='be'?[{complementGap:wh,whRole:'COMPLEMENT'}]:[])]:[{locationGap:hasLocation,whRole:adverb?'ADVERBIAL':null}];
     if(linked&&!inversion)strandedQuestions(wh,subject,body,true);
     if(classroom&&marker==='what'&&wh.head!==start&&word(wh.head)==='time')choices.push({whRole:'ADVERBIAL'});
     if(classroom&&!linked&&nominal&&subject.end<end){
      // Stranding is licensed by the actual predicate. A governed particle
      // cannot simultaneously stand in for the main verb's object.
      const prep=end-1;
      const beLike=word(prep)==='like'&&subject.end===prep&&tok(body).lex.lemma==='be';
      if(ppStart(prep)||beLike){
       const opt=beLike?{complementGap:wh}:{locationGap:true};
       for(const r of predicateSingle(body,subject,prep,depth,{...opt,inversionSubject:subject,stranded:word(prep)})){
        const source=bindings(tok(r.verbIndex));
        if(!beLike&&!source.some(b=>b.frameId===r.internalFrame&&b.requiredPreposition===word(prep)||b.dativePreposition===word(prep)&&r.internalFrame==='frame.svo'))continue;
        const pp=phrase('PP',prep,end,prep,{preposition:word(prep),gapRole:'PREPOSITION_OBJECT',antecedentHead:wh.head,
         roles:[role(prep,'PREPOSITION')],hits:[hit('PHRASE.PP',prep,end)]});
        add({...r,...(beLike?{complement:pp}:{}),chunks:[subject,...r.chunks,pp],issues:issueUnique([...subject.issues,...r.issues])},wh,'PREPOSITION_OBJECT',{inverted:true});
       }
      }
     }
     for(const opt of choices)for(const r of predicateSingle(body,subject,end,depth,{...opt,inversionSubject:subject})){
      const order=inversion?[issue('EMBEDDED_QUESTION_ORDER',[body,subject.head],subject)]:[];
      add({...r,chunks:[subject,...r.chunks],issues:issueUnique([...order,...subject.issues,...r.issues])},wh,polar?'ALTERNATIVE':opt.whRole,{inverted:true});
     }
    }
   }
   if(nominal&&finiteCandidate(body))for(const r of predicate(body,wh,end,depth,{})){
    if(embedded&&invertedCopula(body,r))continue;
    if(beta&&tok(r.verbIndex).lex.lemma==='be'&&r.complement.kind==='NP'&&hasRole(r.complement.head,'NP_SUBJECT')&&
       r.suffix.children.some(p=>p.preposition==='like'))continue;
    add(r,wh,'SUBJECT');
   }
   if(embedded){
    if(classroom&&marker&&end===tokens.length&&(tok(body)?.lex.lemma==='do'||beta&&tok(body)?.lex.lemma==='be')&&finiteCandidate(body)){
     for(const actor of parseNP(body+1,'SUBJECT',{depth,allowRelative:false})){
      if(!actor.issues.length&&(tok(actor.end)?.lex.pos==='VERB'||beta&&ppStart(actor.end)))embeddedInversion=cardIds(start,actor.end+1);
     }
    }
    const choices=polar?[]:nominal?[{objectGap:wh,whRole:'OBJECT'},{complementGap:wh,whRole:'COMPLEMENT'}]:[{locationGap:hasLocation,whRole:'ADVERBIAL'}];
    if(linked&&nominal){
      for(const subject of parseNP(body,'SUBJECT',{depth,allowRelative:false})){
       if(finiteCandidate(subject.end))strandedQuestions(wh,subject,subject.end,false);
      }
      if(wh.head!==start&&word(wh.head)==='time')choices.push({whRole:'ADVERBIAL'});
     }
     for(const opt of choices)for(const r of parseSimpleRange(body,end,{...opt,depth}))add(r,wh,opt.whRole);
    // The implied object in an absolute lexical sense is not a WH
    // witness. Embedded TO questions about choosing an object of
    // perception still require a real object or a licensed extraction.
    if(word(body)==='to')for(const n of nonfiniteOptions(body,end,depth,{kind:'TO',function:'OBJECT',locationGap:syntax0918&&hasLocation,...(nominal?{objectGap:wh}:{})}).filter(n=>n.end===end&&!n.clauseData.absolute))add({...n.clauseData,chunks:[n],issues:n.issues},wh,whetherTo?'ALTERNATIVE':nominal?'OBJECT':'ADVERBIAL',{nonfinite:true});
   }
  }
  questionMemo.set(key,out);return out;
 }
 // A zero-width controller belongs to an independent command only. It
 // never enters the constituent list, card coverage, or scoring evidence.
 function imperative(start,end,depth){
  if(!registry.imperativePolicy||historicalReceipt)return [];
  const front=grading?parseAdvP(start,'PRE_VERB'):null;
  const vi=front?.end??start,head=tok(vi);
  if(vi>=end||head?.lex.pos!=='VERB'||['will','can'].includes(head.lex.lemma)||
     !(syntax097?acceptsBase(vi):word(vi)===head.lex.lemma.toLowerCase()))return [];
  const subject=phrase('IMPLICIT_SUBJECT',start,start,null,{features:{person:2,number:'ANY'}});
  return (classroom?predicate:predicateSingle)(vi,subject,end,depth,{finite:false}).map(result=>{
   const chunks=front?[front,...result.chunks]:result.chunks;
   const r={...result,chunks,mood:'IMPERATIVE',implicitSubject:{person:2,lemma:'you',verified:true,physical:false}};
   return {...r,tree:asClause(r,start,end)};
  });
 }
 const rangeMemo=new Map();
 function parseRange(start,end,options={}){
  if(!sky)return parseSimpleRange(start,end,options);
  const depth=options.depth??0;if(depth>limits.depth||start>=end)return [];
  const independent=syntax097&&options.independent===true;
  const key=JSON.stringify([start,end,depth,options.subjectGap?.head,options.objectGap?.head,options.locationGap,options.complementGap?.head,...(fairGrading?[options.objectGap?.relativeGap]:[]),...(classroom?[options.objectGap?.interrogative,options.objectGap?.marked,options.objectGap?.start,options.objectGap?.end,options.subjectGap?.end]:[]),...(corridor?[options.irrealis]:[]),...(syntax097?[independent,!!options.mandative]:[])]);if(rangeMemo.has(key))return rangeMemo.get(key);rangeMemo.set(key,[]);
  const out=parseSimpleRange(start,end,options).map(r=>({...r,tree:asClause(r,start,end)}));
  if(independent&&depth>0&&!out.length)out.push(...imperative(start,end,depth));
  if(desert&&word(start)==='to'&&depth<limits.depth&&!options.subjectGap&&!options.objectGap)for(const prefix of nonfiniteOptions(start,end-2,depth,{kind:'TO',function:'PURPOSE'}))for(const main of parseRange(prefix.end,end,{depth:depth+1})){
   const chunks=[prefix,...main.chunks],issues=issueUnique([...prefix.issues,...main.issues]),interpretationPriority=(prefix.interpretationPriority??0)+(main.interpretationPriority??0);out.push({...main,chunks,issues,interpretationPriority,tree:asClause({...main,chunks,issues,interpretationPriority},start,end),compositionPriority:1});
  }
  const combine=(primary,secondary,k,kind,preposed=false)=>{
   const a=primary.tree,b=secondary.tree,connector=phrase('CONNECTOR',k,k+1,k,{roles:[linkRole(k,'CLAUSE')]}),children=preposed?[connector,b,a]:[a,connector,b];
   // Independent clauses are peers. A because/when/if clause is subordinate to the primary.
   const dependent={...b,clauseRole:kind==='COORDINATED_CLAUSES'?'COORDINATE':'ADVERBIAL',childClauseRole:kind==='COORDINATED_CLAUSES'?'COORDINATE':'ADVERBIAL'};
   children[preposed?1:2]=dependent;
   const priorities=desert?{interpretationPriority:(primary.interpretationPriority??0)+(secondary.interpretationPriority??0)}:{};
   const tree=phrase(kind==='COORDINATED_CLAUSES'?'CLAUSE_COORDINATION':'ADVERBIAL_CONNECTION',start,end,primary.verbIndex,{issues:issueUnique([...primary.issues,...secondary.issues]),hits:[...a.hits,...b.hits,linkHit('LINK.CLAUSE',start,end,k,kind)],roles:children.flatMap(x=>x.roles),children,connectorIndex:k,linkRole:kind,...priorities});
   return {...primary,chunks:children,tree,issues:tree.issues,compositionPriority:kind==='COORDINATED_CLAUSES'?0:1,...priorities};
  };
  if(!options.subjectGap&&!options.objectGap&&depth<limits.depth){
   // A finite pro-verb can stand for a complete peer predicate. Bind the
   // gap to that predicate, never copy its objects, aspect or score hits.
   if(grading){
    const vi=word(end-1)==='too'?end-2:end-1,aux=tok(vi)?.lex.lemma;
    if(vi>=start+4&&finiteCandidate(vi)&&['do','be','can','will','have'].includes(aux)){
     for(let k=start+2;k<vi-1;k++)if(coord(k)){
      for(const left of parseRange(start,k,{depth:depth+1})){
       if(left.tree.kind!=='CLAUSE'||left.issues.some(e=>e.code!=='SUBJECT_VERB_AGREEMENT')||!left.subject)continue;
       const prior=left.chunks.find(n=>n.verbPhrase?.finiteIndex!=null)?.verbPhrase;
       if(!prior)continue;
       const head=tok(prior.finiteIndex).lex.lemma;
       const support=prior.auxiliaries.length?head:head==='be'?'be':'do';
       // A following BE may pick up the predicate of a copula, progressive
       // or passive inside a longer auxiliary chain, without copying its tense.
       if(aux!==support&&!(aux==='be'&&prior.verbIndices.some(i=>tok(i)?.lex.lemma==='be')))continue;
       for(const subject of parseNP(k+1,'SUBJECT',{depth:depth+1,allowRelative:false})){
        if(subject.end!==vi)continue;
        const issues=issueUnique([...subject.issues,...agreement(subject,vi)]);
        const vp=phrase('VP_ELLIPSIS',vi,end,vi,{gapRole:'PREDICATE',antecedentHead:left.verbIndex,
         roles:[role(vi,'FINITE_VERB'),...(vi+1<end?[role(vi+1,'ADVERB')]:[])],
         verbPhrase:{start:vi,end:vi+1,finiteIndex:vi,lexicalIndex:vi,verbIndices:[vi],
          interveningAdverbIndices:[],aspects:[],auxiliaries:[],tenseFamily:null,
          voice:'ACTIVE',chainWellFormed:!issues.length,ellipsis:true}});
        const right={subject,issues,chunks:[subject,vp],verbIndex:vi,complement:vp,
         internalFrame:left.internalFrame,frameId:left.frameId};
        out.push(combine(left,{...right,tree:asClause(right,k+1,end)},k,'COORDINATED_CLAUSES'));
       }
      }
     }
    }
   }
   // A final infinitival marker may refer back to an overt predicate in a
   // completed peer clause. No silent verb, duplicate VP or infinitive bonus.
   if(grading&&word(end-1)==='to'&&registry.ellipsisVerbs.includes(tok(end-2)?.lex.lemma)){
    for(let k=start+2;k<=end-4;k++)if(coord(k)){
     for(const left of parseRange(start,k,{depth:depth+1})){
      if(left.issues.length||left.tree.kind!=='CLAUSE')continue;
      for(const right of parseSimpleRange(k+1,end,{depth:depth+1,ellipsisAnchor:left.verbIndex})){
       if(right.complement.kind!=='VP_ELLIPSIS')continue;
       out.push(combine(left,{...right,tree:asClause(right,k+1,end)},k,'COORDINATED_CLAUSES'));
      }
     }
    }
   }
   const permitsIrrealis=c=>corridor&&c.chunks.some(function scan(n){return n.verbPhrase?.lexicalIndex===c.verbIndex&&unrealResult(n.verbPhrase,syntax095,syntax0910)||n.children?.some(scan);});
   for(let k=start+1;k<end-1;k++)if(coord(k)||subordinate(k)){
    for(const left of parseRange(start,k,{depth:depth+1,independent,mandative:options.mandative})){
     // A second command may stand independently after a complete first
     // command. An overt subject or shared auxiliary still selects a VP.
     const peer=independent&&coord(k)&&left.mood==='IMPERATIVE';
     for(const right of parseRange(k+1,end,{depth:depth+1,independent:peer,mandative:options.mandative&&coord(k),irrealis:word(k)==='if'&&permitsIrrealis(left)})){
      out.push(combine(left,right,k,coord(k)?'COORDINATED_CLAUSES':'ADVERBIAL_CLAUSE'));tick();
     }
    }
   }
   if(subordinate(start))for(let split=start+3;split<end-(independent?0:1);split++){
    if(corridor){for(const main of parseRange(split,end,{depth:depth+1,independent,mandative:options.mandative}))for(const child of parseRange(start+1,split,{depth:depth+1,irrealis:word(start)==='if'&&permitsIrrealis(main)})){out.push(combine(main,child,start,'ADVERBIAL_CLAUSE',true));tick();}}
    else for(const child of parseRange(start+1,split,{depth:depth+1}))for(const main of parseRange(split,end,{depth:depth+1})){out.push(combine(main,child,start,'ADVERBIAL_CLAUSE',true));tick();}
   }
  }
  if(out.length>limits.candidates){const e=new Error('CLAUSE_LINK_CANDIDATES');e.code='ENGINE_LIMIT';throw e;}
  rangeMemo.set(key,out);return out;
 }
 // A preposed nonfinite adjunct is attached to a real matrix subject, never
 // an invented finite clause or a token inserted to satisfy valency.
 const ordinary=[...parseRange(0,tokens.length,{independent:syntax097}),...(waterways?waterwaysQuestion(0,tokens.length,0,false):[])];
 // Correlative comparatives are delimited by the actual comma. Require
 // two independently complete predicates. An adverbial comparative does
 // not fill a missing object, while an AP must bind a linking predicate.
 function comparativeHalf(start,end,roleName){
  const out=[],head=start+1;
  if(word(start)!=='the'||end-start<4)return out;
  const forms=[];
  if(word(head)==='more'&&hasRole(head,'COMPARISON_MARKER')){
   forms.push(phrase('AdvP',head,head+1,head,{roles:[{...role(head,'COMPARISON_MARKER'),labelKo:'비교 표지'}]}));
   // Nominal MORE can itself be the object of a transitive verb.
   if(hasRole(head,'DETERMINER'))forms.push(phrase('NP',head,head+1,head,{roles:[role(head,'OBJECT')]}));
   // An explicit quantity can be fronted from the object position only
   // if the predicate licenses that gap. Keep countability and modifiers.
   for(const np of parseNP(head,'OBJECT',{depth:1})){
    if(np.hits.some(h=>h.tag==='QUANTIFIER.MORE'&&h.headCardId===tok(np.head).cardInstanceId))forms.push(np);
   }
  }
  for(const kind of ['AdvP','AP']){
   for(const p of comparisonPhrase(head,{kind,depth:1})??[]){
    if(p.hits.some(h=>h.tag==='COMPARISON.COMPARATIVE')&&!p.children.length)forms.push(p);
   }
  }
  for(const p of forms){
   if(p.end+2>end)continue;
   const adjective=p.kind==='AP',object=p.kind==='NP';
   const front=phrase(p.kind,start,p.end,p.head,{
    roles:[{...role(start,'COMPARISON_MARKER'),labelKo:'상관 비교 표지'},...p.roles],
    issues:p.issues,...(adjective?{npRole:'COMPLEMENT',frontedAdjective:true}:{}),
    ...(object?{npRole:'OBJECT',children:p.children,hits:p.hits,features:p.features}:{})
   });
   for(const pred of parseSimpleRange(p.end,end,{depth:1,complementGap:adjective?front:null,objectGap:object?front:null})){
    if(object&&(pred.internalFrame!=='frame.svo'||pred.complement.kind!=='GAP'))continue;
    tick();
    const chunks=[front,...pred.chunks],issues=issueUnique([...p.issues,...pred.issues]);
    const clause={...pred,chunks,issues,...(adjective||object?{complement:front}:{})};
    out.push({...clause,tree:asClause(clause,start,end,roleName),front});
   }
  }
  return out;
 }
 if(syntax097&&comma>=4&&comma<=tokens.length-4&&word(0)==='the'&&word(comma)==='the'){
  const premises=comparativeHalf(0,comma,'ADVERBIAL');
  const results=comparativeHalf(comma,tokens.length,'MAIN');
  for(const a of premises)for(const b of results){
   tick();
   const children=[a.tree,b.tree],issues=issueUnique([...a.issues,...b.issues]);
   const linkRole='CORRELATIVE_COMPARISON';
   const comparison={...hit('COMPARISON.COMPARATIVE',0,tokens.length,b.front.head),
    markerCardIds:[...cardIds(0,2),...cardIds(comma,comma+2)],
    comparisonHeadCardId:tok(b.front.head).cardInstanceId,bonusEligible:!issues.length,comboImplemented:true};
   const tree=phrase('ADVERBIAL_CONNECTION',0,tokens.length,b.verbIndex,{
    children,issues,linkRole,roles:children.flatMap(c=>c.roles),
    hits:[...a.tree.hits,...b.tree.hits,comparison,linkHit('LINK.CLAUSE',0,tokens.length,null,linkRole)]
   });
   ordinary.push({...b,tree,chunks:children,issues,compositionPriority:1});
  }
 }
 // A fronted inverted condition has no IF card. Parse a real inverted
 // clause up to the comma and require a compatible modal result after it.
 // In particular a question alone, or lexical HAD + NP, is not a premise.
 if(syntax095&&comma>=3&&comma<tokens.length-1&&finiteCandidate(0)&&['were','had'].includes(word(0))){
  const perfect=word(0)==='had';
  for(const main of parseRange(comma,tokens.length,{depth:1})){
   const result=main.chunks.find(n=>n.verbPhrase?.lexicalIndex===main.verbIndex)?.verbPhrase;
   if(!['would','could'].includes(result?.modal)||result.aspects.includes('PERFECT')!==perfect)continue;
   for(const subject of parseNP(1,'SUBJECT',{depth:1})){
    if(subject.end>comma)continue;
    for(const premise of predicateSingle(0,subject,comma,1,{inversionSubject:subject,irrealis:!perfect})){
     const vp=premise.chunks.find(n=>n.verbPhrase)?.verbPhrase;
     if(perfect?vp?.auxiliaries[0]?.role!=='PERFECT':vp?.lexicalIndex!==0)continue;
     const issues=issueUnique([...subject.issues,...premise.issues]);
     const dependent=asClause({...premise,chunks:[subject,...premise.chunks],issues},0,comma,'ADVERBIAL');
     const children=[dependent,main.tree],linkRole='INVERTED_CONDITION';
     const tree=phrase('ADVERBIAL_CONNECTION',0,tokens.length,main.verbIndex,{
      children,linkRole,issues:issueUnique([...issues,...main.issues]),roles:children.flatMap(n=>n.roles),
      hits:[...dependent.hits,...main.tree.hits,linkHit('LINK.CLAUSE',0,tokens.length,null,linkRole)]});
     ordinary.push({...main,tree,chunks:children,issues:tree.issues,compositionPriority:1});
     tick();
    }
   }
  }
 }
 // A nominal exclamation has no hidden subject or verb, and earns no
 // school-frame or tense hit. It still uses its real noun and modifiers.
 if(polished&&word(0)==='what'&&tok(1)?.lex.lemma==='a'){
  for(const n of parseNP(1,'NOUN_HEAD',{allowRelative:false})){
   if(n.end!==tokens.length||!n.children.some(c=>c.kind==='AP'))continue;
   const marker=phrase('EXCLAMATION_MARKER',0,1,0,{roles:[{...role(0,'EXCLAMATION_MARKER'),labelKo:'감탄사'}]});
   const item={mood:'EXCLAMATIVE',internalFrame:'frame.exclamation',frameId:'frame.exclamation',
    chunks:[marker,n],issues:n.issues,verbIndex:n.head,senseId:tok(n.head).sense.id};
   ordinary.push({...item,tree:asClause(item,0,tokens.length)});
  }
 }
 const adjunctCandidates=[];
 const scans=(node,predicate)=>predicate(node)||(node.children??[]).some(n=>scans(n,predicate));
 // Validate the auxiliary chain before attaching the non-finite
 // constituent to its matrix clause. Keep embedded participles and
 // replace only each outer head's own participle evidence.
 function asAdjunct(original,boundary,controller,connectionRange=null){
  if(original.kind==='NONFINITE_COORDINATION'){
   const range=connectionRange??[original.start,original.end];
   const children=original.children.map(n=>asAdjunct(n,boundary,controller,range));
   if(children.some(n=>!n))return null;
   return {...original,children,hits:[...children.flatMap(n=>n.hits),original.hits.at(-1)]};
  }
  const {head,start,end}=original,kind=original.nonfinite.formKind;
  const direct=original.children.find(n=>n.verbPhrase);
  // A single auxiliary can govern several coordinated participles.
  const shared=syntax0917&&original.children.find(n=>n.kind==='VP_COORDINATION');
  const vp=direct?.verbPhrase??shared?.children?.find(n=>n.verbPhrase)?.verbPhrase;
  if(!vp)return null;
  const chain=vp.auxiliaries.map(a=>a.role).join('.');
  const perfect=r2&&kind==='ING'&&['PERFECT','PERFECT.PASSIVE'].includes(chain);
  const passive=syntax0917&&kind==='ING'&&chain==='PASSIVE';
  if(!perfect&&!passive&&(vp.lexicalIndex!==head||chain||shared))return null;
  // A bare verbal complement of perfect BE cannot become an unmarked
  // nominal predicate just to avoid the participle correction.
  if(perfect&&chain==='PERFECT'&&tok(vp.lexicalIndex).lex.lemma==='be'&&
     vp.lexicalIndex+2===end&&tok(end-1).lex.pos==='VERB'&&
     acceptsBase(end-1)&&!ppAt(end-1))return null;
  const voice=kind==='PP'||vp.voice==='PASSIVE'?'PASSIVE':'ACTIVE';
  const raw={...hit('CLAUSE.PARTICIPIAL.'+voice,start,end,head),validity:'VALID',bonusEligible:true,comboImplemented:true};
  const inner=original.hits.filter(h=>!['PARTICIPLE.PRESENT','PARTICIPLE.PAST'].includes(h.tag)||
   syntax0917&&h.headCardId!==raw.headCardId);
  return {...original,kind:'PARTICIPIAL_ADJUNCT',hits:[...inner,raw],
   nonfinite:{...original.nonfinite,interpretation:'ADJUNCT'},
   adjunct:{voice,perfect,lexicalIndex:vp.lexicalIndex,boundary,controllerHead:controller.head,formKind:kind,
    ...(connectionRange?{connectionRange}:{})}};
 }
 function attachAdjunct(boundary,postposed){
  const [start,end,from,to]=postposed?[boundary,tokens.length,0,boundary]:[0,boundary,boundary,tokens.length];
  const kinds=[...(ingAt(start)?['ING']:[]),...(ppAt(start)?['PP']:[])];
  for(const main of parseRange(from,to,{depth:0})){
   if(!main.subject||main.mood==='IMPERATIVE'||scans(main.tree,n=>n.nominal?.kind.startsWith('EXTRAPOSED_SUBJECT')))continue;
   for(const kind of kinds)for(const original of desertNonfinite(start,end,0,{kind,interpretation:'PARTICIPLE',function:'ADVERBIAL_ADJUNCT',controller:main.subject})){
    const adjunct=asAdjunct(original,boundary,main.subject);
    if(!adjunct)continue;
    const children=postposed?[main.tree,adjunct]:[adjunct,main.tree];
    const chunks=postposed?[...main.chunks,adjunct]:[adjunct,...main.chunks];
    const issues=issueUnique(postposed?[...main.issues,...adjunct.issues]:[...adjunct.issues,...main.issues]);
    const tree=phrase('PARTICIPIAL_CONNECTION',0,tokens.length,main.verbIndex,{children,postposed,issues,hits:children.flatMap(n=>n.hits),roles:children.flatMap(n=>n.roles)});
    // Within a perception adjunct, a licensed ongoing action of its
    // object outranks the same words read as a reduced noun modifier.
    const perception=syntax0917&&scans(adjunct,n=>n.adjunct&&
     n.clauseData.construction==='PERCEPTION'&&n.clauseData.internalFrame==='frame.svoc.ing');
    const perfect=syntax0917&&scans(adjunct,n=>n.adjunct?.perfect);
    const peers=syntax0917&&adjunct.kind==='NONFINITE_COORDINATION';
    adjunctCandidates.push({...main,chunks,tree,issues,adjunctBoundary:boundary,
     compositionPriority:-1-Number(perception)-Number(perfect)-Number(peers)});
   }
  }
 }
 if(clause014&&(ingAt(0)||ppAt(0))){
  if(!r2&&ingAt(0)&&word(0)==='having'&&ppAt(1)&&comma!==null)return unsupported('cap.participial.perfect');
  for(let boundary=1;boundary<tokens.length-1;boundary++)attachAdjunct(boundary,false);
 }
 // Postposed adjuncts need a real comma. A trailing modifier, perception
 // complement or purpose phrase without one keeps its own attachment.
 if(clause014&&syntax0917&&comma>=2&&comma<tokens.length&&(ingAt(comma)||ppAt(comma)))attachAdjunct(comma,true);
 let candidates=ordinary;
 if(classroom){
  // An inverted auxiliary with a real subject can otherwise be swallowed
  // as a free relative, treating the same subject as lexical DO's object.
  const inverted=ordinary.filter(c=>c.tree.question?.inverted);
  if(inverted.length)candidates=ordinary.filter(c=>{
   if(c.subject?.nominal?.kind!=='NOMINAL_WHAT'||c.subject.nominal.gapRole!=='SUBJECT')return true;
   const nested=c.subject.children[0]?.clauseData;
   return !nested?.complement||!inverted.some(q=>q.verbIndex===c.verbIndex&&
    q.subject?.start===nested.complement.start&&q.subject.end===nested.complement.end);
  });
 }
 if(clause014){
  if(comma!==null&&comma>0&&comma<tokens.length){
   // Explicit-subject absolutes and adjuncts with an implicit/dummy matrix
   // controller are valid-English possibilities outside this feature's scope.
   const right=parseRange(comma,tokens.length);
   for(const subject of parseNP(0,'SUBJECT',{allowPostPP:false,allowRelative:false})){
    const start=subject.end,kind=ingAt(start)?'ING':ppAt(start)?'PP':null;
    // Do not stop at a shorter gerund NP when the full predicate
    // attaches that head as an object complement or a noun modifier.
    if(syntax0917&&kind&&subject.children.some(n=>n.nonfinite?.interpretation==='GERUND')&&
     adjunctCandidates.some(c=>!c.tree.postposed&&c.adjunctBoundary===comma&&
      scans(c.tree.children[0],n=>n.head===start&&n.nonfinite?.interpretation==='PARTICIPLE'&&
       ['NOUN_MODIFIER','OBJECT_COMPLEMENT'].includes(n.nonfinite.function))))continue;
    // A complete perfect adjunct can also start with a shorter gerund NP.
    // Its verb's selected gerund object is not a separate absolute subject.
    if(syntax0911&&subject.children.some(n=>n.nonfinite)&&adjunctCandidates.some(c=>
      c.adjunctBoundary===comma&&c.tree.children[0].adjunct?.perfect&&!c.issues.length&&
      scans(c.tree.children[0],n=>n.nonfinite?.function==='OBJECT'&&n.nonfinite.interpretation==='GERUND')))continue;
    if(kind&&start<comma&&right.length&&desertNonfinite(start,comma,0,{kind,interpretation:'PARTICIPLE',function:'ADVERBIAL_ADJUNCT',controller:subject}).length)return unsupported('cap.participial.absolute');
   }
   const prefixKind=ingAt(0)?'ING':ppAt(0)?'PP':null;
   if(prefixKind&&desertNonfinite(0,comma,0,{kind:prefixKind,interpretation:'PARTICIPLE',function:'ADVERBIAL_ADJUNCT'}).length){
    if(right.some(r=>scans(r.tree,n=>n.nominal?.kind.startsWith('EXTRAPOSED_SUBJECT'))))return unsupported('cap.participial.dummy.controller');
    if(tok(comma)?.lex.pos==='VERB'&&word(comma)===tok(comma).lex.lemma.toLowerCase()){
     const subject={start:comma,end:comma,head:null,kind:'IMPLICIT_SUBJECT',features:{person:2,number:'ANY'},issues:[],hits:[],roles:[],children:[]};
     if(predicateSingle(comma,subject,tokens.length,0,{finite:false}).some(r=>!r.issues.length))return unsupported('cap.participial.imperative.controller');
    }
   }
  }
  const matching=adjunctCandidates.filter(c=>c.adjunctBoundary===comma);
  const uniqueBoundaries=new Set(adjunctCandidates.map(c=>c.adjunctBoundary));
  if(matching.length)candidates=matching;
  else if(adjunctCandidates.length&&uniqueBoundaries.size===1&&!ordinary.some(c=>!c.issues.length)){
   // Without a comma, preserve a complete gerund subject with a local
   // agreement, determiner or case error. Splitting off its own object as
   // a new subject would manufacture a spurious missing-comma diagnosis.
   const gerundSubject=n=>n.nonfinite?.interpretation==='GERUND'&&n.nonfinite.function==='SUBJECT'||
     revisedRoles&&n.kind==='NP'&&n.children.some(gerundSubject);
   const gerunds=syntax0915&&comma===null?ordinary.filter(c=>c.subject?.children.some(gerundSubject)&&
     c.issues.every(i=>['SUBJECT_VERB_AGREEMENT','DETERMINER_REQUIRED','PRONOUN_CASE','ARTICLE_FORM',
       'DETERMINER_NUMBER_AGREEMENT','ARTICLE_COUNTABILITY_MISMATCH'].includes(i.code))):[];
   candidates=gerunds.length?gerunds:adjunctCandidates;
  }
  const preposedAtComma=n=>n.kind==='ADVERBIAL_CONNECTION'&&
   (n.children[0]?.kind==='CONNECTOR'&&n.children[1]?.end===comma||
    ['INVERTED_CONDITION','CORRELATIVE_COMPARISON'].includes(n.linkRole)&&n.children[0]?.end===comma);
  // A complete preposed clause may itself end in a content clause or
  // relative. A shorter competing split inside it is not a comma splice.
  const joined=syntax095&&comma!==null&&candidates.some(c=>preposedAtComma(c.tree));
  // A comma cannot manufacture a conjunction. Validate both sides, rather
  // than dropping either clause or removing the punctuation before parsing.
  if(comma!==null&&comma>0&&comma<tokens.length&&!matching.length&&!joined){
   const left=parseRange(0,comma),right=parseRange(comma,tokens.length);
   if(left.some(c=>!c.issues.length)&&right.some(c=>!c.issues.length))return invalid('COMMA_SPLICE');
   if(left.some(c=>!c.issues.length)&&(ingAt(comma)||ppAt(comma))&&nonfiniteOptions(comma,tokens.length,0,{kind:ppAt(comma)?'PP':'ING',interpretation:'PARTICIPLE',function:'ADVERBIAL_ADJUNCT'}).some(n=>n.end===tokens.length))return unsupported('cap.participial.postposed');
   if((ingAt(0)||ppAt(0))&&!candidates.length)return invalid('PARTICIPIAL_STRUCTURE');
   if(!candidates.length&&left.length&&right.length)return invalid('COMMA_SPLICE');
  }
  // Punctuation diagnostics are attached to each actual full parse before
  // selection; only a uniquely parsed missing boundary can be recovered.
  candidates=candidates.map(candidate=>{
   const validGap=comma!==null&&scans(candidate.tree,n=>n.adjunct?.boundary===comma||n.kind==='CLAUSE_COORDINATION'&&n.connectorIndex===comma||preposedAtComma(n));
   const missing=candidate.adjunctBoundary!==undefined&&comma===null;
   if((comma===null||validGap)&&!missing)return candidate;
   const indices=[Math.max(0,(comma??candidate.adjunctBoundary)-1),Math.min(tokens.length-1,comma??candidate.adjunctBoundary)];
   const problem={...issue(missing?'COMMA_MISSING':'COMMA_POSITION',[...new Set(indices)]),punctuation:true,recoverable:true,gapIndex:comma};
   const issues=issueUnique([...candidate.issues,problem]);
   return {...candidate,issues,tree:{...candidate.tree,issues}};
  });
 }

 if(!candidates.length)candidates.push(...imperative(0,tokens.length,0));

 // Whole-input valid parses dominate recovered ones. Stable production order is the school-grammar tie break.
 const priority=['frame.sv','frame.svc.adj','frame.svc.np','frame.svo','frame.svo.content','frame.svoo','frame.beLocative','frame.svoc.adj','frame.svoc.np','frame.svo.to','frame.svo.bare','frame.svoc.to','frame.svoc.bare'];
 const desertAttachmentPriority=c=>desert?(c.suffix?.hits.filter(h=>h.function==='PURPOSE').length??0):0;
 const whObjects=c=>{let n=0;const walk=x=>{if(x.question?.kind.startsWith('EMBEDDED'))n++;for(const ch of x.children??[])walk(ch);};walk(c.tree);return n;};
 const implicitRelatives=c=>{let count=0;const walk=n=>{if(n.relative?.markerOmitted)count++;for(const child of n.children??[])walk(child);};walk(c.tree);return count;};
 const nominalIfs=c=>{let count=0;const walk=n=>{if(n.nominal?.kind==="NOMINAL_IF")count++;for(const child of n.children??[])walk(child);};walk(c.tree);return count;};
 // Resolve Make him work's noun/verb ambiguity only within the root imperative parse.
 // Declarative perfect/causative and coordinated clauses keep their existing priorities.
 const imperativeTie=c=>c.mood==='IMPERATIVE'&&c.internalFrame==='frame.svoc.bare'? -1:0;
 const directQuestion=c=>polished&&word(0)==='what'&&c.tree.question?.kind==='DIRECT_WH'&&(classroom||!c.issues.length)
  ?(c.issues.length?1/(1+c.issues.length):c.tree.question.whRole==='OBJECT'?2:1):0;
 // When two licensed chains are equally close, prefer a form-only
 // correction over changing the printed verb (e.g. BE + past vs p.p.).
 // No passive candidate is generated unless the verb and arguments fit.
 const formRepairs=c=>c.issues.filter(i=>i.code==='AUXILIARY_FORM_REQUIRED'&&i.expectedFormId).length;
 const rankCandidates=rows=>rows.sort((a,b)=>(classroom?Number(!b.issues.length)-Number(!a.issues.length):0)||directQuestion(b)-directQuestion(a)||(a.mood==='IMPERATIVE'&&b.mood==='IMPERATIVE'?(a.issues.length-b.issues.length||imperativeTie(a)-imperativeTie(b)):0)||(corridor?nominalIfs(b)-nominalIfs(a):0)||(waterways?whObjects(b)-whObjects(a):0)||(desert?(a.interpretationPriority??0)-(b.interpretationPriority??0):0)||a.issues.length-b.issues.length||
  (registry.syntax0920&&a.issues.length?formRepairs(b)-formRepairs(a):0)||
  (corridor?implicitRelatives(a)-implicitRelatives(b):0)||(sky?((a.compositionPriority??2)-(b.compositionPriority??2)):0)||desertAttachmentPriority(a)-desertAttachmentPriority(b)||(learning?((priority.indexOf(a.internalFrame)<0?priority.length:priority.indexOf(a.internalFrame))-(priority.indexOf(b.internalFrame)<0?priority.length:priority.indexOf(b.internalFrame))||a.senseId.localeCompare(b.senseId)):0));

 // Test a missing link on the original cards, before trying to delete an
 // apparent duplicate object. Both sides must stand as finite sentences.
 // A gap is a diagnostic, never a synthetic connector or a LINK hit.
 // A split may not bypass the depth limit reached on the original input.
 if(syntax0918&&comma===null&&verbPositions.length>1&&
    candidates.every(c=>c.issues.some(i=>i.code==='PRONOUN_CASE'))&&
    !contentDepthExceeded&&!nonfiniteDepthExceeded){
  const standalone=c=>!c.issues.length&&c.subject&&c.subject.start<c.subject.end&&
   c.subject.kind!=='GAP'&&verbPositions.some(vi=>vi>=c.subject.end&&vi<=c.verbIndex);
  // Prefer two independent subjects to a split that must invent an
  // extra unmarked object gap (a noun can itself look like a verb).
  const omissions=n=>Number(!!n.relative?.markerOmitted)+(n.children??[]).reduce((sum,c)=>sum+omissions(c),0);
  const bestClause=(a,b)=>rankCandidates(parseRange(a,b).filter(standalone))[0];
  let split;
  for(let gap=2;gap<=tokens.length-2;gap++){
   if(verbPositions[0]>=gap||verbPositions.at(-1)<=gap||coord(gap)||coord(gap-1))continue;
   // Do not turn a real second subject into the first clause's object.
   if(!candidates.every(c=>c.issues.some(i=>i.code==='PRONOUN_CASE'&&i.cardIds.includes(tok(gap).cardInstanceId))))continue;
   const left=bestClause(0,gap);
   if(!left)continue;
   const right=bestClause(gap,tokens.length);
   if(!right)continue;
   const cost=omissions(left.tree)+omissions(right.tree);
   if(!split||cost<split.cost)split={left,right,cost,gap};
   if(!cost)break;
  }
  if(split&&!contentDepthExceeded&&!nonfiniteDepthExceeded){
   const {left,right,gap}=split;
   const children=[left.tree,{...right.tree,clauseRole:'COORDINATE',childClauseRole:'COORDINATE'}];
   const tree=phrase('UNLINKED_CLAUSES',0,tokens.length,left.verbIndex,{
    children,hits:children.flatMap(n=>n.hits),roles:children.flatMap(n=>n.roles)});
   const evidence=skyEvidence({...left,tree,chunks:children},{tokens,registry,candidateCount:1,workUnits:work,limits,punctuation});
   const messageKo='두 문장 사이에 and를 넣어 보세요.';
   const problem={...rawIssue('CLAUSE_CONNECTOR_REQUIRED',[]),id:'issue.0',messageKo,
    gap,position:gap,expected:'and',anchorId:tok(right.verbIndex).cardInstanceId};
   return {...evidence,status:'VALID_WITH_ISSUES',issues:[problem],messageKo};
  }
 }

 if(classroom&&!candidates.some(c=>!c.issues.length)){
  if(controlledDuplicate){
   const {objectGap,vi,overt}=controlledDuplicate;
   const problem=issue('DUPLICATE_OBJECT',[objectGap.head,vi,overt.head],{objectGap});
   return {...invalid(problem.code),messageKo:problem.messageKo,issues:[{id:'issue.0',...problem}]};
  }
  if(embeddedInversion&&!candidates.some(c=>c.issues.some(i=>i.code==='EMBEDDED_QUESTION_ORDER')))return invalid('EMBEDDED_QUESTION_ORDER',embeddedInversion);
  // Do not let a speculative gap in one parse invalidate a complete
  // recovered clause elsewhere. A spurious WHAT subject is the exception.
  if(duplicateObject&&candidates.every(c=>c.subject?.nominal?.kind==='NOMINAL_WHAT'))return invalid('DUPLICATE_OBJECT',duplicateObject);
  const last=tokens.length-1;
  if(word(last)==='to'&&(tok(last-1)?.lex.lemma==='have'||tok(last-1)?.senses.some(s=>s.frameBindings.some(b=>b.frameId.endsWith('.to'))))){
   return invalid('INCOMPLETE_INFINITIVE',cardIds(last-1,last+1));
  }
 }
 if(!candidates.length) {
  // A speculative deeply nested NP must not abort a valid sibling clause.
  if(nonfiniteDepthExceeded){const e=new Error('NONFINITE_DEPTH');e.code='ENGINE_LIMIT';throw e;}
  if(contentDepthExceeded){const e=new Error('CONTENT_DEPTH');e.code='ENGINE_LIMIT';throw e;}
  if(incompleteActivity){
   const {start,end}=incompleteActivity;
   const name=tokens.slice(start,end).map(t=>t.surface).join(' ');
   const result=invalid('MISSING_REQUIRED_COMPLEMENT',[tok(end).cardInstanceId]);
   result.messageKo=name+' 전체가 활동이에요. '+tok(end).surface+' 대신 그 활동을 설명하는 형용사(예: easy)를 써 보세요.';
   Object.assign(result.issues[0],{messageKo:result.messageKo,position:end});
   return result;
  }
  if(incompleteQuestion)return invalid('INCOMPLETE_INFINITIVE',incompleteQuestion);
  if(missingArgument)return invalid(missingArgument);
  if(partialAdvanced)return unsupported(partialAdvanced);
  if(classroom){
   if(beta&&selectionError?.position!=null)return {...invalid(selectionError.code),messageKo:selectionError.messageKo,issues:[{id:'issue.0',...selectionError}]};
   if(selectionError)return invalid(selectionError.code,selectionError.cardIds);
   // A complete relative may be the only predicate in a subject NP.
   // It cannot simultaneously be the finite predicate of the main clause.
   const fragment=parseNP(0,'SUBJECT',{depth:0}).find(n=>n.end===tokens.length&&!n.issues.length&&n.children.some(c=>c.relative));
   if(fragment)return invalid('MISSING_MAIN_PREDICATE',cardIds(fragment.start,fragment.end));
   const join=tokens.findIndex((_,i)=>coord(i));
   if(join>0){
    if(!verbPositions.some(i=>i<join))return invalid('MISSING_FINITE_VERB',cardIds(0,join));
    if(!verbPositions.some(i=>i>join))return invalid('MISSING_FINITE_VERB',cardIds(join+1,tokens.length));
   }
   if(verbPositions.length>1){
    for(let k=2;k<=tokens.length-2;k++)if(hasRole(k,'NP_SUBJECT')&&
       parseRange(0,k).some(c=>!c.issues.length)&&parseRange(k,tokens.length).some(c=>!c.issues.length)){
     return invalid('CLAUSE_CONNECTOR_REQUIRED',cardIds(k-1,k+1));
    }
   }
  }
  return invalid(subjectBeforeVerb?'MISSING_REQUIRED_COMPLEMENT':'CORE_WORD_ORDER');
 }
 rankCandidates(candidates);
 let best=candidates[0];
 // Only resolve the direct-object / bare complement ambiguity of the same
 // complete clause. A noun reading, a different attachment or a recovery
 // cannot promote a competing candidate.
 const direct=best.complement?.directObject;
 if(registry.causativeBarePolicy && !historicalReceipt && best.internalFrame==='frame.svoo' &&
    !best.issues.length && direct && direct.end===direct.start+1){
  const selected=registry.formById[tok(direct.head).selectionId];
  const lex=registry.lexemeById[selected?.lexemeId];
  if(lex?.pos==='VERB' && selected.surface.toLowerCase()===lex.lemma.toLowerCase()){
   best=candidates.find(c=>{
    const bare=c.complement?.complement;
    return c.construction==='CAUSATIVE' && c.internalFrame==='frame.svoc.bare' &&
     c.verbIndex===best.verbIndex && !c.issues.length && c.mood===best.mood &&
     c.complement.object.start===best.complement.indirectObject.start &&
     bare?.nonfinite?.formKind==='BARE' && bare.start===direct.start && bare.end===direct.end;
   })??best;
  }
 }
 // Compare only complete nominal analyses of the same matrix arguments.
 // A different dependency, PP attachment across the pair, or recovered
 // reading is never an alternative way to earn the harbor bonus.
 let interpretation;
 if(syntax0915&&!best.issues.length&&['frame.svoo','frame.svoc.np'].includes(best.internalFrame)){
  const pair=c=>[c.complement?.indirectObject??c.complement?.object,
   c.complement?.directObject??c.complement?.complement];
  const [first,second]=pair(best);
  if(first?.kind==='NP'&&second?.kind==='NP'&&first.end===second.start){
   const spans=n=>[n.start,n.end];
   const boundaries=(n,out=[])=>{
    if(n.clauseData)out.push(n.start,n.end,n.clauseData.verbIndex);
    for(const child of n.children??[])boundaries(child,out);
    return out.join(',');
   };
   const same=(a,b)=>a?.start===b?.start&&a?.end===b?.end&&a?.head===b?.head;
   const role=eachHead(second,personHead);
   const other=best.internalFrame==='frame.svoo'?'frame.svoc.np':'frame.svoo';
   const alternative=role&&eachHead(first,beneficiary)&&candidates.find(c=>
    c.internalFrame===other&&!c.issues.length&&c.verbIndex===best.verbIndex&&
    c.mood===best.mood&&same(c.subject,best.subject)&&same(pair(c)[0],first)&&
    same(pair(c)[1],second)&&boundaries(c.tree)===boundaries(best.tree));
   if(alternative&&harborTarget&&other==='frame.svoo')best=alternative;
   const recipient=best.internalFrame==='frame.svoo';
   const surface=n=>tokens.slice(n.start,n.end).map(t=>t.surface).join(' ');
   const a=surface(first),b=surface(second);
   const explanation=recipient?
    '받는 대상은 '+a+', 따로 제공되는 대상은 '+b+'입니다.':
    a+'의 역할이나 상태를 나타내는 말이 '+b+'인 5형식입니다.';
   const contrast=alternative?(recipient?
    ' 역할을 설명하는 뜻도 있지만 항구에서는 받는 뜻을 골랐어요.':
    ' 누군가를 위해 다른 사람을 찾아 주는 4형식으로도 읽을 수 있어요.'):
    !recipient&&harborTarget?' 항구에서는 누가 무엇을 받는지 드러내 보세요.':'';
   interpretation={selected:recipient?'SVOO':'SVOC',alternative:alternative?(recipient?'SVOC':'SVOO'):null,
    context:harborTarget?'HARBOR':'GENERAL',recipient,objectRanges:[spans(first),spans(second)],
    reasonKo:explanation+contrast,...(!recipient&&harborTarget?{exampleKo:'He makes children a book.'}:{})};
  }
 }
 if(sky){
  const evidence=skyEvidence(best,{tokens,registry,candidateCount:candidates.length,workUnits:work,limits,punctuation});
  return interpretation?{...evidence,interpretation}:evidence;
 }
 const recovered=best.issues.length>0;
 const issues=best.issues.map((i,n)=>({...i,id:`issue.${n}`}));
 const unlicensed=[...new Set(issues.filter(i=>i.code==='INVALID_ADVERB_TARGET').flatMap(i=>i.cardIds))];
 const nodes=[];
 const walk=(node,parentId)=>{
  if(node.end===node.start)return null;
  const id=`node.${nodes.length}`;
  const record={id,type:node.kind,cardIds:cardIds(node.start,node.end),headCardId:tok(node.head)?.cardInstanceId??null,scopeNodeId:parentId,connector:node.kind==='PP'?tok(node.start).cardInstanceId:null,grammaticalRole:node.npRole??null,...(node.gapRole?{gapRole:node.gapRole,antecedentCardId:tok(node.antecedentHead).cardInstanceId}:{}),children:[],...(node.verbPhrase?{verbPhrase:node.verbPhrase}:{})};nodes.push(record);
  record.children=node.children.map(child=>walk(child,id)).filter(Boolean);return id;
 };
 const root={id:'node.root',type:'CLAUSE',cardIds:tokens.map(t=>t.cardInstanceId),headCardId:tok(best.verbIndex).cardInstanceId,scopeNodeId:null,connector:null,children:[]};
 nodes.push(root);root.children=best.chunks.map(chunk=>walk(chunk,root.id)).filter(Boolean);
 const rawHits=best.chunks.flatMap(c=>c.hits);
 const uniqueHits=[...new Map(rawHits.map(h=>[h.evidenceKey,h])).values()];
 const grammarHits=[{id:'hit.mainFrame',tag:registry.frameById[best.internalFrame].tag,frameId:best.frameId,internalFrameId:best.internalFrame,comboImplemented:registry.frameById[best.internalFrame].comboImplemented!==false,scope:'MAIN_CLAUSE',scopeNodeId:root.id,cardIds:tokens.filter(t=>!unlicensed.includes(t.cardInstanceId)).map(t=>t.cardInstanceId),headCardId:tok(best.verbIndex).cardInstanceId,validity:recovered?'RECOVERED':'VALID',evidenceKey:'MAIN_CLAUSE:FRAME'},
 ...uniqueHits.map((h,i)=>({...h,id:`hit.modifier.${i}`,scope:'PHRASE',scopeNodeId:nodes.find(n=>n.cardIds.length===h.cardIds.length&&n.cardIds.every((id,i)=>id===h.cardIds[i]))?.id??root.id,validity:issues.some(is=>is.cardIds.some(id=>h.cardIds.includes(id)))?'RECOVERED':'VALID'}))];
 const verbPhraseEvidence=time?nodes.filter(n=>n.verbPhrase).map((n,i)=>{
  const vp=n.verbPhrase;delete n.verbPhrase;
  return {id:`vp.${i}`,clauseId:vp.lexicalIndex===best.verbIndex?'clause.main':`clause.embedded.${i}`,nodeId:n.id,cardIds:n.cardIds,range:[vp.start,vp.end],finiteCardId:vp.finiteIndex===null?null:tok(vp.finiteIndex).cardInstanceId,lexicalVerbCardId:tok(vp.lexicalIndex).cardInstanceId,auxiliaries:vp.auxiliaries.map(a=>({cardInstanceId:tok(a.index).cardInstanceId,role:a.role})),tenseFamily:vp.tenseFamily,aspects:vp.aspects,futureMarker:vp.futureMarker,chainWellFormed:vp.chainWellFormed,temporalEvidenceEligible:vp.finiteIndex!==null&&vp.chainWellFormed,issueIds:issues.filter(i=>i.code==='AUXILIARY_FORM_REQUIRED'&&i.cardIds.some(id=>n.cardIds.includes(id))).map(i=>i.id)};
 }):[];
 if(time)for(const vp of verbPhraseEvidence.filter(v=>v.temporalEvidenceEligible))for(const tag of [...(vp.tenseFamily==='PAST'?['TIME.PAST']:[]),...vp.aspects.map(a=>`TIME.${a}`),...(vp.futureMarker==='WILL'?['TIME.FUTURE_WILL']:[])])grammarHits.push({id:`hit.${vp.id}.${tag}`,tag,scope:'CLAUSE',scopeNodeId:vp.nodeId,cardIds:vp.cardIds,validity:'VALID',evidenceKey:`${tag}:${vp.id}`});
 const resolvedTokenRoles=[...new Map(best.chunks.flatMap(c=>c.roles).map(r=>[r.cardInstanceId,r])).values()];
 const argumentNode=np=>np?nodes.find(n=>n.type==='NP'&&n.grammaticalRole===np.npRole&&n.headCardId===tok(np.head).cardInstanceId)?.id:null;
 const dativeBinding=(learning?tok(best.verbIndex).senses.flatMap(s=>s.frameBindings):tok(best.verbIndex).sense.frameBindings).find(b=>b.frameId==='frame.svoo'&&b.runtimeReady);
 const correspondence=best.internalFrame==='frame.svo'&&dativeBinding?best.suffix.children.find(pp=>pp.kind==='PP'&&pp.preposition===dativeBinding.dativePreposition):null;
 const structures=correspondence?[{kind:'DATIVE_ALTERNATION',preposition:correspondence.preposition,schoolFrameId:'frame.svo',objectNodeId:argumentNode(best.complement),recipientCardIds:cardIds(correspondence.start+1,correspondence.end),ppCardIds:cardIds(correspondence.start,correspondence.end)}]:[];
 return {status:recovered?'VALID_WITH_ISSUES':'VALID',rootNodeId:root.id,mainClauseId:'clause.main',mainFrameId:best.frameId,nodes,
  clauses:[{id:'clause.main',nodeId:root.id,frameId:best.frameId,internalFrameId:best.internalFrame,subjectNodeId:argumentNode(best.subject),verbCardId:tok(best.verbIndex).cardInstanceId,objectNodeId:best.internalFrame==='frame.svo'?argumentNode(best.complement):null,indirectObjectNodeId:argumentNode(best.complement.indirectObject),directObjectNodeId:argumentNode(best.complement.directObject)}],structures,
  resolvedTokenRoles,grammarHits,issues,...(time?{verbPhrases:verbPhraseEvidence}:{}),evidenceMarks:grammarHits.map(h=>({evidenceKey:h.evidenceKey,cardIds:h.cardIds})),
  ambiguities:candidates.length>1?[{type:'EQUIVALENT_FULL_COVERAGE_ANALYSES',candidateCount:candidates.length,normalizedTo:best.frameId,selectionPolicy:learning?'fewest-issues/fixed-school-frame/sense-id':'legacy-order',noteKo:'동일 카드의 수식·전치사구는 한 번만 계산합니다.'}]:[],
  coverage:{consumedCardIds:tokens.map(t=>t.cardInstanceId),issueAffectedCardIds:[...new Set(issues.flatMap(i=>i.cardIds))],unlicensedCardIds:unlicensed},
  diagnostics:{workUnits:work,candidateCount:candidates.length,limits:LIMITS},messageKo:recovered?'문장 구조 확인':'완전한 문장!',
 };
}
