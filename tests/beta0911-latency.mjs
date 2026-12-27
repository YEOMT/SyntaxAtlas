// Usage: node tests/beta0911-latency.mjs ../beta0911-base
// Parser time only. Identical card sequences, no controller or screen time.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const load=(root,path)=>import(pathToFileURL(resolve(root,'src',path)).href);
const sentences=readFileSync(new URL('./fixtures/beta0911.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1).map(t=>t.split('\t')[3]);
const stress=[
 'It is important to read the book and to help the children and to write a story and to play a game at home.',
 'It is easy to write a story and to play a game and to help a friend and to visit the school and to.',
 'It is important to read books and and to write stories.',
 'I know that it is important to read books and to.',
 'Having finished reading the book, he went home.',
 'Having finished reading the book he, went home.'
];
const samples=sentences.concat(stress);
const versions=[];
for(const root of [process.argv[2],'.']){
 const {gradingRegistry:registry}=await load(root,'data/language/index.js');
 const {snapshotFromText,analyzeSentence}=await load(root,'engine/grammar/index.js');
 const snapshots=samples.map(s=>snapshotFromText(s,{registry}));
 assert.equal(Math.max(...snapshots.map(s=>s.orderedTokens.length)),24);
 versions.push({policy:registry.gradingPolicy,snapshots,times:[],statuses:[],run:i=>analyzeSentence(snapshots[i],registry)});
}
const shapes=v=>v.snapshots.map(s=>s.orderedTokens.map(t=>[t.cardDefId,t.selectionId]));
assert.deepEqual(...versions.map(shapes));
for(let r=0;r<8;r++)for(let i=0;i<samples.length;i++){
 for(const v of (r+i)%2?[...versions].reverse():versions){
  const t=performance.now();
  const a=v.run(i);
  if(r>1)v.times.push(performance.now()-t);
  const grade=a.credit?.grade??a.status;
  if(r===0)v.statuses.push(grade);
  else assert.equal(grade,v.statuses[i]);
 }
}
for(const v of versions){
 v.times.sort((a,b)=>a-b);
 const quantile=q=>+v.times[Math.ceil(v.times.length*q)-1].toFixed(3);
 console.log({policy:v.policy,n:v.times.length,medianMs:quantile(.5),p95Ms:quantile(.95),maxMs:quantile(1),stress:v.statuses.slice(-stress.length)});
}
