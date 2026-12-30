// REST snapshots retain the original Firestore types and write preconditions.
// The planner only accepts the fields used by the two Hall contracts.
import {isDeepStrictEqual as same} from 'node:util';
import {HALL_BOARD as board,validScore,validKey,validAlias,rankScores} from '../../shared/unifiedHall.js';
import {planMigration,migrate} from './migrate.mjs';
import {check,sources} from './hall-admin.mjs';

const mapValues=(obj,fn)=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,fn(v)]));
function value(item) {
  if ('nullValue' in item) return null;
  if ('stringValue' in item) return item.stringValue;
  if ('booleanValue' in item) return item.booleanValue;
  if ('arrayValue' in item) return (item.arrayValue.values??[]).map(value);
  if ('mapValue' in item) return decode(item.mapValue.fields??{});
  // REST omits the fractional part at whole seconds. Preserve sub-ms precision.
  if ('timestampValue' in item) return {timestampValue:item.timestampValue.replace(/\.0+Z$/,'Z')};
  if ('integerValue' in item && Number.isSafeInteger(Number(item.integerValue))) return Number(item.integerValue);
  throw Error('Unsupported or unsafe ranking field');
}
const decode=fields=>mapValues(fields,value);
export function encode(obj) {
  return mapValues(obj,v=>{
    if (v===null) return {nullValue:null};
    if (typeof v==='string') return {stringValue:v};
    if (typeof v==='boolean') return {booleanValue:v};
    if (Number.isSafeInteger(v)) return {integerValue:String(v)};
    if (Array.isArray(v)) return {arrayValue:{values:v.map(x=>encode({x}).x)}};
    if (v?.timestampValue) return v;
    check(v && typeof v==='object','Invalid ranking value');
    return {mapValue:{fields:encode(v)}};
  });
}

const idValid=x=>typeof x==='string' && /^[a-f0-9]{32}$/.test(x);
const keys=(obj,allowed)=>Object.keys(obj).every(key=>allowed.includes(key));
export function configOf(doc) {
  if (!doc) return null;
  const c=decode(doc.fields);
  check(c.schemaVersion===2 && typeof c.active==='boolean' && typeof c.legacyReadOnly==='boolean' &&
    keys(c,['schemaVersion','active','legacyReadOnly','migrationId','freshStart']) &&
    (!('freshStart' in c) || c.freshStart===true && c.legacyReadOnly && !('migrationId' in c)) &&
    (!('migrationId' in c) || idValid(c.migrationId) && !c.active && c.legacyReadOnly),
    'Unrecognized board configuration. Review it manually.');
  return c;
}

function validateV2(rows) {
  const records=[];
  for (const [path,item] of Object.entries(rows)) {
    if (!path.startsWith(board+'/')) continue;
    const [kind,id,...extra]=path.slice(board.length+1).split('/');
    check(id && !extra.length,'Unexpected V2 document');
    if (kind==='owners') {
      check(keys(item,['alias','rowKey']) && validKey(item.rowKey) && validAlias(item.alias) &&
        rows[board+'/claims/'+item.rowKey]?.uid===id,'Unpaired V2 identity');
    } else if (kind==='claims') {
      check(keys(item,['uid']) && typeof item.uid==='string' && validKey(id) &&
        rows[board+'/owners/'+item.uid]?.rowKey===id,'Unpaired V2 claim');
    } else {
      const claim=rows[board+'/claims/'+id];
      check(kind==='entries' && validKey(id) && claim && rows[board+'/owners/'+claim.uid]?.alias===item.alias &&
        keys(item,['alias','clearedBattles','difficulty','tier','bestDamage','acceptedAt','starterDeckId']) &&
        validScore(item,true) && item.tier===(item.difficulty??1),'Invalid or unowned V2 entry');
      const time=item.acceptedAt?.timestampValue;
      check(Number.isFinite(Date.parse(time)),'Missing acceptance time');
      const nanos=Number((time.split('.')[1]??'').replace('Z','').padEnd(9,'0'));
      records.push({...item,accepted:Math.floor(Date.parse(time)/1000),nanos,owner:id,eligible:true,public:true});
    }
  }
  return {count:records.length,top:rankScores(records).map(r=>board+'/entries/'+r.owner)};
}

export async function stage({docs,readTime}) {
  const config=configOf(docs[board]);
  // A board opened without an import must stay separate even after an emergency pause.
  if (config?.freshStart) {
    const v2=Object.fromEntries(Object.entries(docs).filter(([k])=>k.startsWith(board+'/')));
    const current=validateV2(mapValues(v2,doc=>decode(doc.fields)));
    return {config,updates:{},current,report:{freshStart:true,changed:0,before:current.count,after:current.count}};
  }
  const rows=mapValues(docs,doc=>decode(doc.fields));
  const legacy={};
  for (const source of sources) {
    const item=legacy[source]={board:null,cut:null};
    for (const path of Object.keys(rows).filter(k=>k.startsWith(source+'/'))) {
      const name=path.slice(source.length+1);
      check(['board','cut','decks'].includes(name),'Additional legacy document requires review');
      item[name]=rows[path];
    }
    if (item.decks) check(item.board && item.decks.schemaVersion===1 && item.decks.rows,'Orphaned legacy deck tags');
  }
  const plan=planMigration(legacy);
  check(!plan.report.invalid,'Invalid legacy rankings or cut. Import blocked.');
  const current=validateV2(rows);
  const updates={};
  // Reuse the exact offline planner. Overlay the planned writes in memory, then
  // compare-and-set them as a single batch while both client write paths are closed.
  const changed=await migrate(plan,{
    stamp:n=>({timestampValue:new Date(Date.parse(readTime)-150+n).toISOString()}),
    transaction:fn=>fn({
      get:async path=>rows[path],
      set:(path,data)=>{updates[path]=encode(data);rows[path]=data;}
    })
  });
  const projected=validateV2(rows);
  return {config,updates,current,report:{...plan.report,changed,before:current.count,after:projected.count}};
}

const frozen={schemaVersion:2,active:false,legacyReadOnly:true};
export async function startFresh(store,snapshot,op) {
  const {docs}=snapshot;
  const config=configOf(docs[board]);
  if (op==='fresh') {
    check(!config && !Object.keys(docs).some(k=>k.startsWith(board+'/')),'A fresh board requires an empty V2 namespace');
    check((await store.top()).length===0,'V2 already has scores');
  } else {
    check(op==='resume-fresh' && config?.freshStart && !config.active,'Not a paused fresh board');
    await verify(store,snapshot);
  }
  // Create-only on first launch, guarded by the board version on resume.
  await store.commit(docs,{[board]:encode({...frozen,active:true,freshStart:true})});
}
export async function freeze(store,snapshot) {
  const {config}=await stage(snapshot);
  check(!config || !config.active && !config.legacyReadOnly,'Already active or frozen');
  await store.commit(snapshot.docs,{[board]:encode(frozen)});
}
export async function pause(store,doc) {
  const config=configOf(doc);
  check(config?.active,'V2 not active');
  await store.commit({[board]:doc},{[board]:encode({...config,active:false})});
}

export async function importFrozen(store,backup,id,saveJournal) {
  const {updates,config,report}=await stage(backup);
  check(idValid(id) && same(config,frozen),'Freeze first. Do not repeat an import.');
  updates[board]=encode({...frozen,migrationId:id});
  // Write-ahead recovery if the network fails after a successful commit.
  await saveJournal({id,updates});
  await store.commit(backup.docs,updates);
  return report.changed;
}

export async function verify(store,snapshot) {
  const result=await stage(snapshot);
  check(result.report.changed===0,'Unmigrated or improved legacy scores remain');
  check(same(await store.top(),result.current.top),'Indexed server TOP 50 does not match the A ranking');
  return result.current.top.length;
}

// A journal never supplies write targets on its own. Reconstruct each from the
// current, still-sealed import, verify old + new sets, then guard every write.
export async function finish(store,snapshot,before,journal,operation) {
  const {docs}=snapshot;
  const config=configOf(docs[board]);
  check(['activate','rollback'].includes(operation) && config?.migrationId===journal.id && idValid(journal.id)
    && same(configOf(before.docs[board]),frozen),'No matching unopened import');
  const changes={};
  const expected=new Set([...Object.keys(before.docs),...Object.keys(journal.updates)]);
  check(expected.size===Object.keys(docs).length,'Document count changed');
  for (const path of expected) {
    const doc=docs[path],original=before.docs[path];
    if (Object.hasOwn(journal.updates,path)) {
      check(doc && same(decode(doc.fields),decode(journal.updates[path])),'Imported fields changed. Do not overwrite.');
      check(doc.updateTime===docs[board].updateTime,'Imported version changed. Do not overwrite.');
      changes[path]=original?.fields??null;
    } else check(original.updateTime===doc?.updateTime,'Unrelated state changed');
  }
  if (operation==='rollback') {
    await store.commit(docs,changes);
  } else {
    await verify(store,snapshot);
    await store.commit(docs,{[board]:encode({...frozen,active:true})});
  }
}
