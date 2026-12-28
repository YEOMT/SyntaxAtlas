// Compare the unmodified focus export with a separate, text-only reading.
// The latter is NOT a correction to a submitted card, an official QA pass
// or permission to relax a locked tense. No game module imports this file.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {verdict} from '../src/engine/verdict.js';
import {attack} from './helpers/attack098.js';

const rows=JSON.parse(await readFile(process.argv[2],'utf8'));
const compared=[];
for(const row of rows){
 const snap=snapshotFromText(row.text,{registry});
 assert.deepEqual(snap.orderedTokens.map(t=>t.selectionId),row.forms);
 assert.deepEqual(row.tokens,row.forms);
 // Inspect every row before considering the recorded grade. The baseline
 // text reader uses the first matching form regardless of the verb phrase.
 const unlocked=analyzeSentence(snap,registry);
 const changes={};
 for(const use of unlocked.formUses??[]){
  if(use.validity!=='VALID'||use.resolvedMorphology!=='PP'||
     !['PERFECT','PASSIVE'].includes(use.function))continue;
  const t=snap.orderedTokens.find(t=>t.cardInstanceId===use.formCardId);
  assert.ok(t&&!t.fixedTense);
  const chosen=registry.formById[t.selectionId];
  const forms=registry.lexemeById[chosen.lexemeId].formIds.map(k=>registry.formById[k]);
  const match=forms.find(f=>f.runtimeReady&&f.surface===t.surface&&f.grammaticalFeatures.tense==='PAST_PARTICIPLE');
  assert.ok(match);
  if(match.id!==chosen.id)changes[t.position]=match.id;
 }
 if(!Object.keys(changes).length)continue;
 const runes=row.difficulty===1?['gerund','svoo','svoc']:['svoc','svoo','gerund'];
 function play(selections){
  const r=attack(row.difficulty,1,row.text,{selections,runes,inspectEdit:c=>{
   // Match the pack's level-one runes, with no new cards or rerolls.
   for(const instance of Object.values(c._state.runes.instances))instance.level=1;
  }});
  const a=r.analysis,tokens=r.sentenceSnapshot.orderedTokens;
  const record=learningRecord(r);
  assert.equal(createPractice(record).check().analysis.credit.grade,a.credit.grade);
  assert.deepEqual(verdict(record).tokens.map(t=>t.selectionId),tokens.map(t=>t.selectionId));
  assert.equal(verdict(record).grade,a.credit.grade);
  assert.deepEqual(tokens.map(t=>t.surface),snap.orderedTokens.map(t=>t.surface));
  assert.equal(a.mainFrameId,'frame.'+row.expectedFrame);
  const roles=a.grammarHits.filter(h=>h.tag==='CLAUSE.GERUND'&&h.validity==='VALID'&&h.bonusEligible!==false);
  assert.deepEqual(roles.map(h=>[h.function,h.cardIds]),[[row.role,tokens.slice(row.start,row.end).map(t=>t.cardInstanceId)]]);
  const triggers=r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId.slice(5));
  assert.deepEqual(triggers,runes.filter(k=>k==='gerund'||k===row.expectedFrame));
  return {grade:a.credit.grade,issues:a.issues.map(i=>i.code),power:r.finalPower,runes:triggers};
 }
 const pinned=play({});
 assert.equal(pinned.grade,row.grade);
 assert.equal(pinned.power,row.power);
 assert.deepEqual(pinned.issues,row.errors);
 assert.deepEqual(pinned.runes,row.runes);
 assert.deepEqual(pinned.issues,['AUXILIARY_FORM_REQUIRED']);
 assert.equal(pinned.grade,'MINOR');
 const selected=play(changes);
 assert.equal(selected.grade,'FULL');
 assert.equal(unlocked.credit.grade,'FULL');
 assert.deepEqual(selected.issues,[]);
 compared.push({id:row.id,difficulty:row.difficulty,text:row.text,forms:row.forms,changes,pinned,selected});
}
assert.equal(rows.length,306);
assert.equal(compared.length,2);
assert.deepEqual(compared.map(r=>r.difficulty).sort(),[1,2]);
console.log(JSON.stringify({examined:rows.length,compared},null,2));
