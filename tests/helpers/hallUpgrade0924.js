// Firestore emulator only. Reproduce the old V2 denial on an active demo
// board, then install the same merged candidate checked by the deploy tool.
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {candidateRules} from '../../tools/beta0921/hall-admin.mjs';
import {prepare} from '../../tools/beta0923/rules.mjs';

export async function oldHall(hostPort){
 assert.match(hostPort,/^(127\.0\.0\.1|localhost):\d+$/);
 const [host,port]=hostPort.split(':');
 const tools=createRequire(resolve(process.env.FIREBASE_TEST_TOOLS_ROOT,'package.json'));
 const {initializeTestEnvironment}=tools('@firebase/rules-unit-testing');
 const load=async rules=>{
  const env=await initializeTestEnvironment({projectId:'demo-syntax-atlas',firestore:{host,port:+port,rules}});
  await env.cleanup();
 };
 const read=path=>execFileSync('git',['show',path],{encoding:'utf8'});
 const {candidate}=candidateRules(read('9388982:firebase/firestore.rules'));
 const block=/  \/\/ Version 2 [\s\S]*?(?=  match \/(?:syntaxAtlasHall\/board|\{hall\}\/decks) \{)/;
 const prior=read('01ec710:firebase/firestore.rules').match(block)[0];
 const old=candidate.replace(block,()=>prior);
 assert.equal(prepare(old),candidate);
 const sources=new Map(['src/services/unifiedHall.js','src/appVersion.js'].map(path=>['/'+path,read('970ab96:'+path)]));
 await load(old);
 return {
  sources,
  async update(){await load(candidate);sources.clear();}
 };
}
