// Core B and C are executed by the external qa/run.py sim wrapper from a
// single clean commit. Holdout and extra groups always use separate paths.
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {builds} from '../beta0920/student.mjs';

if(!isMainThread){
  const {travel}=await import('./journeys/trip.mjs');
  parentPort.on('message',({plan,pass})=>parentPort.postMessage(travel(plan,pass)));
}else{
  const [out,revision]=process.argv.slice(2);
  assert.ok(out&&/^[a-f0-9]{40}$/.test(revision),'output directory and revision label required');
  mkdirSync(out,{recursive:true});
  const csv=readFileSync(new URL('../beta0920/plans.csv', import.meta.url),'utf8').trim().split(/\r?\n/);
  const plans=csv.slice(1).map(line=>{
    const [id,deck,difficulty,style,seed,vocabularyMode]=line.split(',');
    return {id,deck,difficulty:Number(difficulty),style,seed,vocabularyMode};
  });
  assert.equal(plans.length,200);
  assert.equal(new Set(plans.map(({deck,difficulty,style,seed})=>[deck,difficulty,style,seed].join())).size,200);
  const extra=[...Object.entries(builds).flatMap(([build,[,,,deck,style]])=>
    ['traveler',deck].map((deck,i)=>({...plans[0],id:build+'-'+i,build,deck,style,seed:'sa20-005'}))),
    ...['STANDARD','ADVANCED','FREE'].map(vocabularyMode=>({...plans[0],id:vocabularyMode,vocabularyMode,style:'S3',seed:'sa20-006'})),
    {...plans[0],id:'first',first:true,seed:'sa20-007'},
    ...[1,2].map(difficulty=>({...plans[0],id:'holdout'+difficulty,style:'S4',seed:'sa20-008',difficulty}))];
  const holdout=readFileSync(new URL('./journeys/holdout.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1).map(line=>{
    const [id,deck,difficulty,style,seed,vocabularyMode]=line.split(',');
    return {id,deck,difficulty:Number(difficulty),style,seed,vocabularyMode};
  });
  const pool=({core:plans,extra,holdout})[process.env.CASESET??'core'];
  assert.ok(pool?.length);
  const jobs=pool.filter(p=>!process.env.ONLY||process.env.ONLY.split(',').includes(p.id))
    .map(plan=>({plan,pass:0,id:plan.id}));
  assert.ok(jobs.length,'Empty subset');
  const file=id=>join(out,id+'.json');
  const queue=jobs.filter(({id,plan,pass})=>{
    if(!existsSync(file(id)))return true;
    const cached=JSON.parse(readFileSync(file(id),'utf8'));
    assert.deepEqual(cached.plan,plan);
    assert.equal(cached.passAt,pass);
    assert.equal(cached.policy,'student-21.1');
    assert.equal(cached.revision,revision);
    assert.ok(['DEFEAT','CONTENT_COMPLETE'].includes(cached.status),'Use a fresh output directory after a stop');
    return false;
  });
  const started=Date.now();
  let done=0;
  console.log('new',queue.length,'cached',jobs.length-queue.length);
  const size=Math.min(Number(process.env.JOBS??4),queue.length);
  for(let i=0;i<size;i++) {
    const worker=new Worker(new URL(import.meta.url));
    let active;
    worker.on('message',r=>{
      const path=file(active.id);
      const data={revision,policy:'student-21.1',...r};
      writeFileSync(path+'.tmp',JSON.stringify(data));
      renameSync(path+'.tmp',path);
      console.log(++done,active.id,r.status,r.reached,r.attacks,Math.round((Date.now()-started)/1000));
      if(r.status==='STOP'){console.error(r.error);process.exitCode=1;}
      next();
    });
    function next(){
      active=queue.shift();
      if(active)worker.postMessage(active);
      else worker.terminate();
    }
    next();
  }
}
