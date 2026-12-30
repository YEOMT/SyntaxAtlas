// Supply a separate clean 0.9.20 checkout. The old controller creates the
// checkpoints and the current controller re-opens both sides of a submission.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {RunController} from '../src/game/runController.js';
import {grading0920,submissionRegistry} from '../src/data/language/index.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {send} from './helpers/starter096.js';
const base=process.argv[2];
const load=p=>import(pathToFileURL(resolve(base,p)));
assert.equal((await load('src/appVersion.js')).APP_VERSION,'0.90.20');
const {attack}=await load('tests/helpers/attack098.js');
const copy=value=>JSON.parse(JSON.stringify(value));
function restore(state,profile){
 const c=new RunController({profile:copy(profile)});
 send(c,'RESUME_RUN',{state:copy(state)});
 assert.deepEqual(copy(c.getState()),copy(state));
 assert.equal(submissionRegistry(c.getState()),grading0920);
 return c;
}
for(const difficulty of [1,2]){
 let edit;
 const {controller,resolution:r}=attack(difficulty,1,'Read my story.',{expectedZero:true,returnController:true,
  selections:{0:'form.read.pp'},inspectEdit:c=>{edit=c.getState();}});
 const c=restore(edit,controller.getProfile());
 const next=send(c,'SUBMIT').resolution;
 for(const key of ['sentenceSnapshot','analysis','scoreTimeline','actualHpLoss','finalPower'])
  assert.deepEqual(copy(next[key]),copy(r[key]),key);
 assert.equal(next.analysis.credit.grade,'ZERO');
 const recorded=restore(controller.getState(),controller.getProfile());
 const record=recorded.getState().stats.history.at(-1);
 assert.equal(record.finalPower,0);
 const p=createPractice(learningRecord(record));
 assert.equal(p.check().analysis.credit.grade,'MINOR');
 assert.ok(p.setForm(p.state.slots[0].cardInstanceId,'form.read.present'));
 assert.equal(p.check().analysis.credit.grade,'FULL');
 assert.deepEqual(copy(recorded.getState()),copy(controller.getState()));
 console.log('D'+difficulty,'0.9.20 save, original receipt, practice OK');
}
