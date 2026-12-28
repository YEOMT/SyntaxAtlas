// Run from either checkout with the same version of this test and input file.
// Each submission is a separate strict test, including rejected submissions.
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const {attack}=await import(pathToFileURL(resolve('tests/helpers/attack098.js')));
const data=readFileSync(new URL('../docs/beta0916/PR99_INPUTS.txt',import.meta.url),'utf8').trim().split(/\r?\n/);
assert.equal(data.length,82);
for(const [index,line] of data.entries()){
 const [want,text,pin]=line.split('|');
 const selections=pin?Object.fromEntries([pin.split('=')]):{};
 for(const difficulty of [1,2]){
  test('student '+(index+1)+' D'+difficulty+' '+want+' '+text,()=>{
   const r=attack(difficulty,1,text,{selections,runes:['gerund','svoc','svoo'],expectedZero:want==='ZERO'});
   const a=r.analysis;
   assert.equal(a.credit.grade,want);
   assert.equal(a.status==='ENGINE_ERROR',false);
   if(want==='FULL')assert.deepEqual(a.issues,[]);
   if(want==='MINOR')assert.equal(a.issues.length,1);
   if(want==='ZERO')assert.deepEqual(r.scoreTimeline.filter(e=>e.phase==='RUNES'),[]);
   assert.equal(new Set(a.issues.map(i=>i.causeId)).size,a.issues.length);
  });
 }
}
