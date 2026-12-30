// Direct invocation is offline only. cutover.mjs reuses this planner for a sealed,
// conditional Firestore commit. Never log private keys, legacy names or raw rows.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {validateFirestoreHallBoard,firestoreHallCut} from '../../shared/firestoreHallContract.js';
import {isStarterDeckId} from '../../shared/hallLocalContract.js';
import {HALL_BOARD as boardPath,compareScores,createIdentity,rankScores,validKey,validAlias} from '../../shared/unifiedHall.js';

const sources=['syntaxAtlasHall','syntaxAtlasHallD1','syntaxAtlasHallD2'];
export function planMigration(snapshot){
 const totals={listed:0,invalid:0,expired:0,duplicate:0,unknownDifficulty:0,unknownDeck:0};
 const keep=new Map();
 for(const [index,source] of sources.entries()){
  const item=snapshot[source];
  if(!item)throw Error('Missing source. Represent a confirmed empty board with {board:null,cut:null}.');
  const {board,cut,decks}=item;
  if(board===null&&cut===null)continue;
  const count=board?.order?.length;
  totals.listed+=count||0;
  try{
   validateFirestoreHallBoard(board);
   if(!isDeepStrictEqual(cut,firestoreHallCut(board)))throw Error();
  }catch{totals.invalid+=count||1;continue;}
  const ordered=Object.values(board.rows).sort((a,b)=>a.acceptedOrder-b.acceptedOrder);
  for(const {uid,acceptedOrder,clearedBattles,bestDamage} of ordered){
   if(uid.includes('/')||/^__.*__$/.test(uid)){totals.invalid++;continue;}
   if(snapshot.expired?.includes(uid)){totals.expired++;continue;}
   const prior=keep.get(uid),tag=index&&decks?.schemaVersion===1&&decks.rows?.[uid];
   const starterDeckId=tag?.acceptedOrder===acceptedOrder&&isStarterDeckId(tag.starterDeckId)?tag.starterDeckId:null;
   const score={difficulty:index||null,tier:index||1,clearedBattles,bestDamage,starterDeckId};
   if(prior){totals.duplicate++;if(compareScores(score,prior.score)>=0)continue;}
   // Local ordinal within the verified source preserves order, not wall-clock time.
   keep.set(uid,{uid,score,ordinal:index*50+ordered.findIndex(r=>r.uid===uid)});
  }
 }
 const rows=[...keep.values()].sort((a,b)=>a.ordinal-b.ordinal);
 const preview=rankScores(rows.map(({score,ordinal})=>({...score,accepted:ordinal,owner:String(ordinal),eligible:true,public:true})));
 totals.unknownDifficulty=rows.filter(r=>!r.score.difficulty).length;
 totals.unknownDeck=rows.filter(r=>!r.score.starterDeckId).length;
 return {rows,report:{...totals,owners:rows.length,outside:rows.length-preview.length,
  sample:preview.filter((_,i)=>i<4||i===49).map(({rank,clearedBattles,difficulty,bestDamage})=>({rank,clearedBattles,difficulty,bestDamage}))}};
}

// One private transaction per owner. Read the current live score in the retry,
// never reuse an earlier dump of v2. An invalid source blocks the whole apply.
export async function migrate(plan,{transaction,stamp}){
 if(plan.report.invalid)throw Error('Reconcile invalid boards before applying.');
 let changed=0;
 for(const {uid,score,ordinal} of plan.rows){
  const owner=boardPath+'/owners/'+uid;
  const proposed=createIdentity();
  changed+=await transaction(async({get,set})=>{
   const current=await get(owner),identity=current??proposed;
   const {rowKey,alias}=identity;
   if(!validKey(rowKey)||!validAlias(alias))throw Error('Invalid identity');
   const claim=boardPath+'/claims/'+rowKey,path=boardPath+'/entries/'+rowKey;
   const existing=await get(claim),previous=await get(path);
   if(current?existing?.uid!==uid:existing||previous)throw Error('Ownership conflict');
   if(previous&&compareScores(score,previous)>=0)return 0;
   if(!current){set(owner,identity);set(claim,{uid});}
   set(path,{...score,alias,acceptedAt:stamp(ordinal)});
   return 1;
  });
 }
 return changed;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {report}=planMigration(JSON.parse(readFileSync(process.argv[2],'utf8')));
 console.log(JSON.stringify(report,null,2));
 if(report.invalid)process.exitCode=1;
}
