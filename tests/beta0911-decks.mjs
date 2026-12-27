// Matrix driver for the unchanged 0.9.9 pilot. Isolate each attempt, including
// failed runs, so that no retries or best-of-seed selection enter the results.
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {availableParallelism} from 'node:os';
import assert from 'node:assert/strict';

const [rootArg,dirArg,workers='2',mode='common']=process.argv.slice(2);
const root=resolve(rootArg),dir=resolve(dirArg);
assert.ok(['common','reference'].includes(mode));
const names=['traveler','herald','editor','collector','storyteller'].flatMap(id=>[id+'1',id+'2']);
const jobs=Math.min(availableParallelism(),Math.max(1,Number(workers)));
const checkpoints=[1,2,3,4,5,6,7,12,17,27,37,42,47,48,49,50];

function run(name,seed){
 const destination=resolve(dir,mode,name,seed);
 assert.ok(!existsSync(destination),destination+' must be fresh');
 mkdirSync(destination,{recursive:true});
 const env={...process.env,VITE_HALL_FIRESTORE_ENABLED:'false',SB_TRIP_DIR:destination,
  SB_CHECKPOINTS:checkpoints.join(',')};
 delete env.SB_TACTICS;
 if(mode==='reference'&&name==='traveler2')env.SB_TACTICS='{"47":3,"48":8}';
 const start=Date.now();
 return new Promise((done,reject)=>{
  const p=spawn(process.execPath,['tests/beta099-journey.mjs',name,seed],{cwd:root,env,windowsHide:true});
  let output='';
  for(const stream of [p.stdout,p.stderr])stream.on('data',chunk=>{output+=chunk});
  p.on('error',reject);
  p.on('close',(code,signal)=>{
   const seconds=(Date.now()-start)/1000;
   const finish=output.match(/(\d+) (CONTENT_COMPLETE|[A-Z_]+) (\d+) (\d+)\s*$/);
   const metadata={name,seed,seconds,code,signal,status:finish?.[2]??'ERROR',battle:Number(finish?.[1])||null};
   writeFileSync(destination+'/run.log',output);
   writeFileSync(destination+'/metadata.json',JSON.stringify(metadata));
   console.log(new Date().toISOString(),JSON.stringify(metadata));
   const file=destination+'/'+name+'.json';
   if(!finish||!existsSync(file)||JSON.parse(readFileSync(file)).difficulty!==Number(name.at(-1)))process.exitCode=1;
   done();
  });
 });
}
for(const seed of mode==='common'?['school-7','class-911','atlas-911']:['school-7']){
 const queue=mode==='common'?[...names]:names.slice(0,2);
 const start=Date.now();
 await Promise.all(Array.from({length:jobs},async()=>{
  while(queue.length)await run(queue.shift(),seed);
 }));
 console.log(seed,'elapsed seconds',(Date.now()-start)/1000);
}
