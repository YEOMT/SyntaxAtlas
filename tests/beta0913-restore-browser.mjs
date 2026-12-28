// node tests/beta0913-restore-browser.mjs ../beta0913-base ../beta0912-base [../beta0915-base]
// Replay in unmodified historical engines, cross the JSON/IndexedDB boundary,
// and compare the very next hand with the old engine. No user profile required.
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const stream=await readFile(new URL('fixtures/beta0912-review-28.json',import.meta.url),'utf8');
async function saves(dir,version){
 const legacy=file=>import(pathToFileURL(resolve(dir,file)));
 const {start,send}=await legacy('tests/helpers/starter096.js');
 const {learningRecord}=await legacy('src/engine/learningRecords.js');
 const c=start('traveler',{seed:'review-28'}),snapshots=[];
 const steps=JSON.parse(stream.replaceAll('__RUN__',c.getState().runId));
 let record,prefix;
 const snap=where=>snapshots.push({where,state:c.getState(),profile:c.getProfile(),record,version});
 const last=steps.pop();
 for(const cmd of steps){
  const {resolution}=send(c,cmd.type,cmd);
  if(cmd.type==='SUBMIT')record=learningRecord(resolution);
  if(cmd.type==='NEXT_BATTLE'&&c.getState().progress.battleNumber===3){
   prefix=steps.indexOf(cmd);
   snap('battle');
  }
 }
 snap('reward');
 send(c,last.type,last);
 const s=c.getState(),shopId=s.shop.shopId;
 snap('unspent');
 const targetCardInstanceId=s.activeCardIds.find(id=>s.cardInstances[id].cardDefId==='card.child');
 const polish={type:'SHOP_SERVICE',expectedRevision:s.revision,commandId:'once',shopId,serviceKind:'POLISH',targetCardInstanceId};
 send(c,polish.type,polish);
 assert.equal(c.getState().economy.gold,16);
 snap('polished');
 const leave={type:'LEAVE_SHOP',expectedRevision:c.getState().revision,commandId:'exit',shopId};
 send(c,leave.type,leave);
 snap('entrance');
 send(c,'ENTER_STAGE');
 const after=c.getState();
 const next=[...steps,last,polish,leave,{type:'ENTER_STAGE'}];
 assert.ok(prefix>=0);
 // A resumed combat plays the authentic remaining commands, including its
 // last semantic verdict (the recorded app version on a NEW attack can differ).
 return snapshots.map(x=>({...x,polish,after,steps:next.slice(({battle:prefix+1,reward:steps.length,
   unspent:steps.length+1,polished:steps.length+2,entrance:steps.length+3})[x.where])}));
}
const [v12,v11,v14]=process.argv.slice(2);
const packets=[...await saves(v12,'0.90.12'),...await saves(v11,'0.90.11')];
assert.equal(packets.length,10);
if(v14){
 const extra=await saves(v14,'0.90.14');
 assert.equal(extra.length,5);
 packets.push(...extra);
}
const server=await createServer({base:'/',logLevel:'error',server:{port:5348,host:'127.0.0.1',strictPort:true,watch:null,hmr:false}});
await server.listen();
const browser=await chromium.launch();
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 const origin=server.resolvedUrls.local[0];
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.route('**/restore.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Restore</title>'}));
 await page.goto(origin+'restore.html');
 const rows=await page.evaluate(async data=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const {RunController}=await import('/src/game/runController.js');
  const {createPractice}=await import('/src/engine/practiceSession.js');
  const {verdict}=await import('/src/engine/verdict.js');
  const db=await new LocalStore({registry}).init();
  const eq=(a,b,label)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(label)};
  const out=[];
  for(const {where,profile,record,state,version,steps,after,polish} of data){
   const label=version+' '+where,id=profile.playerId,c=new RunController({profile});
   await db.saveProfile(profile);
   let run;
   if(where==='entrance'){
    await db.writeProgress(id,null,state);
    run=(await db.recentProgress(id)).run;
   }else{
    const slot=where==='reward'?2:where==='polished'?3:1;
    await db.saveRun(id,slot,state);
    run=await db.loadRun(id,slot);
   }
   if(!c.restoreRun(run).ok)throw Error('restore '+label);
   eq(c.getState(),state,'restored state: '+label);
   const prev=JSON.stringify(record);
   const summary=verdict(record);
   eq(summary.appVersion,version,'record version');
   eq(verdict({...record,practiceContext:{...record.practiceContext,appVersion:'0.90.10'}}).appVersion,'0.90.10','old label');
   eq(verdict({...record,practiceContext:{...record.practiceContext,appVersion:'9.99.99'}}).appVersion,null,'unknown version');
   const result=createPractice(record).check();
   eq(verdict(record,result).appVersion,'0.90.16','practice version');
   eq(result.analysis.credit.grade,summary.grade,'practice grade');
   eq(JSON.stringify(record),prev,'record mutation');
   if(where==='polished'&&c.dispatch(polish).ok)throw Error('replayed polish');
   eq(c.getState(),state,'practice/duplicate changed state: '+label);
   for(const cmd of steps){
    const r=c.dispatch(cmd);
    if(!r.ok)throw Error(label+' '+cmd.type+' '+r.message);
   }
   const end=c.getState();
   for(const k of ['config','eligibility','economy','activeCardIds','runes','entryGrants','rng','combat','shopHistory','cardInstances','settlementIds'])
    eq(end[k],after[k],label+' next '+k);
   out.push({version,where,grade:summary.grade,gold:end.economy.gold,deck:end.activeCardIds.length});
  }
  db.db.close();
  return out;
 },packets);
 assert.equal(rows.length,v14?15:10);
 console.table(rows);
}finally{await browser.close();await server.close()}
