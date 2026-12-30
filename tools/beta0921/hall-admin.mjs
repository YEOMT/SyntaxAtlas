// Operator only. Fixed project and hosts. No production SDK/config in the game bundle.
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {HALL_BOARD} from '../../shared/unifiedHall.js';

export const project = 'dsgames-fecef';
export const sources = ['syntaxAtlasHall','syntaxAtlasHallD1','syntaxAtlasHallD2'];
const read = file => readFileSync(new URL('../../firebase/'+file,import.meta.url),'utf8');
const index = JSON.parse(read('firestore.indexes.json')).indexes.find(x=>x.collectionGroup==='entries');
const definition = {queryScope:index.queryScope, fields:index.fields};
const rules = read('firestore.rules').replaceAll('\r\n','\n');
const start = rules.indexOf('  function anonymous()');
const end = rules.indexOf('\n\n  // DS Soccer');
const v2 = rules.slice(start,end);
const v1 = v2.replace(/  \/\/ Version 2 [\s\S]*?(?=  match \/\{hall\}\/decks)/,'')
             .replaceAll(' && legacyWrites()','');
export function check(ok,reason) {
  if (!ok) throw Error(reason);
}
check(start>0 && end>start && v1!==v2 && !v1.includes('syntaxAtlasHallV2'),'Review the local rules boundary');

// Construct a review file only. Never deploy this project's local rules over a shared DB.
export function candidateRules(live) {
  const newline=live.includes('\r\n')?'\r\n':'\n';
  const block=text=>text.replaceAll('\n',newline);
  // The live project predates even the D1/D2 split (9388982). Install
  // only V2 and the V1 freeze check, without granting new V1 paths.
  const extension=block(v2.slice(v2.indexOf('  // Version 2 '),v2.indexOf('  match /{hall}/decks')));
  const gate=' && legacyWrites()';
  const marker='  match /syntaxAtlasHall/board {';
  const gated=/allow (create|update): if anonymous\(\) && legacyWrites\(\)/g;
  const single=live.replace(extension,'').replace(gated,'allow $1: if anonymous()');
  const hash=createHash('sha256').update(single.replaceAll('\r\n','\n')).digest('hex');
  if (hash==='703827ae49f423b39a07fa1315a03f5243496e568a3517fe6e1ca8decdfc610b') {
    const candidate=single.replace(/allow (create|update): if anonymous\(\)/g,'$&'+gate)
      .replace(marker,()=>extension+marker);
    if (live===candidate || live===single)
      return {status:live===single?'V1':'V2',known:true,candidate};
    return {status:'REVIEW'};
  }
  const previous=block(v1), current=block(v2);
  const old=live.includes(previous);
  const target=old?previous:current;
  const [before,after,...duplicates]=live.split(target);
  if (after===undefined || duplicates.length || /syntaxAtlasHall|legacyWrites|boardReady/.test(before+after))
    return {status:'REVIEW'};
  const candidate=before+current+after;
  // Unknown shared rules must be examined and tested separately. Preserve every other byte.
  const known=candidate.replaceAll('\r\n','\n').trim()===rules.trim();
  return {status:old?'V1':'V2',known,candidate};
}

export function indexState(indexes) {
  const match=indexes.find(i=>{
    const fields=[...(i.fields??[])];
    if (fields.at(-1)?.fieldPath==='__name__' && fields.at(-1).order==='ASCENDING') fields.pop();
    return i.name?.includes('/collectionGroups/entries/indexes/') &&
      i.queryScope===index.queryScope && same(fields,index.fields);
  });
  return match?.state??'MISSING';
}

// Use the installed firebase-tools session in memory. Never accept pasted tokens,
// inherited emulator overrides or redirects to alternate API endpoints.
export async function production() {
  const cli=process.env.FIREBASE_CLI_JS;
  check(cli && !process.env.FIREBASE_TOKEN && !process.env.FIRESTORE_EMULATOR_HOST &&
    !process.env.FIREBASE_AUTH_EMULATOR_HOST && !process.env.FIREBASE_EMULATOR_HUB,
    'Set FIREBASE_CLI_JS to firebase-tools/lib/bin/firebase.js in a clean operator shell');
  const load=createRequire(resolve(cli));
  const account=load('../auth.js').getGlobalDefaultAccount();
  check(account?.user && account.tokens,'Firebase CLI login required');
  await load('../requireAuth.js').requireAuth({...account,nonInteractive:true,project,projectId:project});
  const api=load('../apiv2.js');
  const token=await api.getAccessToken();
  check(token,'Unable to authenticate Firebase CLI');
  const request=client(token);
  const p='projects/'+project;
  const info=await request('https://firebase.googleapis.com/v1beta1/'+p);
  check(info.projectId===project && info.state==='ACTIVE','Project mismatch or inactive project');
  const database=p+'/databases/(default)';
  const admin='https://firestore.googleapis.com/v1/'+database;
  const firestore=store(request,admin,database);
  async function pages(resource,field,query={}) {
    const result=[];
    let pageToken;
    do {
      const params=new URLSearchParams(query);
      if (pageToken) params.set('pageToken',pageToken);
      const response=await request(admin+'/collectionGroups/-/'+resource+'?'+params);
      result.push(...(response[field]??[]));
      pageToken=response.nextPageToken;
    } while (pageToken);
    return result;
  }
  return {
    firestore,
    async authentication() {
      const info=await request('https://identitytoolkit.googleapis.com/admin/v2/'+p+'/config?fields=signIn.anonymous.enabled');
      return {anonymous:info.signIn?.anonymous?.enabled===true};
    },
    async rules() {
      const host='https://firebaserules.googleapis.com/v1/';
      const release=await request(host+p+'/releases/cloud.firestore');
      check(release.rulesetName.startsWith(p+'/rulesets/'),'Unexpected ruleset project');
      const ruleset=await request(host+release.rulesetName);
      check(ruleset.name===release.rulesetName && ruleset.source?.files?.length,'Missing Firestore source');
      return {release,ruleset};
    },
    indexes:()=>pages('indexes','indexes'),
    fields:()=>pages('fields','fields',{filter:'indexConfig.usesAncestorConfig:false'}),
    createIndex:()=>request(admin+'/collectionGroups/entries/indexes',definition)
  };
}

function client(token) {
  return async (url,body)=>{
    const res=await fetch(url,{
      method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(60000),
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    });
    // An API error may include a document path, UID or submitted data.
    check(res.ok,'HTTP '+res.status+' '+new URL(url).hostname+' '+(body?'POST':'GET'));
    return res.json();
  };
}

export function emulatorStore() {
  const host=process.env.FIRESTORE_EMULATOR_HOST;
  check(/^(127\.0\.0\.1|localhost):[0-9]+$/.test(host),'Local emulator required');
  const db='projects/demo-syntax-atlas/databases/(default)';
  return store(client('owner'),'http://'+host+'/v1/'+db,db);
}

const writable=path=>path===HALL_BOARD || /^syntaxAtlasHallV2\/board\/(owners\/[^/]+|(claims|entries)\/[a-f0-9]{32})$/.test(path);
function store(request,admin,db) {
  const root=admin+'/documents';
  const prefix=db+'/documents/';
  async function board() {
    const [result]=await request(root+':batchGet',{documents:[prefix+HALL_BOARD]});
    check(result.readTime && (result.found?.name??result.missing)===prefix+HALL_BOARD,'Missing board read time');
    return {config:result.found??null,readTime:result.readTime};
  }
  return {
    board,
    async snapshot() {
      const {config,readTime}=await board();
      const docs={};
      if (config) docs[HALL_BOARD]=config;
      const names=[...sources,...['owners','claims','entries'].map(c=>HALL_BOARD+'/'+c)];
      for (const path of names) {
        const collectionId=path.split('/').at(-1);
        const parent=path.includes('/')?root+'/'+HALL_BOARD:root;
        const page=await request(parent+':runQuery',{readTime,structuredQuery:{from:[{collectionId}]}});
        for (const {document:doc} of page) {
          if (!doc) continue;
          check(doc.name.startsWith(prefix+path+'/') && doc.updateTime,'Invalid document metadata');
          docs[doc.name.slice(prefix.length)]=doc;
        }
      }
      return {readTime,docs};
    },
    async top() {
      const orderBy=[...index.fields,{fieldPath:'__name__',order:'ASCENDING'}]
        .map(({fieldPath,order})=>({field:{fieldPath},direction:order}));
      const rows=await request(root+'/'+HALL_BOARD+':runQuery',{
        structuredQuery:{from:[{collectionId:'entries'}],orderBy,limit:50}
      });
      return rows.filter(x=>x.document).map(x=>x.document.name.slice(prefix.length));
    },
    async commit(before,updates) {
      const writes=Object.entries(updates).map(([path,fields])=>{
        check(writable(path),'Non-V2 write blocked');
        const prior=before[path];
        check(!prior || prior.updateTime,'Missing document precondition');
        const name=prefix+path;
        return {...(fields?{update:{name,fields}}:{delete:name}),
          currentDocument:prior?{updateTime:prior.updateTime}:{exists:false}};
      });
      check(writes.length>0 && writes.length<=451,'Invalid migration batch size');
      const result=await request(root+':commit',{writes});
      check(result.writeResults?.length===writes.length,'Check commit outcome before retry');
      return result.commitTime;
    }
  };
}
