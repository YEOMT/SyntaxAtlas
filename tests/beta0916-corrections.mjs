// node tests/beta0916-corrections.mjs
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {reviewVerdict} from '../src/engine/verdict.js';

for(const difficulty of [1,2])for(const [text,index,form,reason] of [
 ['She find reading a book easy',1,'form.find.third','SUBJECT_VERB_AGREEMENT'],
 ['I enjoy he reading a story',2,'form.he.object','PRONOUN_CASE'],
 ['I remember he reading a story',2,'form.he.possessive','PRONOUN_CASE'],
 ['I have found working with children interesting',2,'form.find.pp','AUXILIARY_FORM_REQUIRED'],
 ['He makes solving problem easy',3,null,'DETERMINER_REQUIRED']
]){
 const {resolution:r,controller:c}=attack(difficulty,1,text,{returnController:true,runes:['gerund','svoc']});
 const state=c.getState(),profile=c.getProfile();
 const row=learningRecord(r),copy=structuredClone(row);
 const practice=createPractice(row);
 const first=practice.check();
 assert.equal(first.analysis.credit.grade,'MINOR');
 assert.equal(first.analysis.issues.length,1);
 const issue=first.analysis.issues[0];
 console.log(difficulty,text,issue.code,issue.messageKo,first.offer?.word);
 assert.equal(issue.code,reason);
 const slot=practice.state.slots[index];
 assert.deepEqual(issue.cardIds,[slot.cardInstanceId]);
 if(form)assert.ok(practice.setForm(slot.cardInstanceId,form));
 else{
  assert.equal(first.offer?.word,'a');
  assert.ok(practice.addSupport());
  assert.ok(!practice.addSupport());
 }
 const updated=practice.check();
 assert.equal(updated.analysis.credit.grade,'FULL');
 const original=reviewVerdict(row,null,'DEDUCTION');
 const edited=reviewVerdict(row,updated,'DEDUCTION');
 assert.equal(original.verdict.grade,'MINOR');
 assert.equal(edited.verdict.grade,'FULL');
 assert.deepEqual(row,copy);
 assert.deepEqual(c.getState(),state);
 assert.deepEqual(c.getProfile(),profile);
}
