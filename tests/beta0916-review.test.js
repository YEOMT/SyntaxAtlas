import test from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {verdict,reviewVerdict} from '../src/engine/verdict.js';
import {APP_VERSION} from '../src/appVersion.js';

test('student review exports a fixed reason and the selected source, preserving the original verdict',()=>{
 const record=learningRecord(attack(1,7,'She finds him a book.'));
 const practice=createPractice(record);
 const old=structuredClone(record);
 assert.equal(practice.remove(practice.state.slots[2].cardInstanceId),true);
 const revised=practice.check();
 const before=structuredClone(revised);
 for(const result of [null,revised]){
  const body=verdict(record,result);
  assert.equal(body.schema,'syntax-atlas-verdict-v1');
  assert.equal(body.sentence,result?'She finds a book.':'She finds him a book.');
  for(const reason of ['ZERO','DEDUCTION','FRAME','RUNE','TARGET','OTHER']){
   assert.deepEqual(reviewVerdict(record,result,reason),{
    schema:'syntax-atlas-review-v1',reason,mainFrameId:result?'frame.svo':'frame.svoo',verdict:body
   });
  }
 }
 assert.deepEqual(record,old);assert.deepEqual(revised,before);
});

test('student review omits private and unknown fields and rejects unreadable originals',()=>{
 const record=learningRecord(attack(2,37,'I remember reading a story.'));
 const changed=createPractice(record).check();
 record.practiceContext.appVersion='0.90.15';
 record.sentenceSnapshot.gradingPolicy='grading.0915.v1';
 const sentinel='PRIVATE_STUDENT_NAME';
 record.mainFrameId=record.seed=record.runId=record.name=record.practiceContext.student=sentinel;
 record.sentenceSnapshot.orderedTokens[0].surface=sentinel;
 record.issues.push({code:sentinel,messageKo:sentinel});
 record.grammarHits.push({tag:sentinel});
 changed.analysis.mainFrameId=sentinel;
 for(const source of [null,changed]){
  const out=reviewVerdict(record,source,'RUNE');
  assert.equal(out.mainFrameId,null);
  assert.equal(out.verdict.appVersion,source?APP_VERSION:'0.90.15');
  if(!source)assert.equal(out.verdict.gradingPolicy,'grading.0915.v1');
  assert.doesNotMatch(JSON.stringify(out),/PRIVATE_STUDENT_NAME|runId|seed|profileId|cardInstanceId|playerId/);
  for(const r of [sentinel,'toString','__proto__',null,undefined,['RUNE']])assert.equal(reviewVerdict(record,source,r),null);
 }
 record.sentenceSnapshot.orderedTokens[0].selectionId=sentinel;
 assert.equal(reviewVerdict(record,null,'OTHER'),null);
 assert.equal(reviewVerdict(record,changed,'OTHER'),null);
 assert.equal(reviewVerdict(null,null,'OTHER'),null);
});
