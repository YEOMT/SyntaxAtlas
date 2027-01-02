import test from 'node:test';
import assert from 'node:assert/strict';
import {families,fromCards,longSentence} from './helpers/structures0922.js';
import {analyzeSentence} from '../src/engine/grammar/index.js';
import {grading0921,gradingRegistry,submissionRegistry} from '../src/data/language/index.js';
import {GRADING_0921,GRADING_POLICY,canFollowGrading} from '../src/data/betaPolicy.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {verdict} from '../src/engine/verdict.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {attack} from './helpers/attack098.js';
import {resume} from './helpers/starter096.js';

for(const [family,lines] of Object.entries(families)){
 test('0922 · selected forms and structural evidence · '+family,()=>{
  for(const line of lines){
   const snapshot=fromCards(line.replace('!',''));
   const a=analyzeSentence(snapshot,gradingRegistry);
   const head=id=>a.nodes.find(n=>n.id===id)?.headCardId;
   if(line.startsWith('!')){
    assert.notEqual(a.credit?.grade,'FULL',line);
    assert.ok(a.issues.length,line);
    if(family==='object'){
     assert.equal(a.credit.grade,'MINOR',line);
     assert.deepEqual(a.issues.map(i=>i.code),['DUPLICATE_OBJECT'],line);
    }
    continue;
   }
   assert.equal(a.credit.grade,'FULL',line);
   if(family==='degree'){
    const n=a.nonfinitePhrases.find(n=>n.function==='DEGREE_COMPLEMENT');
    const i=snapshot.orderedTokens.findIndex(t=>t.surface.toLowerCase()==='to');
    assert.equal(n.gapRole,'DIRECT_OBJECT',line);
    assert.equal(head(n.antecedentNodeId),snapshot.orderedTokens[1].cardInstanceId,line);
    assert.equal(head(n.controllerNodeId),snapshot.orderedTokens[i-1].cardInstanceId,line);
   }else if(family==='content'){
    assert.ok(a.clauses.some(c=>c.role==='NOMINAL'),line);
    assert.ok(!a.clauses.some(c=>c.role==='RELATIVE'),line);
   }else{
    assert.equal(a.mainFrameId,'frame.svoc',line);
    const complement=a.resolvedTokenRoles.find(r=>r.role==='COMPLEMENT');
    assert.ok(complement,line);
    if(family==='object'){
     const n=a.nonfinitePhrases.find(n=>n.function==='ADJECTIVE_COMPLEMENT');
     assert.equal(head(n.antecedentNodeId),a.resolvedTokenRoles.find(r=>r.role==='OBJECT').cardInstanceId,line);
    }else{
     assert.equal(complement.cardInstanceId,snapshot.orderedTokens.find(t=>t.selectionId==='form.hard.base').cardInstanceId,line);
     assert.ok(!a.nonfinitePhrases.some(n=>n.function==='PURPOSE'),line);
    }
   }
  }
 });
}

test('0922 · a full workbench with nested finite clauses remains analyzable',()=>{
 const snapshot=fromCards(longSentence);
 assert.equal(snapshot.orderedTokens.length,24);
 const a=analyzeSentence(snapshot,gradingRegistry);
 assert.equal(a.credit.grade,'FULL');
 assert.deepEqual(a.clauses.map(c=>c.role),['MAIN','CONTENT_OBJECT','NOMINAL','COORDINATE','CONTENT_OBJECT']);
});

test('0922 · prior edits and settled records preserve their registry while retry uses the current one',()=>{
 assert.equal(GRADING_0921,'grading.0921.v1');
 assert.ok(canFollowGrading(GRADING_0921,GRADING_POLICY));
 assert.ok(!canFollowGrading(GRADING_POLICY,GRADING_0921));
 for(const registry of [grading0921,gradingRegistry]){
  const old=registry===grading0921;
  const {controller:c,resolution:r}=attack(1,1,'The book is interesting enough for me to read.',{
   selections:{8:'form.read.present'},returnController:true,expectedZero:old,
   inspectEdit(controller){
    controller._state.gradingPolicy=controller._state.contentManifest.gradingPolicy=registry.gradingPolicy;
    resume(controller);
    assert.equal(submissionRegistry(controller.getState()),registry);
   }
  });
  assert.equal(r.sentenceSnapshot.gradingPolicy,registry.gradingPolicy);
  assert.equal(r.analysis.credit.grade,old?'ZERO':'FULL');
  const before=c.getState();
  resume(c);
  const row=c.getState().stats.history.at(-1);
  const record=learningRecord(row);
  const check=createPractice(record).check();
  assert.equal(verdict(record).appVersion,old?'0.90.21':'0.90.23');
  assert.equal(verdict(record,check).appVersion,'0.90.23');
  assert.equal(check.analysis.credit.policy,GRADING_POLICY);
  assert.equal(check.analysis.credit.grade,'FULL');
  assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok,false);
  assert.deepEqual(c.getState(),before);
 }
});
