// Condense local observations without publishing profiles, run IDs or saves.
import {isDeepStrictEqual} from 'node:util';
import {resolve} from 'node:path';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const [base,next,target]=process.argv.slice(2);
const decks=['traveler','herald','editor','collector','storyteller'];
const seeds=['school-7','class-911','atlas-911'];
const checkpoints=[1,2,3,4,5,6,7,12,17,27,37,42,47,48,49,50];
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const sum=(rows,key)=>rows.reduce((n,r)=>n+(typeof key==='function'?key(r):r[key]),0);
function readRun(root,deck,difficulty,seed){
 const key=deck+difficulty,dir=resolve(root,'common',key,seed);
 const run=read(dir+'/'+key+'.json'),m=read(dir+'/metadata.json'),battles=read(dir+'/audit.json');
 assert.equal(m.name,key);assert.equal(m.seed,seed);
 assert.equal(run.deck,deck);assert.equal(run.difficulty,difficulty);assert.equal(run.seed,seed);
 assert.equal(m.battle,battles.length);
 assert.equal(m.code,m.status==='DEFEAT'?1:0);
 assert.ok(battles.every((b,i)=>b.n===i+1&&b.remaining>=0&&b.amberMismatch===0));
 const id=run.commands.find(c=>c.attackId).attackId.split(':')[0];
 const commands=JSON.parse(JSON.stringify(run.commands).replaceAll(id,'RUN'));
 return {m,battles,commands,results:run.results,shops:run.shops};
}

const opCount=row=>row.operations.length;
const shots=row=>row.order.length;
const note=b=>{
 if(b.killed)return 'cleared';
 const notes=['turns_exhausted'];
 if(!shots(b))notes.push('no_submission');
 if(b.crystals>0)notes.push('crystals_left='+b.crystals);
 if(b.layers>0)notes.push('layers_left='+b.layers);
 if(b.phases!==undefined)notes.push('golem_phase='+(1+b.phases));
 if(b.active)notes.push('shield_active');
 if(b.unlocked===false)notes.push('seal_active');
 if(b.threads<2)notes.push('threads_left='+(2-b.threads));
 notes.push('HP='+b.hp);
 return notes.join(' ');
};
const trips=[['case','deck','difficulty','seed','revision','outcome','last','lastStatus','wins','submissions','discard','prepare','operation','power','actualLoss','runeEvents','regional','breakthrough','shops','commands','sameTrace']];
const fights=[['case','revision','battle','outcome','openingFull','discard','prepare','operationTypes','submissions','remaining','power','actualLoss','runeEvents','regional','breakthrough','openingLinks','openingLinksUsed','usedLinks','amber4orLess','amberOver4','exchangeGuaranteed','opBranch','opExchange','opRetrieve','opSupply','opDiscard','opPrepare']];
const all={A:[],B:[]};
let serial=0;
for(const deck of decks)for(const d of [1,2])for(const seed of seeds){
 const id='D'+String(++serial).padStart(2,'0');
 const A=readRun(base,deck,d,seed),B=readRun(next,deck,d,seed);
 const same=['commands','results','shops','battles'].every(k=>isDeepStrictEqual(A[k],B[k]));
 if(!same)console.log('inspect divergence',id,A.commands.findIndex((cmd,i)=>!isDeepStrictEqual(cmd,B.commands[i])));
 for(const [rev,{m,battles:b,commands,shops}] of Object.entries({A,B})){
  all[rev].push({id,deck,d,seed,m,b});
  trips.push([id,deck,d,seed,rev,m.status,m.battle,note(b.at(-1)),sum(b,'killed'),sum(b,shots),sum(b,'discard'),sum(b,'prepare'),
   sum(b,opCount),sum(b,'power'),sum(b,'loss'),sum(b,'charged'),sum(b,'regions'),sum(b,'breaks'),shops.length,commands.length,same]);
  for(const n of checkpoints){
   const r=b[n-1];
   if(!r){fights.push([id,rev,n,'not_reached']);continue;}
   const o=r.followUp;
   fights.push([id,rev,n,note(r),r.opening||'not_found',r.discard,r.prepare,r.operations.join(' ')||'-',shots(r),r.remaining,
    r.power,r.loss,r.charged,r.regions,r.breaks,r.connectors,r.linkFromOpening,r.usedLinks,r.amber,r.amberOmitted,r.initialExchange,
    o?.status,o?.exchange,o?.retrieve,o?.supply,o?.discard,o?.prepare]);
  }
 }
}

function writeCsv(name,rows){
 const encode=v=>/[",\n]/.test(v)?'"'+v.replaceAll('"','""')+'"':v;
 writeFileSync(resolve(target,name),rows.map(row=>Array.from({length:rows[0].length},(_,i)=>encode(String(row[i]??''))).join(',')).join('\n')+'\n');
}
if(target){
 mkdirSync(target,{recursive:true});
 writeCsv('deck-routes.csv',trips);
 writeCsv('deck-battles.csv',fights);
}

for(const [rev,runs] of Object.entries(all)){
 if(rev==='B'&&trips.slice(1).every(r=>r.at(-1)))break;
 const total=runs.flatMap(r=>r.b);
 console.log(rev,total.length,sum(total,'killed'),sum(total,shots),sum(total,'power'),sum(total,'loss'),sum(total,'charged'));
 console.log('losses',Object.entries(Object.groupBy(runs.filter(r=>r.m.status==='DEFEAT'),r=>r.m.battle)).map(([k,g])=>k+'/'+g.length));
 for(const n of checkpoints){
  const b=runs.map(r=>r.b[n-1]).filter(Boolean);
  console.log('|', [n,b.length,b.filter(shots).length,b.filter(r=>r.opening).length,sum(b,'discard'),sum(b,'prepare'),sum(b,opCount),
    sum(b,shots),sum(b,'remaining'),sum(b,'power'),sum(b,'loss'),sum(b,'charged'),sum(b,'regions'),sum(b,'killed')].join(' | '),'|');
 }
 for(const deck of decks){
  const early=runs.filter(r=>r.deck===deck).flatMap(r=>r.b.slice(0,7));
  const ops=early.map(r=>r.followUp).filter(Boolean);
  console.log(deck,'opening',early.filter(r=>r.opening).length,'short',sum(early,'amber'),sum(early,'amberOmitted'),
   'connectors',sum(early,'connectors'),sum(early,'linkFromOpening'),sum(early,'usedLinks'),
   'guaranteed',sum(early,'initialExchange'),'normal operations',sum(early,opCount),
   'supplementary',sum(ops,'exchange'),sum(ops,'retrieve'),sum(ops,'supply'),sum(ops,'discard'),sum(ops,'prepare'),
   Object.entries(Object.groupBy(ops,r=>r.status)).map(([k,g])=>k+'/'+g.length));
 }
}
