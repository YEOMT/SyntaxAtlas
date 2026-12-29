// Enumerate the current registry by physical card, including secondary verbs.
import assert from 'node:assert/strict';
import {gradingRegistry as registry,makeToken} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';

// Select licensed complements for the present-perfect contrast.
const examples=[
 ['come run live work smile',''],
 ['feel become look',' happy'],
 ['think say',' that we like games'],
 ['help watch invite meet teach admire protect allow',' children'],
 ['answer',' a question'],
 ['solve',' a problem'],
 ['dream',' a dream'],
 ['visit',' my friend'],
 ['have like want need make keep find create change send picture finish buy bring lend clean',' a book'],
 ['plan play enjoy try improve develop',' a game'],
 ['accept reject expect',' a gift'],
 ['read remember notice discover',' a story'],
 ['reduce',' time'],
 ['achieve',' a goal']
];
const complements=new Map(examples.flatMap(([verbs,tail])=>verbs.split(' ').map(v=>[v,tail])));
const table=['card,lemma,surface,formIds,tenses'];
let checks=0;
for(const card of registry.cards)for(const id of [card.lexemeId,...card.secondaryLexemeIds??[]]){
 const lex=registry.lexemeById[id];
 if(lex.pos!=='VERB')continue;
 const forms=lex.formIds.map(id=>registry.formById[id]).filter(f=>f.runtimeReady);
 for(const [surface,matching] of Object.entries(Object.groupBy(forms,f=>f.surface))){
  if(matching.length<2)continue;
  const tenses=matching.map(f=>f.grammaticalFeatures.tense);
  table.push([card.id,lex.lemma,surface,matching.map(f=>f.id).join('|'),tenses.join('|')].join(','));
  if(!tenses.includes('PAST_PARTICIPLE'))continue;
  assert.ok(complements.has(lex.lemma),lex.lemma);
  for(const form of matching){
   const text='I have '+surface+complements.get(lex.lemma)+'.';
   const input=snapshotFromText(text,{registry});
   assert.ok(input.orderedTokens.every(t=>t.cardDefId&&t.selectionId),text);
   input.orderedTokens[2]=makeToken('fixture.2',card.id,form.id,2,registry,true);
   const a=analyzeSentence(input,registry);
   const correct=form.grammaticalFeatures.tense==='PAST_PARTICIPLE';
   assert.equal(a.credit?.grade,correct?'FULL':'MINOR',text+' · '+form.id);
   if(!correct){
    assert.equal(a.issues.length,1);
    assert.equal(a.issues[0].position,2);
    assert.match(a.issues[0].messageKo,/철자는 같아요.*과거분사/);
   }
   checks++;
  }
 }
}
assert.equal(table.length-1,54);
assert.equal(checks,107);
console.log(table.join('\n'));
