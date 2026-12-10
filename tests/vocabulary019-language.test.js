import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registryForVersion,createSentenceSnapshot} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';
import {resolveAttack} from '../src/engine/stage.js';
import {scoreableAnalysis} from '../src/engine/comboEligibility.js';
import {initialFateThreads,resolveFateThreads} from '../src/engine/fateThreads.js';
import {matchFinaleTask} from '../src/game/finaleTasks.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {WORD_RARITY_POLICY} from '../src/data/wordPolishPolicy.js';
import {stageForRun,getEncounter} from '../src/data/stages.js';

// User-supplied expectations are test inputs only, never imported by the game.
const qa=JSON.parse(fs.readFileSync(new URL('./fixtures/vocabulary019-qa.json',import.meta.url),'utf8'));
const current=()=>registryForVersion('0.19.0');
const summarized=a=>({status:a.status,frame:a.mainFrameId,hits:a.grammarHits.map(h=>h.tag),issues:a.issues.map(i=>i.code),diagnostics:a.diagnostics});
function checkExpectation(c,a,snapshot){
 const detail=JSON.stringify({id:c.id,sentence:c.sentence,...summarized(a)});
 assert.equal(a.status,c.status,detail);
 if(c.frame)assert.equal(a.mainFrameId,c.frame,detail);
 if(c.hit)assert.ok(a.grammarHits.some(h=>h.tag===c.hit),detail);
 if(c.issue)assert.ok(a.issues.some(i=>i.code===c.issue),detail);
 if(c.pos){
  const target=snapshot.orderedTokens.filter(t=>['card.clean','card.dream','card.picture'].includes(t.cardDefId));
  assert.equal(target.length,1,'POS assertion must name the intended multipurpose physical card: '+detail);
  const roles=a.resolvedTokenRoles.filter(r=>r.cardInstanceId===target[0].cardInstanceId);
  assert.ok(roles.some(r=>r.selectedPos===c.pos),JSON.stringify({detail,roles}));
  assert.ok(roles.every(r=>!r.selectedPos||r.selectedPos===c.pos),'One physical card must not resolve to two POS');
 }
}

test('0.19 supplied expectations retain all 120 cases and original status distribution',()=>{
 assert.equal(qa.cases.length,120);
 assert.equal(new Set(qa.cases.map(c=>c.id)).size,120);
 assert.deepEqual(Object.fromEntries(['VALID','VALID_WITH_ISSUES','INVALID_CORE'].map(status=>[status,qa.cases.filter(c=>c.status===status).length])),{VALID:108,VALID_WITH_ISSUES:9,INVALID_CORE:3});
});

for(const c of qa.cases)test('0.19 supplied grammar '+c.id+' '+c.sentence,()=>{
 const registry=current(),textSnapshot=snapshotFromText(c.sentence,{registry});
 assert.ok(textSnapshot.orderedTokens.every(t=>registry.cardById[t.cardDefId]),'Every input word must have a registered physical card: '+c.sentence);
 checkExpectation(c,analyzeSentence(textSnapshot,registry),textSnapshot);
 const cards=textSnapshot.orderedTokens.map((t,i)=>({instanceId:c.id+'.copy.'+i,cardDefId:t.cardDefId,polishLevel:0,specialEffectId:null}));
 assert.equal(new Set(cards.map(card=>card.instanceId)).size,cards.length,'Repeated words require independent copies');
 const snapshot=createSentenceSnapshot(cards.map((card,i)=>({cardInstanceId:card.instanceId,selection:textSnapshot.orderedTokens[i].selectionId})),cards,{languageVersion:'0.19.0',punctuation:textSnapshot.punctuation});
 const analysis=analyzeSentence(snapshot,registry);
 checkExpectation(c,analysis,snapshot);
 if(['VALID','VALID_WITH_ISSUES'].includes(analysis.status))assert.deepEqual([...analysis.coverage.consumedCardIds].sort(),cards.map(card=>card.instanceId).sort(),'No duplicate or unconsumed physical card');
 assert.deepEqual(JSON.parse(JSON.stringify(analysis)),analysis,'Attack analysis remains serializable');
});

test('0.19 old vocabulary grammar evidence and unsupported preposition like stay identical',()=>{
 const prior=registryForVersion('0.14.0'),registry=current();
 // The new picture VERB sense is explicitly intended to make these previously
 // invalid sentences valid; the 120 contract cases above assert that addition.
 const sentences=[...qa.cases.filter(c=>!['SA19-077','SA19-079'].includes(c.id)&&snapshotFromText(c.sentence,{registry:prior}).orderedTokens.every(t=>t.cardDefId)).map(c=>c.sentence),
  'She is like me.','I feel like reading.','He runs like a child.',
  'Seeing you, I smiled.','Helped by you, I smiled.','I would help you if I had time.',
  'I have been reading.','I am at school.','I work very hard.','I work too.','I was a clearly big student.'];
 for(const sentence of [...new Set(sentences)]){
  const oldAnalysis=analyzeSentence(snapshotFromText(sentence,{registry:prior}),prior);
  const newAnalysis=analyzeSentence(snapshotFromText(sentence,{registry}),registry);
  // Metadata identifies the new vocabulary policy, but grammar roles/evidence
  // for already supported words must not change merely because it is new.
  for(const field of ['status','mainFrameId','grammarHits','issues','coverage'])assert.deepEqual(newAnalysis[field],oldAnalysis[field],sentence+' '+field);
  const oldSnapshot=snapshotFromText(sentence,{registry:prior});
  const pictureIds=oldSnapshot.orderedTokens.filter(t=>t.cardDefId==='card.picture').map(t=>t.cardInstanceId);
  const normalizedRoles=newAnalysis.resolvedTokenRoles.map(role=>{
   if(!pictureIds.includes(role.cardInstanceId))return role;
   // Intentional v0.19 addition: old noun picture now declares its selected
   // noun sense explicitly because the same card also offers a verb sense.
   assert.equal(role.selectedPos,'NOUN');assert.equal(role.selectedLexemeId,'lex.picture.noun');
   const {selectedPos,selectedLexemeId,...oldFields}=role;
   return {...oldFields,labelKo:oldFields.labelKo.replace(' · 명사','')};
  });
  assert.deepEqual(normalizedRoles,oldAnalysis.resolvedTokenRoles,sentence+' resolvedTokenRoles');
 }
});

test('0.19 picture adds the approved verb use while historical noun-only policy stays frozen',()=>{
 for(const sentence of ['I picture my school.','She pictures her family.']){
  const old=registryForVersion('0.14.0'),next=current();
  assert.equal(analyzeSentence(snapshotFromText(sentence,{registry:old}),old).status,sentence.includes('family')?'UNSUPPORTED':'INVALID_CORE');
  assert.equal(analyzeSentence(snapshotFromText(sentence,{registry:next}),next).status,'VALID');
 }
});

test('0.19 article exception reads the adjacent surface, not the noun or every h word',()=>{
 for(const [sentence,status]of [
  ['I have an honest answer.','VALID'],['I have a honest answer.','VALID_WITH_ISSUES'],
  ['I have a more honest answer.','VALID'],['I have an more honest answer.','VALID_WITH_ISSUES'],
  ['I have a healthy family.','VALID'],['I have a happy family.','VALID'],['I have a habit.','VALID'],
  ['I have an healthy family.','VALID_WITH_ISSUES'],['I have an happy family.','VALID_WITH_ISSUES'],['I have an habit.','VALID_WITH_ISSUES']]){
  const registry=current(),a=analyzeSentence(snapshotFromText(sentence,{registry}),registry);
  assert.equal(a.status,status,sentence+' '+JSON.stringify(summarized(a)));
  assert.equal(a.issues.filter(i=>i.code==='ARTICLE_FORM').length,status==='VALID'?0:1,sentence+' must not double-penalize');
 }
});

test('0.19 keeps old-word score timeline, comma penalty, Fate and finale evidence; records retain new language ID',()=>{
 const eligibility={version:'0.14.0',unlocks:['pack.participial.active','pack.participial.passive','pack.corridor','pack.time.past','pack.time.progressive','pack.time.perfect','pack.time.futureWill','pack.passive','pack.participles','pack.relative','pack.infinitive','pack.svoo','pack.svoc.basic']};
 const examples=['I like games.','I, like games.','Seeing you, I smiled.','Helped by you, I smiled.','Seeing you I smile.','I would help you if I had time.','Seeing you, I would smile if I had time.'];
 const stage=stageForRun({version:'0.14.0',progress:{stageId:'stage.10'}});
 for(const sentence of examples){
  const results=['0.14.0','0.19.0'].map(version=>{
   const registry=registryForVersion(version),text=snapshotFromText(sentence,{registry});
   const cards=text.orderedTokens.map(t=>({instanceId:t.cardInstanceId,cardDefId:t.cardDefId,baseScore:registry.cardById[t.cardDefId].baseScore,rarity:registry.cardById[t.cardDefId].rarity,polishLevel:1,specialEffectId:null}));
   const snapshot=createSentenceSnapshot(text.orderedTokens.map(t=>({cardInstanceId:t.cardInstanceId,selection:t.selectionId})),cards,{languageVersion:version,punctuation:text.punctuation});
   const analysis=analyzeSentence(snapshot,registry);
   const result=resolveAttack({attackId:'v019.compatibility',analysis,cards,sentenceSnapshot:snapshot,policyVersion:'0.14.0',wordPolishPolicy:WORD_RARITY_POLICY,comboEligibility:eligibility,stage,enemy:getEncounter('stage.10',0,'0.14.0'),equippedRunes:[{instanceId:'ruby',runeId:'rune.sv',level:1}]});
   const eligible=scoreableAnalysis(analysis,eligibility);
   const fate=resolveFateThreads(analysis,result.preBossScore,{hp:5000,bossMechanic:initialFateThreads()},{attackId:'same.id',eligibleAnalysis:eligible});
   const surface=Object.fromEntries(['PARTICIPIAL_ACTIVE','PARTICIPIAL_PASSIVE','COUNTERFACTUAL'].map(target=>[target,matchFinaleTask({type:'GRAMMAR',target},analysis,{comboEligibility:eligibility})]));
   return {cards,analysis,result,fate,surface};
  });
  const [old,next]=results;
  assert.deepEqual(next.cards,old.cards,'Selected old-card examples use the same rarity and polish');
  for(const field of ['scoreTimeline','finalPower','actualHpLoss','postRuneScore','postPunctuationScore','preBossScore','enemyHpAfter'])assert.deepEqual(next.result[field],old.result[field],sentence+' '+field);
  assert.deepEqual(next.fate,old.fate,sentence+' Fate evidence');assert.deepEqual(next.surface,old.surface,sentence+' Surface task evidence');
  const record=learningRecord(next.result);assert.equal(record.languagePolicyVersion,'0.19.0');assert.deepEqual(record.participialAdjuncts,next.analysis.participialAdjuncts??[]);assert.deepEqual(record.punctuationIssues,next.analysis.punctuationIssues??[]);
  if(sentence==='I, like games.'){
   const penalty=next.result.scoreTimeline.filter(e=>e.sourceId==='PUNCTUATION.COMMA');assert.equal(penalty.length,1);
   assert.equal(penalty[0].after,Math.floor(penalty[0].before*9/10));
   assert.equal(next.result.postRuneScore,old.result.postRuneScore);
  }
 }
 for(const sentence of ['Seeing you, I smile.','Helped by you, I smile.']){
  const registry=current(),analysis=analyzeSentence(snapshotFromText(sentence,{registry}),registry);
  assert.ok(matchFinaleTask({type:'TENSE',target:'PRESENT_SIMPLE'},analysis,{comboEligibility:eligibility}));
  for(const target of ['PAST_SIMPLE','PRESENT_PROGRESSIVE','PRESENT_PERFECT'])assert.equal(matchFinaleTask({type:'TENSE',target},analysis,{comboEligibility:eligibility}),null,sentence+' must not mistake an adjunct for the main tense');
 }
});
