// Compare a single manual form change on the same physical sentence.
// Resolve against cwd so the same program can also measure the parent build.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const load=path=>import(pathToFileURL(resolve(path)));
const {attack}=await load('tests/helpers/attack098.js');
const {createPractice}=await load('src/engine/practiceSession.js');
const {learningRecord}=await load('src/engine/learningRecords.js');
const {gradingRegistry}=await load('src/data/language/index.js');
const current=gradingRegistry.syntax0920;
const pairs=[
 ['I run.',1,'run','pp','present'],
 ['They come home.',1,'come','pp','present'],
 ['The children become happy.',2,'become','pp','present'],
 ['The game was played by us.',3,'play','past','pp'],
 ['The book has been finished.',4,'finish','past','pp'],
 ['My teacher was helped by you.',3,'help','past','pp'],
 ['They will read a book.',2,'read','past','present'],
 ['My friend makes me read books.',4,'read','past','present'],
 ['I want to read a story.',3,'read','pp','present'],
 ['If I had seen you, I would have helped you.',8,'help','past','pp'],
 ['My teacher would have smiled if I had seen her.',4,'smile','past','pp'],
 ['If I had time, I would read books.',6,'read','past','present']
];
for(const [sentence,i,lemma,bad,good] of pairs){
 const choice=form=>'form.'+lemma+'.'+form;
 const [wrong,right]=[bad,good].map(form=>{
  const expectedZero=!current&&form==='pp'&&['come','run','become'].includes(lemma);
  const r=attack(1,47,sentence,{selections:{[i]:choice(form)},runes:['past','unrealPresent','passive'],expectedZero});
  const grade=r.analysis.credit?.grade??r.status;
  assert.equal(grade,form===good?'FULL':expectedZero?'ZERO':'MINOR',sentence);
  const p=createPractice(learningRecord(r));
  if(form===bad)assert.ok(p.setForm(p.state.slots[i].cardInstanceId,choice(good)));
  const retry=p.check().analysis.credit.grade;
  assert.equal(retry,'FULL',sentence);
  assert.equal(r.sentenceSnapshot.orderedTokens[i].selectionId,choice(form));
  console.log(JSON.stringify({sentence,form,grade,feedback:r.analysis.issues[0]?.messageKo??'',
   hit:r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId).join('+'),
   pre:r.preRuneScore,post:r.postRuneScore,power:r.finalPower,loss:r.actualHpLoss,
   boss:r.bossEffects[0]?.unlockedThreads.join('+')??'',retry}));
  return r;
 });
 if(current)assert.ok(wrong.finalPower<right.finalPower,sentence);
}
