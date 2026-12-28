import {performance} from 'node:perf_hooks';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import assert from 'node:assert/strict';

const valid='I know that you think that the good teacher finds carefully solving a difficult problem in a small room with my friends really easy';
for(const text of [valid,valid.replace('really easy','to the'),Array(24).fill('reading').join(' ')]){
 const snapshot=snapshotFromText(text,{registry});
 assert.equal(snapshot.orderedTokens.length,24);
 assert.ok(snapshot.orderedTokens.every(t=>t.cardDefId));
 const times=[],heap=[],rss=[];
 for(let i=0;i<12;i++){
  const before=process.memoryUsage(),t=performance.now();
  const a=analyzeSentence(snapshot,registry);
  times.push(performance.now()-t);
  heap.push(process.memoryUsage().heapUsed-before.heapUsed);
  rss.push(process.memoryUsage().rss);
  if(i===0)console.log(text,a.status,a.credit?.grade,a.issues.map(i=>i.code));
  assert.ok(a.credit);
  assert.equal(a.credit.grade==='FULL',text===valid);
 }
 console.log({medianMs:times.sort((a,b)=>a-b)[6],peakMs:Math.max(...times),maxHeapDelta:Math.max(...heap),peakProcessRss:Math.max(...rss)});
}
