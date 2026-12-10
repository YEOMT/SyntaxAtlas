import test from 'node:test';
import assert from 'node:assert/strict';
import {clause014Registry,formsForCard} from '../src/data/language/index.js';
import {addVocabulary019,VOCABULARY019_MULTI_POS,VOCABULARY019_EXCLUDED} from '../src/data/language/vocabulary019.js';
import {validateLanguageData} from '../tools/validate-data.js';
import {visibleForms} from '../src/ui/formView.js';

const oldJSON=JSON.stringify(clause014Registry),registry=addVocabulary019(clause014Registry);
const nouns='family money habit dream goal chance effort skill courage freedom attitude duty purpose justice solution patience'.split(' ');
const verbs='buy meet teach bring lend invite accept admire reject reduce achieve expect'.split(' ');
const adjectives='nice clean bright honest brave healthy careful simple valid stable equal logical sincere'.split(' ');
const adverbs='again soon easily deeply firmly widely'.split(' ');
const primary=lemma=>registry.lexemeById[registry.cardById[`card.${lemma}`].lexemeId];
const sense=lex=>registry.senseById[lex.senseIds[0]];

test('0.19 registers exactly 47 physical cards, 3 secondary usages and valid references without changing history',()=>{
 assert.equal(registry.cards.length,209);assert.equal(registry.lexemes.length-clause014Registry.lexemes.length,50);
 assert.deepEqual(registry.cards.filter(c=>!clause014Registry.cardById[c.id]).map(c=>c.id).sort(),[...nouns,...verbs,...adjectives,...adverbs].map(x=>`card.${x}`).sort());
 assert.equal(validateLanguageData(registry).status,'PASS');assert.equal(JSON.stringify(clause014Registry),oldJSON);
 for(const group of ['lexemes','forms','morphologies','senses','frames','cards'])assert.equal(new Set(registry[group].map(x=>x.id)).size,registry[group].length);
 assert.equal(registry.participialAdjunctPolicy,clause014Registry.participialAdjunctPolicy);
 assert.deepEqual(registry.extrapositionPredicates,clause014Registry.extrapositionPredicates);
});

test('0.19 approved bands have 9 beginner, 17 intermediate and 21 advanced new cards',()=>{
 const added=[...nouns,...verbs,...adjectives,...adverbs];
 assert.deepEqual(Object.fromEntries(['BEGINNER','STANDARD','ADVANCED'].map(b=>[b,added.filter(l=>primary(l).vocabBand===b).length])),{BEGINNER:9,STANDARD:17,ADVANCED:21});
 for(const l of ['story','gift'])assert.equal(primary(l).vocabBand,'BEGINNER');
 for(const l of ['create','improve','develop','change','protect','culture','decision','result','method'])assert.equal(primary(l).vocabBand,'STANDARD');
 assert.equal(registry.lexemeById['lex.change.noun'].vocabBand,'CORE');
 for(const l of ['solve','difficult'])assert.equal(primary(l).vocabBand,'STANDARD');
 for(const l of ['allow','important','necessary','knowledge'])assert.equal(primary(l).vocabBand,'ADVANCED');
 assert.equal(primary('teach').vocabBand,'BEGINNER');assert.equal(primary('bring').vocabBand,'STANDARD');assert.equal(primary('soon').vocabBand,'STANDARD');
});

test('0.19 supply flags exclude only the four newly retired words and preserve old exclusions and fixed-slot restrictions',()=>{
 for(const l of VOCABULARY019_EXCLUDED){const c=registry.cardById[`card.${l}`];assert.equal(c.starterEligible,false);assert.equal(c.rewardWeight,0);assert.equal(c.shopEligible,false);assert.equal(c.availability.starterEligible,false);assert.equal(c.availability.rewardWeight,0);assert.equal(c.availability.shopEligible,false);assert.ok(clause014Registry.cardById[c.id]);}
 for(const l of ['look','room']){const c=registry.cardById[`card.${l}`];assert.equal(c.rewardWeight,0);assert.equal(c.shopEligible,false);}
 for(const l of [...nouns,...adjectives,...adverbs])assert.equal(registry.cardById[`card.${l}`].starterEligible,true,l);
 for(const l of verbs)assert.equal(registry.cardById[`card.${l}`].starterEligible,false,l);
 assert.equal(registry.cardById['card.picture'].starterEligible,clause014Registry.cardById['card.picture'].starterEligible);
 for(const l of ['get','reason','gently','quietly','fully','value','busy','belief','love'])assert.equal(registry.cardById[`card.${l}`],undefined,l);
});

test('0.19 rarity floor applies to 13 multi-POS cards and six new multi-frame verbs, not like or old unrelated cards',()=>{
 const multi=registry.cards.filter(c=>new Set([c.lexemeId,...(c.secondaryLexemeIds??[])].map(id=>registry.lexemeById[id].pos)).size>1);
 assert.deepEqual(multi.map(c=>c.id).sort(),VOCABULARY019_MULTI_POS.map(l=>`card.${l}`).sort());
 for(const c of multi)assert.ok(['UNCOMMON','RARE'].includes(c.rarity),c.id);
 for(const l of ['buy','teach','bring','lend','invite','expect'])assert.equal(registry.cardById[`card.${l}`].rarity,'UNCOMMON');
 assert.equal(registry.cardById['card.like'].rarity,'COMMON');assert.deepEqual(registry.cardById['card.like'],clause014Registry.cardById['card.like']);
 for(const l of ['allow','solve','protect'])assert.equal(registry.cardById[`card.${l}`].rarity,clause014Registry.cardById[`card.${l}`].rarity);
 for(const c of registry.cards)assert.equal(c.baseScore,10,'Rarity base score remains calculator-owned');
});

test('0.19 actual registered verbs retain 9 SVOO and 16 SVOC lemmas with approved transfer and passive bindings',()=>{
 const bound=prefix=>[...new Set(registry.lexemes.filter(l=>l.pos==='VERB'&&l.senseIds.some(id=>registry.senseById[id].frameBindings.some(b=>b.runtimeReady&&b.frameId.startsWith(prefix)))).map(l=>l.lemma))].sort();
 assert.deepEqual(bound('frame.svoo'),'make give show send write buy teach bring lend'.split(' ').sort());
 assert.deepEqual(bound('frame.svoc'),'have like want need make see help feel keep find watch notice allow teach invite expect'.split(' ').sort());
 for(const [l,p]of [['buy','for'],['teach','to'],['bring','to'],['lend','to']])assert.equal(sense(primary(l)).frameBindings.find(b=>b.frameId==='frame.svoo').dativePreposition,p);
 for(const l of ['teach','invite','expect'])assert.deepEqual(sense(primary(l)).frameBindings.find(b=>b.frameId==='frame.svoc.to').passiveAlternatives,[{frameId:'frame.svc.to',promotion:'OBJECT'}]);
 for(const l of ['accept','admire','reject','reduce','achieve'])assert.deepEqual(primary(l).frameIds,['frame.svo']);
 assert.equal(sense(primary('expect')).frameBindings.find(b=>b.frameId==='frame.svo.content').requiresThat,true);
});

test('0.19 reviewed irregular forms keep past and p.p. separate while multi-POS homographs share a display choice',()=>{
 for(const [l,t,p,pp,ing]of [
  ['buy','buys','bought','bought','buying'],['meet','meets','met','met','meeting'],['teach','teaches','taught','taught','teaching'],
  ['bring','brings','brought','brought','bringing'],['lend','lends','lent','lent','lending'],
 ]){const fs=primary(l).formIds.map(id=>registry.formById[id]);assert.deepEqual(fs.map(f=>f.surface),[l,t,p,pp,ing]);assert.notEqual(fs[2].id,fs[3].id);assert.equal(fs[2].grammaticalFeatures.tense,'PAST');assert.equal(fs[3].grammaticalFeatures.tense,'PAST_PARTICIPLE');}
 for(const [l,surface]of [['dream','dreams'],['picture','pictures']]){
  const fs=formsForCard({cardDefId:`card.${l}`},{registry});const choices=visibleForms(primary(l).pos,fs);
  assert.equal(choices.filter(f=>f.surface===surface).length,1);const choice=choices.find(f=>f.surface===surface);assert.equal(choice.labelKo,'복수 / 3인칭 단수');assert.equal(choice.aliasFormIds.length,2);
 }
 const dreamForms=formsForCard({cardDefId:'card.dream'},{registry});assert.equal(dreamForms.filter(f=>f.surface==='dreamed').length,2);assert.ok(!dreamForms.some(f=>f.surface==='dreamt'));
 const clean=visibleForms('ADJECTIVE',formsForCard({cardDefId:'card.clean'},{registry}));assert.equal(clean.filter(f=>f.surface==='clean').length,1);assert.ok(!clean.some(f=>f.labelKo.includes('복수')));
 for(const id of clause014Registry.lexemeById['lex.picture.noun'].formIds)assert.deepEqual(registry.formById[id],clause014Registry.formById[id]);
 assert.deepEqual(primary('picture').formIds,clause014Registry.lexemeById['lex.picture.noun'].formIds);
});

test('0.19 countability and contextual bare nouns stay lexical rather than weakening article policy',()=>{
 for(const l of ['money','courage','freedom','justice','patience']){assert.equal(sense(primary(l)).countability,'MASS');assert.equal(primary(l).formIds.length,1);}
 for(const l of ['family','effort','skill','chance','duty','purpose'])assert.equal(sense(primary(l)).countability,'COUNT');
 for(const l of ['duty','purpose'])assert.deepEqual(sense(primary(l)).contextualBareRoles,[{role:'PP_OBJECT',prepositions:['on']}]);
 assert.deepEqual(sense(primary('habit')).contextualBareRoles,[]);
 assert.equal(registry.formById['form.family.plural'].surface,'families');assert.equal(registry.formById['form.duty.plural'].surface,'duties');
});

test('0.19 comparison and adverb placement are reviewed policies without new degree or predicate permissions',()=>{
 for(const l of ['valid','equal','again','soon'])assert.equal(primary(l).comparisonPolicy.gradable,false);
 for(const l of ['honest','careful','stable','logical','sincere','easily','deeply','firmly','widely']){const lex=primary(l);assert.equal(lex.comparisonPolicy.allowMore,true);assert.equal(lex.formIds.length,1);}
 assert.equal(registry.formById['form.healthy.comparative'].surface,'healthier');assert.equal(registry.formById['form.clean.comparative'].surface,'cleaner');
 for(const l of adverbs){const p=sense(primary(l)).adverbPolicy;assert.equal(Boolean(p.degree),false);assert.equal(Boolean(p.adjectiveModifier),false);assert.ok(!p.positions.includes('AFTER_AUXILIARY'));assert.deepEqual(p.auxiliaryPositions??[],l==='again'?[]:['AFTER_AUXILIARY']);}
 assert.equal(registry.extrapositionPredicates.honest,undefined);assert.equal(registry.lexemes.some(l=>l.lemma==='like'&&l.pos!=='VERB'),false);
});
