// Operator-only readback and narrowly scoped preparation. Nothing here writes to Firebase.
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {production,project,check,candidateRules} from '../beta0921/hall-admin.mjs';

const hash=text=>createHash('sha256').update(text).digest('hex');
const lf=text=>text.replaceAll('\r\n','\n');
const local=lf(readFileSync(new URL('../../firebase/firestore.rules',import.meta.url),'utf8'));
const block=/  \/\/ Version 2 [\s\S]*?(?=  match \/(?:syntaxAtlasHall\/board|\{hall\}\/decks) \{)/g;
const replacement=local.match(block)?.[0];
const prior='5269cd72c0a40ff700097918e56a50329d45290d49786c00bd9cc0528ed3df25';
export function prepare(live){
 const matches=live.match(block);
 check(replacement&&matches?.length===1&&hash(lf(matches[0]))===prior,'Unrecognized pre-patch V2 block. Stop for review.');
 const newBlock=live.includes('\r\n')?replacement.replaceAll('\n','\r\n'):replacement;
 const next=live.replace(block,()=>newBlock);
 const verified=candidateRules(next);
 check(verified.known&&verified.status==='V2'&&verified.candidate===next,'Unknown shared rules. Stop for review.');
 return next;
}

function content(backup){
 const files=backup.ruleset.source.files;
 check(files.length===1&&files[0].content,'Review multi-file ruleset');
 return files[0].content;
}
async function fingerprint(api){
 // Document update time changes on every write. Persist no names, raw keys or scores.
 const {docs}=await api.firestore.snapshot();
 const versions=Object.keys(docs).sort().map(path=>[path,docs[path].updateTime]);
 const ranking=await api.firestore.top();
 return {documents:versions.length,top:ranking.length,digest:hash(JSON.stringify([versions,ranking]))};
}
async function main(mode){
 check(['prepare','preflight','verify'].includes(mode),'Expected prepare, preflight or verify');
 const api=await production();
 const backup=await api.rules();
 const dir=new URL('../../.local-validation/beta0923-live/',import.meta.url);
 const read=file=>readFileSync(new URL(file,dir),'utf8');
 const write=(file,value)=>writeFileSync(new URL(file,dir),typeof value==='string'?value:JSON.stringify(value,null,2),{flag:'wx'});
 const config={firestore:{rules:'firestore.rules'}};
 if(mode==='prepare'){
  mkdirSync(dir);
  write('backup.json',backup);
  const live=content(backup);
  write('original.rules',live);
  const next=prepare(live);
  write('firestore.rules',next);
  write('before.json',await fingerprint(api));
  write('firebase.json',config);
  console.log(project,backup.release.rulesetName,'backed up. Candidate SHA-256:',hash(next));
  return;
 }
 const saved=JSON.parse(read('backup.json'));
 const prepared=prepare(content(saved));
 check(prepared===read('firestore.rules')&&read('firebase.json')===JSON.stringify(config,null,2),'Candidate or configuration changed');
 if(mode==='preflight'){
  check(saved.release.rulesetName===backup.release.rulesetName&&content(saved)===content(backup),'Production rules changed');
  write('at-deploy.json',await fingerprint(api));
  console.log(project,'unchanged release',saved.release.rulesetName);
  return;
 }
 check(lf(content(backup))===lf(prepared),'Published rules differ');
 const after=await fingerprint(api);
 console.log(project,backup.release.rulesetName,after);
 check(JSON.parse(read('at-deploy.json')).digest===after.digest,'Concurrent leaderboard change. Review without writing.');
 console.log('All document versions and Top 50 unchanged');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main(process.argv[2]);
