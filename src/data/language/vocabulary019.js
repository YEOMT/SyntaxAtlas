/** Reviewed lexical registrations for new runs. No sentence answer table is used.
 * The caller freezes this derived registry; all older registries remain intact.
 */
export const VOCABULARY019_POLICY = 'vocabulary.0.19.0';
export const VOCABULARY019_EXCLUDED = Object.freeze(['information','technology','environment','interesting']);
export const VOCABULARY019_MULTI_POS = Object.freeze(['help','work','change','plan','answer','watch','show','hard','fast','well','clean','dream','picture']);

export function addVocabulary019(base) {
 const data=structuredClone(base);
 data.languagePolicyVersion='0.19.0';data.vocabularyPolicy=VOCABULARY019_POLICY;
 const card=lemma=>data.cards.find(c=>c.id===`card.${lemma}`);
 const primary=lemma=>data.lexemes.find(l=>l.id===card(lemma)?.lexemeId);
 const sense=lex=>data.senses.find(s=>s.id===lex.senseIds[0]);
 function lexeme(lemma,pos,glossKo,vocabBand,usageNoteKo,{secondary=false}={}) {
  const id=`lex.${lemma}.${pos.toLowerCase()}`,sid=`${id}.sense.basic`;
  if(data.lexemes.some(l=>l.id===id))throw new Error(`Duplicate vocabulary registration: ${id}`);
  const lex={id,lemma,pos,glossKo,vocabBand,runtimeReady:true,secondaryOnly:secondary,morphologyId:`morph.${lemma}.${pos.toLowerCase()}`,senseIds:[sid],frameIds:[],formIds:[],usageNoteKo};
  data.lexemes.push(lex);
  data.senses.push({id:sid,lexemeId:id,glossKo,countability:null,semanticTags:[],frameBindings:[],futureFrameBindings:[],contextualBareRoles:[],runtimeReady:true,requiredCapabilityIds:['cap.present.basic'],usageNoteKo,curation:'VOCABULARY_0.19_REVIEWED'});
  if(!secondary){
   if(card(lemma))throw new Error(`Duplicate physical card: card.${lemma}`);
   const starterEligible=pos!=='VERB';
   data.cards.push({id:`card.${lemma}`,lexemeId:id,cardKind:'WORD',displayCategory:pos,baseScore:10,rarity:'COMMON',runtimeReady:true,starterEligible,rewardWeight:1,shopEligible:true,availability:{runtimeReady:true,starterEligible,rewardWeight:1,shopEligible:true}});
  }
  return lex;
 }
 function form(lex,suffix,surface,features,roles,labelKo,capability='cap.present.basic') {
  const id=`form.${lex.lemma}.${lex.secondaryOnly?`${lex.pos.toLowerCase()}.`:''}${suffix}`;
  if(data.forms.some(f=>f.id===id))throw new Error(`Duplicate form: ${id}`);
  lex.formIds.push(id);lex.defaultFormId??=id;
  data.forms.push({id,formId:id,lexemeId:lex.id,surface,grammaticalFeatures:features,allowedRoleCandidates:roles,labelKo,runtimeReady:true,requiredCapabilityIds:[capability]});
  return id;
 }
 function noun(lemma,gloss,band,plural,{barePP=[],note}={}) {
  const countability=plural?'COUNT':'MASS';
  const usage=note??(plural?'대표 가산 용법: 단수에는 한정사를 쓰고 복수형도 사용할 수 있습니다.':'이 뜻에서는 셀 수 없는 명사입니다. 부정관사나 복수형을 쓰지 않습니다.');
  const lex=lexeme(lemma,'NOUN',gloss,band,usage);
  lex.relativeAntecedentClass='THING';
  Object.assign(sense(lex),{countability,referent:'THING',semanticTags:['THING'],contextualBareRoles:barePP.length?[{role:'PP_OBJECT',prepositions:barePP}]:[]});
  form(lex,'singular',lemma,{number:'SINGULAR',countability},['NOUN_HEAD'],plural?'단수':'셀 수 없는 명사');
  if(plural)form(lex,'plural',plural,{number:'PLURAL',countability},['NOUN_HEAD'],'복수');
 }
 for(const row of [
  ['family','가족','BEGINNER','families',{note:'하나의 가족을 뜻하는 단수 집합명사입니다. a family / families를 사용합니다.'}],
  ['money','돈','BEGINNER',null],
  ['habit','습관','STANDARD','habits'],['dream','꿈','STANDARD','dreams'],['goal','목표','STANDARD','goals'],['chance','기회','STANDARD','chances'],
  ['effort','노력·시도','STANDARD','efforts',{note:'개별적인 노력·시도를 세는 가산 용법을 지원합니다. 일반 영어의 모든 불가산 용법을 다루지는 않습니다.'}],
  ['skill','기술·기능','STANDARD','skills',{note:'한 가지 기술·기능을 세는 가산 용법을 지원합니다. a skill / skills.'}],
  ['courage','용기','ADVANCED',null],['freedom','자유','ADVANCED',null],['attitude','태도','ADVANCED','attitudes'],
  ['duty','의무·근무','ADVANCED','duties',{barePP:['on'],note:'의무는 가산 명사입니다. on duty에서는 근무 중이라는 전치사구에 관사를 생략할 수 있습니다.'}],
  ['purpose','목적','ADVANCED','purposes',{barePP:['on'],note:'목적은 가산 명사입니다. on purpose에서는 관사 없는 전치사구를 허용합니다.'}],
  ['justice','정의','ADVANCED',null],['solution','해결책','ADVANCED','solutions'],['patience','인내심','ADVANCED',null],
 ])noun(...row);

 function verb(lemma,gloss,band,surfaces,frames,{secondary=false,dative,note}={}) {
  const frameNames={'frame.sv':'1형식','frame.svo':'3형식','frame.svoo':'4형식','frame.svoc.to':'목적어 + to부정사(5형식)','frame.svo.to':'to부정사 목적어','frame.svo.content':'that 내용절 목적어'};
  const lex=lexeme(lemma,'VERB',gloss,band,note??`지원 용법: ${frames.map(id=>frameNames[id]).join(', ')}.`,{secondary});
  lex.frameIds=[...frames];
  sense(lex).frameBindings=frames.map(frameId=>{
   const binding={frameId,runtimeReady:true,requiredCapabilityIds:['cap.present.basic']};
   if(frameId==='frame.svo')binding.passiveAlternatives=[{frameId:'frame.sv',promotion:'DIRECT_OBJECT'}];
   if(frameId==='frame.svoo'){
    binding.dativePreposition=dative;
    binding.passiveAlternatives=[...(lemma==='buy'?[]:[{frameId:'frame.svo',promotion:'INDIRECT_OBJECT'}]),{frameId:'frame.sv',promotion:'DIRECT_OBJECT',requiredPreposition:dative}];
   }
   if(frameId==='frame.svoc.to')binding.passiveAlternatives=[{frameId:'frame.svc.to',promotion:'OBJECT'}];
   if(frameId==='frame.svo.content')binding.requiresThat=true;
   return binding;
  });
  const [third,past,pp,ing]=surfaces;
  form(lex,'present',lemma,{tense:'PRESENT',number:'NON_3_SINGULAR',person:null},['FINITE_VERB'],'원형');
  form(lex,'third',third,{tense:'PRESENT',number:'SINGULAR',person:3},['FINITE_VERB'],'현재 · 3인칭 단수');
  form(lex,'past',past,{tense:'PAST'},['FINITE_VERB'],'과거');
  form(lex,'pp',pp,{tense:'PAST_PARTICIPLE'},['PARTICIPLE'],'과거분사 · p.p.');
  form(lex,'ing',ing,{tense:'PRESENT_PARTICIPLE'},['PARTICIPLE'],'-ing형');
  return lex;
 }
 for(const row of [
  ['buy','사다','BEGINNER',['buys','bought','bought','buying'],['frame.svo','frame.svoo'],{dative:'for'}],
  ['meet','만나다','BEGINNER',['meets','met','met','meeting'],['frame.sv','frame.svo']],
  ['teach','가르치다','BEGINNER',['teaches','taught','taught','teaching'],['frame.sv','frame.svo','frame.svoo','frame.svoc.to'],{dative:'to',note:'teach / teach music / teach us music / teach us to read. 목적어 뒤 동작 보어는 to + 원형을 씁니다.'}],
  ['bring','가져오다','STANDARD',['brings','brought','brought','bringing'],['frame.svo','frame.svoo'],{dative:'to'}],
  ['lend','빌려주다','STANDARD',['lends','lent','lent','lending'],['frame.svo','frame.svoo'],{dative:'to'}],
  ['invite','초대하다','STANDARD',['invites','invited','invited','inviting'],['frame.svo','frame.svoc.to']],
  ['accept','받아들이다','STANDARD',['accepts','accepted','accepted','accepting'],['frame.svo']],
  ['admire','존경하다','ADVANCED',['admires','admired','admired','admiring'],['frame.svo']],
  ['reject','거절하다','ADVANCED',['rejects','rejected','rejected','rejecting'],['frame.svo']],
  ['reduce','줄이다','ADVANCED',['reduces','reduced','reduced','reducing'],['frame.svo']],
  ['achieve','이루다','ADVANCED',['achieves','achieved','achieved','achieving'],['frame.svo']],
  ['expect','예상하다·기대하다','ADVANCED',['expects','expected','expected','expecting'],['frame.svo','frame.svo.to','frame.svo.content','frame.svoc.to'],{note:'명사구·to부정사·명시적 that 내용절을 목적어로 받거나, 목적어 + to부정사를 씁니다. 목적어 뒤 원형만은 허용하지 않습니다.'}],
 ])verb(...row);

 function comparison(lex,forms) {
  const inflected=Array.isArray(forms),periphrastic=forms==='more_most';
  lex.comparisonPolicy={strategy:inflected?'INFLECTED':'PERIPHRASTIC',gradable:inflected||periphrastic,allowMore:periphrastic,allowMost:periphrastic};
  if(inflected)for(const [i,degree]of ['COMPARATIVE','SUPERLATIVE'].entries()){
   lex.comparisonPolicy[i?'superlativeFormId':'comparativeFormId']=form(lex,degree.toLowerCase(),forms[i],{degree},[lex.pos],i?'최상급':'비교급','cap.comparison');
  }
 }
 for(const [lemma,gloss,band,comparisons]of [
  ['nice','좋은·친절한','BEGINNER',['nicer','nicest']],['clean','깨끗한','BEGINNER',['cleaner','cleanest']],['bright','밝은·영리한','BEGINNER',['brighter','brightest']],
  ['honest','정직한','STANDARD','more_most'],['brave','용감한','STANDARD',['braver','bravest']],['healthy','건강한','STANDARD',['healthier','healthiest']],['careful','조심스러운','STANDARD','more_most'],['simple','간단한','STANDARD',['simpler','simplest']],
  ['valid','타당한·유효한','ADVANCED','positive_only'],['stable','안정적인','ADVANCED','more_most'],['equal','동등한','ADVANCED','positive_only'],['logical','논리적인','ADVANCED','more_most'],['sincere','진심 어린','ADVANCED','more_most'],
 ]){
  const lex=lexeme(lemma,'ADJECTIVE',gloss,band,comparisons==='positive_only'?'이 대표 뜻에서는 원급 형용사만 제공합니다.':comparisons==='more_most'?'비교급·최상급은 별도 more·most 카드와 함께 만듭니다.':'등록된 비교급·최상급 형태를 선택할 수 있습니다.');
  form(lex,'base',lemma,{degree:'POSITIVE'},['ADJECTIVE'],'기본형');comparison(lex,comparisons);
 }
 for(const [lemma,gloss,band,positions,auxiliary]of [
  ['again','다시','BEGINNER',['END'],false],['soon','곧','STANDARD',['FRONT','PRE_VERB','END'],true],
  ['easily','쉽게','STANDARD',['PRE_VERB','END'],true],['deeply','깊이','ADVANCED',['PRE_VERB','END'],true],['firmly','단호하게·굳게','ADVANCED',['PRE_VERB','END'],true],['widely','널리','ADVANCED',['PRE_VERB','END'],true],
 ]){
  const labels={FRONT:'문장 앞',PRE_VERB:'일반동사 앞',END:'문장 끝'};
  const lex=lexeme(lemma,'ADVERB',gloss,band,`허용 위치: ${positions.map(p=>labels[p]).concat(auxiliary?['조동사 뒤']:[]).join(', ')}. 모든 형용사·부사를 수식하는 정도부사는 아닙니다.`);
  sense(lex).adverbPolicy={positions:[...positions],...(auxiliary?{auxiliaryPositions:['AFTER_AUXILIARY']}:{})};
  form(lex,'base',lemma,{degree:'POSITIVE'},['ADVERB'],'기본형');comparison(lex,['again','soon'].includes(lemma)?'positive_only':'more_most');
 }

 for(const [lemma,gloss,band,surfaces,frames,label,description,examples]of [
  ['clean','청소하다','BEGINNER',['cleans','cleaned','cleaned','cleaning'],['frame.svo'],'형·동','형용사: 깨끗한 / 동사: 청소하다',['The school is clean.','I clean the school.']],
  ['dream','꿈꾸다','STANDARD',['dreams','dreamed','dreamed','dreaming'],['frame.sv'],'명·동','명사: 꿈(가산) / 동사: 꿈꾸다',['I have a dream.','She dreams.']],
  ['picture','상상하다','BEGINNER',['pictures','pictured','pictured','picturing'],['frame.svo'],'명·동','명사: 그림·사진(가산) / 동사: 상상하다',['I like pictures.','She pictures her family.']],
 ]){
  const lex=verb(lemma,gloss,band,surfaces,frames,{secondary:true,note:lemma==='dream'?'자동사 dream / dream of + 명사구. 과거와 과거분사는 dreamed를 사용합니다.':lemma==='picture'?'상상하다의 타동사 용법입니다. 목적어 + -ing 지각 구문은 추가하지 않습니다.':'clean + 목적어: ~을 청소하다.'});
  const c=card(lemma);c.secondaryLexemeIds=[...(c.secondaryLexemeIds??[]),lex.id];c.dualUsage={label,description,examples};
 }
 for(const lemma of ['story','gift'])primary(lemma).vocabBand='BEGINNER';
 for(const lemma of ['create','improve','develop','change','protect','culture','decision','result','method'])primary(lemma).vocabBand='STANDARD';
 for(const lemma of VOCABULARY019_EXCLUDED){
  const c=card(lemma);Object.assign(c,{starterEligible:false,rewardWeight:0,shopEligible:false});
  Object.assign(c.availability,{starterEligible:false,rewardWeight:0,shopEligible:false});
 }
 for(const lemma of [...VOCABULARY019_MULTI_POS,'buy','teach','bring','lend','invite','expect']){
  const c=card(lemma);if(c.rarity==='COMMON')c.rarity='UNCOMMON';
 }
 data.morphologies=data.lexemes.map(l=>({id:l.morphologyId,lexemeId:l.id,formIds:[...l.formIds]}));
 for(const [rows,key]of [['lexemes','lexemeById'],['senses','senseById'],['forms','formById'],['cards','cardById'],['morphologies','morphologyById']])data[key]=Object.fromEntries(data[rows].map(x=>[x.id,x]));
 data.cardDefinitions=data.cards;
 return data;
}
