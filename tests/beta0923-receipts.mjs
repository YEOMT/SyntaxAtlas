// Compare the same controller receipts with the archived and current attack-record UI.
// npm run dev, then node tests/beta0923-receipts.mjs <01ec710 checkout> <school-7 inputs>
import {chromium,expect} from '@playwright/test';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {base,boot,scene} from './helpers/battle024.js';
import {start,send} from './helpers/starter096.js';
import {attack} from './helpers/attack098.js';
import {bossReview} from '../src/engine/bossReview.js';

assert.equal(new URL(base).hostname,'127.0.0.1');
const [archive,inputs]=process.argv.slice(2);
const old=readFileSync(resolve(archive,'src/ui/overlays.js'),'utf8');
assert.ok(!old.includes('bossReview'));
const records=new Map();
for(const n of [3,7,12,17,22,27,32,37,42,47]){
 const atFloor=[27,37].includes(n);
 records.set(n,attack(1,n,n===37?'You improved questions that created habits':'I run',{
  expectedZero:n===12,inspectEdit(c){if(atFloor)c._state.combat.enemyState.hp=1;}
 }));
}
const c=start('traveler',{difficulty:2,seed:'school-7'});
const commands=JSON.parse(readFileSync(resolve(inputs,'school-7-2.json'),'utf8').replaceAll('__RUN__',c.getState().runId));
for(const cmd of commands){
 const {resolution:r}=send(c,cmd.type,cmd);
 if(cmd.type!=='SUBMIT')continue;
 const n=c.getState().progress.battleNumber;
 if(n>=48&&!records.has(n))records.set(n,r);
}
assert.equal(records.size,13);
const browser=await chromium.launch();
const errors=[];
try{
 for(const version of ['before','after']){
  const dir='.local-validation/beta0923/'+version;
  mkdirSync(dir,{recursive:true});
  const p=await browser.newPage({viewport:{width:1280,height:900},serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==new URL(base).origin)return route.abort();
   if(version==='before'&&url.pathname==='/src/ui/overlays.js')
    return route.fulfill({contentType:'text/javascript',body:old});
   return route.continue();
  });
  await boot(p);await scene(p,{stage:8,round:4});
  for(const [n,r] of records){
   await p.evaluate(async resolution=>{
    document.querySelector('dialog[open]')?.close();
    const {openRecords}=await import('/src/ui/overlays.js');
    const state=q.c.getState();
    state.stats.history=[resolution];
    openRecords(q.c.getProfile(),state,{initialTab:'recent'});
   },r);
   const receipt=p.locator('dialog[open] .attack-receipt').first();
   await receipt.locator(':scope > summary').click();
   await expect(receipt).toContainText('실제 피해');
   const notes=version==='after'?bossReview(r)?.notes??[]:[];
   assert.deepEqual(await receipt.locator('.boss-review').allTextContents(),notes);
   await receipt.screenshot({path:dir+'/boss-'+n+'.jpg',quality:87});
   console.log(version,n,notes);
  }
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
