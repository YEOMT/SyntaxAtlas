// Assigned physical copies for the longer integration comparison. Run from
// either checkout with the supplied qa/cases.json as the optional argument.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {rows} from './beta0920-grammar-cases.js';

const load=path=>import(pathToFileURL(resolve(path)));
const {gradingRegistry:registry}=await load('src/data/language/index.js');
const {analyzeSentence,snapshotFromText}=await load('src/engine/grammar/index.js');
const {createPractice}=await load('src/engine/practiceSession.js');
const {learningRecord}=await load('src/engine/learningRecords.js');
const {attack}=await load('tests/helpers/attack098.js');
const variants=rows.flatMap(([group,...sentences])=>sentences.map((entry,i)=>{
 const [sentence,forms]=Array.isArray(entry)?entry:[entry,{}];
 return {id:group+' '+(i+1),sentence,target:i<3?'FULL':'MINOR',forms};
}));
// Test inputs, never answer keys. Unlike a text fixture, SET_FORM fixes
// the actual role chosen by the player, even when spelling is identical.
const choices={G45:{8:'help.pp'},G53:{2:'finish.pp'},G71:{3:'finish.pp'},G41:{8:'it.object'}};
const fixed=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):[];
const audit=[];
for(const {id,sentence,target,forms=choices[id]??{}} of [...variants,...fixed]){
 const report={id,sentence,target};
 audit.push(report);
 try{
  const snapshot=snapshotFromText(sentence,{registry});
  assert.ok(snapshot.orderedTokens.every(t=>t.cardDefId&&t.selectionId));
  const text=analyzeSentence(snapshot,registry);
  report.text=text.credit?.grade??text.status;
  const expected=target==='NOT_FULL'?(id==='G49'?'ZERO':'MINOR'):target==='REVIEW'?'FULL':target==='PARTIAL_TARGET'?'MINOR':target;
  const unsupported=text.status==='UNSUPPORTED';
  const selections=Object.fromEntries(Object.entries(forms).map(([i,f])=>[i,'form.'+f]));
  const inspectEdit=c=>{
   if(unsupported){
    assert.equal(id,'G32');
    const before=c.getState();
    const result=c.dispatch({type:'SUBMIT'});
    assert.equal(result.ok,false);
    assert.match(result.message,/아직 판정하지/);
    assert.deepEqual(c.getState(),before);
    report.grade='UNSUPPORTED';
    report.tokens=before.combat.sentenceSlots.map(s=>[s.cardInstanceId,s.selection.formId]);
    report.retry='NO_RECEIPT';
   }else if(snapshot.orderedTokens.length===24){
    const b=c._state.combat;
    const cardId=b.drawIds[0];
    b.handIds.push(b.drawIds.shift());
    const before=c.getState();
    const result=c.dispatch({type:'ADD_CARD',cardId});
    assert.equal(result.ok,false);
    assert.match(result.message,/가득/);
    assert.deepEqual(c.getState(),before);
    report.overflow='REJECTED';
   }
  };
  const r=attack(2,47,sentence,{selections,runes:['presentPerfect','unrealPresent','passive'],
   expectedZero:expected==='ZERO',inspectEdit});
  report.grade=r.analysis.credit?.grade??r.status;
  report.tokens=r.sentenceSnapshot.orderedTokens.map(t=>[t.cardInstanceId,t.selectionId,!!t.fixedTense,!!t.fixedCase]);
  report.used=r.analysis.coverage.consumedCardIds;
  report.excluded=r.analysis.excludedCardIds;
  report.tags=r.analysis.grammarHits.map(h=>[h.tag,h.validity,h.cardIds]);
  report.events=r.scoreTimeline.filter(e=>['RUNES','REGION','BOSS'].includes(e.phase)).map(e=>[e.sourceId,e.before,e.after,e.evidenceRefs,e.highlightCardIds]);
  report.boss=r.bossEffects.map(e=>[e.id,e.unlockedThreads]);
  report.final=r.finalPower;
  report.loss=r.actualHpLoss;
  report.issues=r.analysis.issues;
  const p=createPractice(learningRecord(r));
  const a=p.check().analysis;
  report.retry=a.credit?.grade??a.status;
  assert.equal(report.text,expected);
  assert.equal(report.grade,report.text);
  assert.equal(report.retry,report.grade);
  assert.equal(new Set(report.tokens.map(([cid])=>cid)).size,report.tokens.length);
 }catch(e){
  // attack() requires success. Its explicit unsupported rejection occurs
  // before a receipt, so both submissions must have refused the input.
  if(report.grade==='UNSUPPORTED'&&e.message.includes('SUBMIT 이 원정의 문법 범위에서는 아직 판정하지'))continue;
  report.error=e.message;console.error(id,sentence,e.message);process.exitCode=1;
 }
}
console.log(JSON.stringify(audit));
