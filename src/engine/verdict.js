import {APP_VERSION} from '../appVersion.js';
import {PREVIOUS_GRADING,isSubmissionPolicy} from '../data/betaPolicy.js';
import {gradingRegistry as registry,makeToken} from '../data/language/index.js';
import {GRAMMAR_GUIDE} from '../data/grammarGuideData.js';
import {formatSentence} from '../punctuation.js';
import {practiceOrigin} from './practiceSession.js';

// Public vocabulary of the export format. Unknown codes are omitted, not
// echoed, even if an imported profile puts user text in a diagnostics field.
const issueCodes=new Set(`ARTICLE_COUNTABILITY_MISMATCH ARTICLE_FORM ASPECT_USAGE AS_REQUIRES_POSITIVE_DEGREE
 AUXILIARY_FORM_REQUIRED BARE_COMPLEMENT_REQUIRED BE_FORM_REQUIRED CAUSATIVE_BASE_REQUIRED
 CLAUSE_CONNECTOR_REQUIRED COMMA_MISSING COMMA_POSITION COMMA_SPLICE COMPARISON_FORM_MISMATCH
 COMPARISON_STANDARD_REQUIRED CORE_WORD_ORDER DATIVE_ORDER DETERMINER_NUMBER_AGREEMENT DETERMINER_REQUIRED
 DOUBLE_COMPARISON_MARKING DUPLICATE_INFINITIVE_TO DUPLICATE_OBJECT EMBEDDED_QUESTION_ORDER
 EXTRA_WORD FINITE_PAST_REQUIRED FINITE_PRESENT_REQUIRED GERUND_REQUIRED IMPERATIVE_BASE_REQUIRED INCOMPLETE_INFINITIVE
 INFINITIVE_BASE_REQUIRED INVALID_ADVERB_TARGET MANNER_ADVERB_REQUIRED MISPLACED_ADVERB
 MISSING_COPULA MISSING_DIRECTION_TO MISSING_FINITE_VERB MISSING_GOVERNED_PREPOSITION
 MISSING_INFINITIVE_TO MISSING_MAIN_PREDICATE MISSING_PLACE_PREPOSITION MISSING_REQUIRED_COMPLEMENT
 MISSING_SUBJECT MODAL_BASE_REQUIRED OBJECT_TO_REQUIRED PARTICIPIAL_STRUCTURE PASSIVE_TO_REQUIRED
 PRONOUN_CASE RECIPIENT_THEME_REQUIRED RELATIVE_MARKER_ANTECEDENT SUBJECT_VERB_AGREEMENT
 SUPERLATIVE_FORM_OR_DETERMINER UNFINISHED_CLAUSE UNNECESSARY_DIRECTION_TO UNSELECTED_BE VERB_ORDER`.split(/\s+/));
const tags=new Set([...Object.keys(GRAMMAR_GUIDE),...Object.keys(registry.grammarTags),
 'COMPARISON.MULTIPLIER','ADVERB.TWICE','QUANTIFIER.MORE','QUANTIFIER.MOST']);
const allowed=(value,values)=>values.includes(value)?value:null;
const int=(n,min,max)=>Number.isSafeInteger(n)&&min<=n&&n<=max?n:null;
const list=v=>Array.isArray(v)?v:[];
const bool=v=>typeof v==='boolean'?v:null;
const version=(value,mask)=>typeof value==='string'&&mask.test(value)?value:null;

// Expose the decision, not free text from imported saves. Ranges index the
// two independent constituents in the original token array, end exclusive.
function reading(value,n){
 if(!value)return {};
 const {selected,alternative,context,objectRanges}=value;
 const frames=['SVOO','SVOC'];
 if(!frames.includes(selected)||!['GENERAL','HARBOR'].includes(context)||
    !Array.isArray(objectRanges)||objectRanges.length!==2||
    !objectRanges.every(r=>Array.isArray(r)&&r.length===2&&int(r[0],0,n-1)!==null&&int(r[1],r[0]+1,n)!==null)||
    objectRanges[0][1]>objectRanges[1][0])return {};
 return {interpretation:{selected,alternative:allowed(alternative,frames),context,
    recipient:bool(value.recipient),objectRanges:objectRanges.map(([start,end])=>[start,end]),
    reason:selected==='SVOC'?'OBJECT_PREDICATION':
      (alternative==='SVOC'&&context==='HARBOR'?'HARBOR_RECIPIENT_THEME':'RECIPIENT_THEME')}};
}

// Only card positions and closed role enums leave the local receipt.
// Never include internal IDs or copy arbitrary text from an imported save.
function participles(analysis,tokens){
 const position=id=>id?tokens.findIndex(t=>t.cardInstanceId===id)+1:0;
 const roles=['ADVERBIAL_ADJUNCT','NOUN_MODIFIER','SUBJECT_COMPLEMENT','OBJECT_COMPLEMENT','MANNER','ACTIVITY'];
 const heads=list(analysis.formUses).flatMap(use=>{
  if(!roles.includes(use?.function)||!['ING','PP'].includes(use.resolvedMorphology)||
     !position(use.formCardId)||!['VALID','RECOVERED'].includes(use.validity))return [];
  return [{position:position(use.formCardId),form:use.resolvedMorphology,role:use.function,
   target:position(use.targetHeadCardId)||null,valid:use.validity==='VALID'}];
 });
 return heads.length?{participles:heads}:{};
}

export function verdict(record,practice=null){
 const source=practice??record;
 const origin=practiceOrigin(source);
 if(!origin)return null;
 const s=source.sentenceSnapshot;
 const tokens=origin.slots.map(({cardDefId,selection:{formId:selectionId,fixedCase,fixedTense}},index)=>{
  const {surface}=makeToken('practice.'+index,cardDefId,selectionId,index,registry,fixedCase||fixedTense);
  return {surface,cardDefId,selectionId,fixedCase,fixedTense};
 });
 const punctuation=list(s.punctuation).map(({gapIndex})=>({kind:'COMMA',gapIndex}));
 const text=formatSentence({orderedTokens:tokens,punctuation});
 const a=source.analysis??source;
 const policy=s.gradingPolicy??a.credit?.policy;
 const context=record.practiceContext??{};
 const issues=list(a.issues).filter(i=>issueCodes.has(i?.code)).map(i=>{
  const gap=int(i.gap,0,tokens.length);
  if(gap!==null)return {code:i.code,gapIndex:gap};
  const positions=s.orderedTokens.flatMap((t,n)=>t.cardInstanceId&&list(i.cardIds).includes(t.cardInstanceId)?[n+1]:[]);
  const pos=int(i.position,0,tokens.length-1);
  return {code:i.code,positions:positions.length||pos===null?positions:[pos+1]};
 });
 const hits=list(a.grammarHits??a.scoreableTags).map(h=>h?.tag??h).filter(tag=>tags.has(tag));
 return {schema:'syntax-atlas-verdict-v1',source:practice?'practice':'record',
  appVersion:practice?APP_VERSION:allowed(context.appVersion,[APP_VERSION,'0.90.21','0.90.20','0.90.19','0.90.18','0.90.17','0.90.16','0.90.15','0.90.14','0.90.13','0.90.12','0.90.11','0.90.10']),
  gradingPolicy:isSubmissionPolicy(policy)||policy===PREVIOUS_GRADING?policy:null,
  languagePolicy:version(s.languageVersion??a.languagePolicyVersion,/^0\.(?:[1-9]|1[01249])\.[012]$/),
  stageId:version(context.stageId,/^stage\.(?:0[1-9]|10|final)$/),
  battleNumber:int(context.battleNumber,1,50),difficulty:int(context.difficulty,1,2),
  sentence:text.charAt(0).toUpperCase()+text.slice(1)+'.',tokens,punctuation,
  status:allowed(a.status,['VALID','INVALID_CORE','VALID_WITH_ISSUES','UNSUPPORTED','ENGINE_ERROR']),
  grade:allowed(a.credit?.grade,['FULL','MINOR','LOCAL','FRAGMENT','ZERO']),
  issues,...reading(a.interpretation,tokens.length),...participles(a,s.orderedTokens),grammarHits:[...new Set(hits)],
  ...(!practice?{regionCount:int(record.regionCount,0,1),suppressed:bool(record.turnEndReceipt?.suppressed)}:{})};
}

export const reviewReasons=Object.freeze({
 ZERO:'0점이 이상해요',DEDUCTION:'감점 이유가 궁금해요',FRAME:'문장 형식이 달라요',
 RUNE:'룬이 안 터졌어요',TARGET:'목표 문법이 안 나왔어요',OTHER:'기타'
});
// A practice result needs its own frame. Never fall back to the original
// attack's interpretation, or include free text from the surrounding record.
const frameIds=new Set(['frame.svc','frame.svoc',...Object.keys(registry.frameById)]);
export function reviewVerdict(record,practice=null,reason){
 if(typeof reason!=='string'||!Object.hasOwn(reviewReasons,reason))return null;
 if(practice&&!practiceOrigin(record))return null;
 const body=verdict(record,practice);
 if(!body)return null;
 const frame=practice?practice.analysis?.mainFrameId:record.mainFrameId;
 return {schema:'syntax-atlas-review-v1',reason,mainFrameId:frameIds.has(frame)?frame:null,verdict:body};
}
