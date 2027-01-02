import {isStarterDeckId,HALL_LIMIT} from './hallLocalContract.js';

// Public identity and admission order are independent of the expedition RNG.
export const HALL_BOARD='syntaxAtlasHallV2/board';
export const HALL_PROTOCOL='automatic.0921.v2';
const adjectives=['별빛','노을','은빛','새벽','달빛','하늘','바다','구름'];
const companions=['여우','사슴','수달','고래','참새','나비','토끼','펭귄'];
const aliasPattern=new RegExp('^('+adjectives.join('|')+')('+companions.join('|')+')-[0-9]{4}$');
export const validKey=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
export const validAlias=x=>typeof x==='string'&&aliasPattern.test(x);
// Only a separately confirmed public name may cross the local profile boundary.
// Trim ordinary spaces, not tabs, controls or invisible Unicode format marks.
export const validNickname=x=>typeof x==='string'&&/^[가-힣A-Za-z0-9]{1,12}$/u.test(x);
export function nicknameForInput(value){
 const name=typeof value==='string'?value.replace(/^ +| +$/g,''):'';
 return validNickname(name)?name:null;
}
export function createIdentity(){
 const bytes=crypto.getRandomValues(new Uint8Array(20));
 return {rowKey:Array.from(bytes.slice(0,16),b=>b.toString(16).padStart(2,'0')).join(''),
  alias:adjectives[bytes[16]%8]+companions[bytes[17]%8]+'-'+String((bytes[18]*256+bytes[19])%10000).padStart(4,'0')};
}
// This projection is the only student data allowed on the wire.
export function publicScore({alias,nickname,clearedBattles,difficulty,bestDamage,starterDeckId}){
 return {alias,clearedBattles,difficulty,bestDamage,starterDeckId,...(nickname!==undefined?{nickname}:{})};
}
export function validScore(row,legacy=false){
 return validAlias(row?.alias)&&(row.nickname===undefined||validNickname(row.nickname))&&Number.isSafeInteger(row.clearedBattles)&&row.clearedBattles>=0&&row.clearedBattles<=50&&
  Number.isSafeInteger(row.bestDamage)&&row.bestDamage>=0&&
  (row.difficulty===1||row.difficulty===2||legacy&&row.difficulty===null)&&
  (isStarterDeckId(row.starterDeckId)||legacy&&row.starterDeckId===null);
}
export const compareScores=(a,b)=>b.clearedBattles-a.clearedBattles||(b.difficulty??1)-(a.difficulty??1)||b.bestDamage-a.bestDamage;
const compareRows=(a,b)=>compareScores(a,b)||a.accepted-b.accepted||(a.nanos??0)-(b.nanos??0)||
 (a.owner<b.owner?-1:a.owner>b.owner?1:0);
export function rankScores(records){
 const owners=new Map();
 for(const record of records){
  if(!record.public||!record.eligible)continue;
  const prior=owners.get(record.owner);
  if(!prior||compareRows(record,prior)<0)owners.set(record.owner,record);
 }
 const top=[...owners.values()].sort(compareRows).slice(0,HALL_LIMIT);
 let rank=0;
 return top.map((entry,i)=>{
  if(!i||compareScores(top[i-1],entry)!==0)rank=i+1;
  return {...entry,rank};
 });
}
export function canQueue(x){
 return x.fresh===true&&x.configured===true&&x.persistent===true&&x.policyActive===true&&
  ['on','unset'].includes(x.preference)&&x.allowedStart===true&&x.blockedMidway===false&&x.localOnly===false&&
  x.eligible===true&&['defeat','clear'].includes(x.end)&&x.sent===false&&x.restored===false;
}
