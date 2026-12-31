// No implicit deployment. "inspect" is read-only on Firebase. Every mutation is
// a separate, explicit operator command against an already reviewed snapshot.
import {existsSync,mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
import {join,resolve,relative,isAbsolute,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {isDeepStrictEqual as same} from 'node:util';
import {HALL_BOARD as board} from '../../shared/unifiedHall.js';
import {production,project,candidateRules,indexState,check} from './hall-admin.mjs';
import {configOf,stage,startFresh,freeze,importFrozen,verify,finish,pause} from './hall-migration.mjs';

const repo=realpathSync(resolve(dirname(fileURLToPath(import.meta.url)),'../..'));
const digest=data=>createHash('sha256').update(data).digest('hex');
const stringify=data=>JSON.stringify(data,null,2)+'\n';
const write=(dir,name,data)=>{
  const path=join(dir,name);
  const contents=typeof data==='string'?data:stringify(data);
  writeFileSync(path,contents,{mode:0o600,flag:'wx'});
  check(digest(readFileSync(path))===digest(contents),'Backup verification failed');
};

function directory(id,create=false) {
  check(/^[a-f0-9]{32}$/.test(id),'A backup ID is required');
  const root=process.platform==='win32'?process.env.LOCALAPPDATA:homedir();
  const dir=join(root,'SyntaxAtlas','HallV2',project,id);
  const inside=(parent,path)=>{
    const rel=relative(parent,path);
    return !rel || !rel.startsWith('..') && !isAbsolute(rel);
  };
  for (const base of [repo,process.env.OneDrive,process.env.OneDriveCommercial].filter(Boolean)) {
    check(!inside(base,dir),'Backup must be outside Git and OneDrive');
  }
  if (create) mkdirSync(dir,{mode:0o700,recursive:true});
  check(realpathSync(dir)===dir,'Refuse redirected backup directory');
  return dir;
}
const read=(id,file)=>JSON.parse(readFileSync(join(directory(id),file),'utf8'));
const nextId=()=>randomUUID().replaceAll('-','');

export async function capture(api,save) {
  const report={project},state={};
  // Independent read grants: a denied Auth config read must not discard a good backup.
  for (const name of ['authentication','rules','indexes','fields','snapshot']) {
    try {
      const value=name==='snapshot'?await api.firestore.snapshot():await api[name]();
      save(name+'.json',value);
      state[name]=value;
      report[name]='OK';
    } catch(e) {
      report[name]=/^HTTP \d{3} /.test(e.message)?e.message.slice(0,8):'FAILED';
    }
  }
  report.complete=Object.keys(state).length===5;
  if (state.authentication) report.anonymous=state.authentication.anonymous;
  if (state.rules) {
    const files=state.rules.ruleset.source.files;
    const result=files.length===1?candidateRules(files[0].content):{status:'REVIEW'};
    report.rulesStatus=result.status;
    report.knownSharedRules=!!result.known;
    report.release=state.rules.release.rulesetName;
    if (result.candidate) {
      save('current.rules',files[0].content);
      save('candidate.rules',result.candidate);
      report.candidateSHA256=digest(result.candidate);
    }
  }
  if (state.indexes) report.entries=indexState(state.indexes);
  if (state.snapshot) {
    const {docs,readTime}=state.snapshot;
    report.readTime=readTime;
    report.boardPresent=!!docs[board];
    try {
      const config=configOf(docs[board]);
      report.active=config?.active??false;
      report.legacyReadOnly=config?.legacyReadOnly??false;
      report.staged=!!config?.migrationId;
      report.plan=(await stage(state.snapshot)).report;
    } catch {
      report.validation='STOP. Inspect the private backup before proceeding.';
    }
  }
  save('report.json',report);
  return {state,report};
}

export function approved(args) {
  const [op='inspect',id,confirm]=args;
  if (op==='inspect') check(args.length<=1,'inspect takes no arguments');
  else {
    check(['index','fresh','resume-fresh','freeze','import','activate','rollback','pause'].includes(op) &&
      args.length===3 && /^[a-f0-9]{32}$/.test(id) && confirm==='--confirm='+project+'/'+op,
    'Only an explicitly confirmed operation with its reviewed backup ID is allowed');
  }
  return {op,id};
}

async function main() {
  const {op,id}=approved(process.argv.slice(2));
  const previous=id?read(id,'report.json'):null;
  if (id) check(previous.project===project && previous.complete,'Missing completed review');
  const api=await production();
  const backup=nextId(),dir=directory(backup,true);
  console.log('Private backup ID',backup);
  const save=(name,data)=>write(dir,name,data);
  if (op==='pause') {
    const status=await api.firestore.board();
    save('board.json',status);
    await pause(api.firestore,status.config);
    check(!configOf((await api.firestore.board()).config).active,'Verify pause');
    return;
  }
  const {state,report}=await capture(api,save);
  console.log(stringify(report));
  check(report.complete && report.plan,'Incomplete backup or invalid source. No writes.');
  if (op==='inspect') {
    if (report.active || report.staged) console.log('Server rows verified',await verify(api.firestore,state.snapshot));
    return;
  }
  check(report.release===previous.release && report.candidateSHA256===previous.candidateSHA256 &&
    same(state.snapshot.docs,read(id,'snapshot.json').docs),'Changed since review. Inspect again.');
  if (op==='index') {
    check(report.entries==='MISSING' && previous.entries==='MISSING','Do not duplicate an index');
    const result=await api.createIndex();
    save('index-operation.json',result);
    console.log('Index creation requested. Inspect again for READY.');
    return;
  }
  check(report.rulesStatus==='V2' && report.knownSharedRules,'Shared rules differ. Stop for review.');
  if (op!=='rollback') check(report.anonymous && report.entries==='READY','Auth or index not ready');
  const store=api.firestore;
  const fresh=op==='fresh' || op==='resume-fresh';
  if (fresh) {
    await startFresh(store,state.snapshot,op);
  } else if (op==='freeze') {
    await freeze(store,state.snapshot);
  } else if (op==='import') {
    const changes=await importFrozen(store,state.snapshot,backup,journal=>save('journal.json',journal));
    console.log('Imported',changes,'verified server rows',await verify(store,await store.snapshot()));
  } else {
    const original=configOf(state.snapshot.docs[board])?.migrationId;
    check(original && existsSync(join(directory(original),'journal.json')),'Missing sealed import receipt');
    await finish(store,state.snapshot,read(original,'snapshot.json'),read(original,'journal.json'),op);
  }
  const result=configOf((await store.board()).config);
  check(result?.active===(op==='activate' || fresh) && result.legacyReadOnly && Boolean(result.freshStart)===fresh &&
    Boolean(result.migrationId)===(op==='import'),'Check write outcome before retry');
  console.log('Verified',op,'Run inspect before the next step.');
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  main().catch(e=>{
    // Never log raw SDK errors, rule sources, credentials, or user data.
    const safe=e.stack?.split('\n')[1]?.includes('at check (');
    console.error(safe?e.message:'Operation stopped. Check CLI login, access, backup path and read back state before retry.');
    process.exitCode=1;
  });
}
