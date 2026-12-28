// node tests/beta0915-perf.mjs <checkout> [<checkout>...]
// Interleave prebuilt card snapshots. Include parse, diagnostics and credit, not I/O.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const samples={
 short:'She likes music.',
 roles:'I know that they watch a watch and plan a change.',
 nested:'I think that he knows what she wants.',
 incorrect:'They had seen money with book.',
 limit24:'I give you a book and you give me a book and they give her a book and we give him a good book.'
};
const checks=[];
for(const root of process.argv.slice(2)){
 const load=file=>import(pathToFileURL(resolve(root,file)));
 const {gradingRegistry:registry}=await load('src/data/language/index.js');
 const {analyzeSentence,snapshotFromText}=await load('src/engine/grammar/index.js');
 for(const [label,input] of Object.entries(samples)){
  const s=snapshotFromText(input,{registry});
  if(label==='limit24')assert.equal(s.orderedTokens.length,24);
  for(const t of s.orderedTokens)assert.ok(t.cardDefId,t.surface);
  const times=[],results={};
  checks.push({policy:registry.gradingPolicy,label,times,results,check(measure){
   const start=performance.now(),a=analyzeSentence(s,registry),ms=performance.now()-start;
   if(measure){
    times.push(ms);
    const result=a.diagnostics.limit??a.credit?.grade??a.status;
    results[result]=(results[result]??0)+1;
   }
  }});
 }
}
assert.ok(checks.length);
for(let i=0;i<110;i++)for(const item of i%2?checks:[...checks].reverse())item.check(i>=10);
for(const {times,policy,label,results} of checks){
 times.sort((a,b)=>a-b);
 const [p50,p95,max]=[49,94,99].map(i=>+times[i].toFixed(3));
 console.log(JSON.stringify({policy,label,results,p50,p95,max}));
 assert.ok(Object.keys(results).every(r=>['FULL','MINOR','LOCAL','FRAGMENT','ZERO'].includes(r)));
}
