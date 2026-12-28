// Run from the project root. Arguments are a local checkout of the merged
// 0.90.0 sources and the extracted 0.9.1 QA pack, never a player database.
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {APP_VERSION} from '../src/appVersion.js';
import {replayPreCredit} from './helpers/historicalReceipt.js';
import {choose} from './helpers/grammar0244.js';
import {RunController} from '../src/game/runController.js';
import {validateRunState} from '../src/services/localStore.js';
import {registryForVersion} from '../src/data/language/index.js';
import assert from 'node:assert/strict';
const [base,kit]=process.argv.slice(2);
if(!base||!kit)throw Error('usage: node tests/credit091-audit.mjs <old-root> <kit-root>');
const {submit,start}=await import(pathToFileURL(resolve(base,'tests/helpers/grammar0244.js')));
let n=0;
for(const phrase of ['She run','I am happy because','I like music','I like games like this','What is it like to be a teacher','They went old school','I accept that he is different','They showed me that I can help']){
 const c=start(), {before,saved,r}=submit(phrase,c);
 for(const s of [before,saved]){
  const bytes=JSON.stringify(s),state=JSON.parse(bytes);
  assert.ok(validateRunState(state,registryForVersion(state)));
  const nc=new RunController({profile:c.getProfile(),initialState:state});
  assert.deepEqual(nc.getState(),s);
  assert.equal(nc.getState().gradingPolicy,undefined);
  if(s===before){
   // Reproduce the archived command under the original policy. Also
   // exercise the next real submission on the same unmodified save.
   const fresh=new RunController({profile:c.getProfile(),initialState:state});
   const current=fresh.dispatch({type:'SUBMIT',commandId:'check244'});
   assert.ok(current.ok,current.message);
   assert.equal(current.resolution.sentenceSnapshot.gradingPolicy,'grading.0911.v1');
   assert.ok(validateRunState(fresh.getState(),registryForVersion(state)));
   replayPreCredit(nc,registryForVersion(state));
   const result=nc.dispatch({type:'SUBMIT',commandId:'check244'});
   assert.equal(result.ok,true);
   // The loaded bytes above must be identical. A *new* attack also carries
   // the local practice metadata introduced after the 0.90.0 archive.
   const practiceContext={
    appVersion:'0.90.14',battleNumber:1,stageId:'stage.01',difficulty:1,commaUnlocked:false,
    support:['a','the','to','for','of','in','at','on','with','be','that','and','if','will'].map(id=>'card.'+id)
   };
   assert.deepEqual(current.resolution.practiceContext,practiceContext);
   assert.deepEqual(result.resolution,{...r,practiceContext});
   assert.equal(nc.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok,true);
   const expected=structuredClone(saved);
   expected.stats.lastAttack.practiceContext=practiceContext;
   expected.stats.history[0].practiceContext=practiceContext;
   assert.deepEqual(nc.getState(),expected);
  }
  n++;
 }
}
console.log('0.90.0 → 0.90.14 snapshots',n);

// Exercise the unmodified vendor checker on its original release as well
// as this release. Require every historic rune and the exact three 0.9.9
// additions, including identity and order, beyond the old count check.
const audit=root=>spawnSync(process.execPath,[resolve(kit,'prior/beta09/qa/check-data.mjs'),root],{encoding:'utf8'});
const archive=audit(base);
assert.equal(archive.status,0,archive.stdout);
assert.deepEqual(JSON.parse(archive.stderr.trim()),{checks:1411,failed:0});
const check=audit(process.cwd());
assert.equal(check.status,1);
assert.deepEqual(JSON.parse(check.stderr.trim()),{checks:1411,failed:3});
assert.deepEqual(check.stdout.trim().split(/\r?\n/).map(row=>JSON.parse(row)),[
 {key:'app',got:'0.90.14',want:'0.90.0'},
 {key:'rune count',got:27,want:24},
 {key:'rune uniqueness',got:27,want:24}
]);
assert.equal(APP_VERSION,'0.90.14');
const {start:currentRun}=await import('./helpers/grammar0244.js');
assert.deepEqual(currentRun().getState().contentManifest.runeIds,[
 ...start().getState().contentManifest.runeIds,'rune.roseQuartz','rune.moonstone','rune.pinkDiamond'
]);
console.log('Archive 1411, current 1408 + exact app, rune count and rune uniqueness differences');
const pool=[
 ['write','stories'],['visit','the school'],['finish','a book'],['enjoy','music'],
 ['watch','games'],['buy','books'],['bring','the book'],['solve','the problem']
];
let count=0;
for(const [verb,object] of pool)for(const subject of ['You','We','They'])for(const mod of ['often','always','really']){
 const valid=[subject,mod,verb,object].join(' ');
 const shifted=[subject,verb,mod,object].join(' ');
 const invalid=['the','to',mod,'the',object].join(' ');
 assert.equal(choose(valid).analysis.credit.grade,'FULL',valid);
 const a=choose(shifted).analysis;
 assert.equal(a.credit.grade,'MINOR',shifted);
 assert.deepEqual(a.issues.map(i=>[i.code,i.position]),[['MISPLACED_ADVERB',2]]);
 assert.equal(a.credit.examples[0],valid+'.');
 assert.equal(choose(invalid).analysis.credit.grade,'ZERO',invalid);
 count++;
}
console.log(count,'independent contrasts of full, misplaced and unrelated words');
