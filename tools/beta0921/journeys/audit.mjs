// Offline diagnostics only. Never imported by student-21.1. A branch or
// counterfactual cannot supply information to any live policy decision.
import assert from 'node:assert/strict';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {start,send} from '../../../tests/helpers/starter096.js';
import {RunController} from '../../../src/game/runController.js';
import {newProfile} from '../../../src/services/localStore.js';
import {runesForVersion} from '../../../src/data/runes.js';
import {submissionRegistry} from '../../../src/data/language/index.js';
import {observe} from './observe.mjs';
import {options} from './policy.mjs';
import {travel} from './trip.mjs';
import {travel as oldTravel} from '../../beta0920/trip.mjs';
import {propose} from '../../beta0920/student.mjs';

const [mode,input,out,oldRoot]=process.argv.slice(2);
const old=oldRoot?await import(pathToFileURL(resolve(oldRoot,'tests/helpers/starter096.js'))):null;
const hash=s=>createHash('sha256').update(s).digest('hex');
function initialise(tape){
 const p=tape.plan;
 if(!p.first)return start(p.deck,p);
 const c=new RunController({profile:newProfile('Traveler QA')});
 send(c,'NEW_RUN',tape.commands[0]);
 return c;
}
function adapt(c,commands){
 const here=c.getState().runId;
 return JSON.parse(JSON.stringify(commands).replace(/run\.[a-f0-9-]{36}/gi,here));
}
function fork(s,c){
 return new RunController({initialState:s,profile:c.getProfile()});
}
function prior(c,source){
 let k=0;
 const end=source.battles.at(-1).actionsStart;
 const seq=adapt(c,source.commands.slice(1,end));
 const previous=source.battles.flatMap(b=>b.attacks);
 for(const cmd of seq){
  const response=send(c,cmd.type,cmd);
  if(cmd.type==='SUBMIT'){
   const ref=previous[k++],r=response.resolution;
   assert.deepEqual([r.finalPower,r.actualHpLoss,r.killed,r.analysis.credit.grade],[ref.power,ref.loss,ref.killed,ref.grade]);
  }
 }
 const s=c.getState();
 const b=source.battles.at(-1);
 assert.equal(k,previous.length-b.attacks.length);
 assert.equal(s.progress.battleNumber,b.n);
 assert.deepEqual(s.combat.handIds.map(id=>s.cardInstances[id].cardDefId.slice(5)),b.opening);
 assert.equal(s.combat.enemyState.hp,b.hp);
 assert.equal(s.economy.gold,b.gold);
 return {k,s};
}
function fingerprint(s){
 // Exclude run identifiers, timestamps and engine version. Include current
 // positions, physical cards/form slots, combat counters, deck and RNG.
 const b=s.combat;
 const facts=[s.status,s.progress,s.cardInstances,s.activeCardIds,b.handIds,b.drawIds,b.discardIds,
  b.sentenceSlots,b.rulesSnapshot,b.turnIndex,b.turnsRemaining,b.exchangesRemaining,
  b.enemyState,b.temporaryCardMeta,s.economy,s.runes,s.rng];
 return hash(JSON.stringify(facts).replaceAll(s.runId,'RUN'));
}
function branch(tape){
 const {plan}=tape,n=tape.reached,source=tape.battles.at(-1);
 const a=prior(old.start(plan.deck,plan),tape);
 const before=fingerprint(a.s);
 const c=initialise(tape);
 let check;
 try{check=prior(c,tape);}
 catch(e){return {id:plan.id,n,before,changed:e.message};}
 const {s,k}=check,after=fingerprint(s);
 if(before!==after)return {id:plan.id,n,before,after,changed:'entry fingerprint mismatch'};
 function play(pilot){
  const controller=fork(s,c);
  assert.equal(fingerprint(controller.getState()),after);
  const r=pilot(plan,0,{controller,until:n});
  assert.notEqual(r.status,'STOP',r.error);
  assert.equal(r.battles.length,1);
  const b=r.battles[0];
  return {won:!!b.attacks.at(-1)?.killed,battle:b,commands:r.commands};
 }
 return {id:plan.id,n,before,after,k,actionsStart:source.actionsStart,originalDamage:source.attacks.reduce((a,t)=>a+t.loss,0),
  control:play(oldTravel),newPolicy:play(travel)};
}

// Conservative lower bound. Recheck a PREPARE using another finite set of
// candidates and issue ADD_CARD / SET_FORM / SUBMIT on an isolated fork.
// No positive result means "not demonstrated", never "no attack exists".
function alternative(s,c){
 const {ids,view}=observe(s,{style:'S1'}),m=s.combat;
 const registry=submissionRegistry(s);
 const words=view.words.map(w=>{
  const id=ids[w.index],def=registry.cardById[s.cardInstances[id].cardDefId];
  return {...w,id,frames:registry.lexemeById[def.lexemeId]?.frameIds??[]};
 });
 const plans=[],seen=new Set();
 function add(p){
  if(!p?.cards)return false;
  const key=p.cards.map(w=>w.formId).join('/')+'#'+(p.comma??0);
  if(!seen.has(key)){seen.add(key);plans.push(p);}
  return plans.length>=8;
 }
 if(view.prefix)add({cards:[]});
 for(const p of options(view).slice(0,2))add(p);
 for(const style of ['S1','S3','S5']){
  if(plans.length>=8)break;
  propose({words,n:s.progress.battleNumber,phase:view.phase,style,step:0,gear:view.gear,
     prefix:view.prefix,canComma:view.comma,alternate:true},add);
 }
 let tried=0;
 for(const {cards,comma} of plans){
  const sim=fork(s,c),seq=[];
  const issue=cmd=>{seq.push(cmd);return send(sim,cmd.type,cmd);};
  for(const w of cards){
   const id=ids[w.index];
   issue({type:m.handIds.includes(id)?'ADD_CARD':'CALL_SUPPORT',cardId:id});
   issue({type:'SET_FORM',cardId:id,formId:w.formId});
  }
  if(comma)issue({type:'SET_COMMA',afterCardInstanceId:ids[cards[comma-1].index]});
  const response=sim.dispatch({type:'SUBMIT'});
  tried++;
  if(!response.ok){assert.equal(response.analysis?.status,'UNSUPPORTED',response.message);continue;}
  const r=response.resolution;
  if(r.finalPower>0)return {tried,seq:[...seq,{type:'SUBMIT'}],power:r.finalPower,killed:r.killed,
    text:r.sentenceSnapshot.orderedTokens.map(w=>w.surface).join(' '),grade:r.analysis.credit.grade};
 }
 return {tried};
}

function replay(tape){
 const c=initialise(tape);
 const seq=adapt(c,tape.commands);
 const registry=runesForVersion(c.getState());
 const utility=new Set(registry.filter(r=>r.group==='UTILITY').map(r=>r.id));
 const report={id:tape.plan.id,runes:registry.map(r=>r.id.slice(5)),attempts:[],opportunities:[],resources:[],changed:[]};
 const expects=tape.battles.flatMap(b=>b.attacks);
 const attacks=c.attackResolver;
 let call,attack=0,prep=0,battle,goldBeforeSettlement;
 c.attackResolver=arg=>{call=arg;return attacks(arg);};
 const rows=new Map(tape.battles.map(b=>[b.actionsStart,b]));
 for(let i=1;i<seq.length;i++){
  const cmd=seq[i],kind=cmd.type;
  if(rows.has(i)){
   const b=rows.get(i),s=c.getState();
   assert.equal(s.progress.battleNumber,b.n);
   assert.equal(s.combat.enemyState.hp,b.hp);
   assert.equal(s.economy.gold,b.gold);
   assert.deepEqual(s.combat.handIds.map(id=>s.cardInstances[id].cardDefId.slice(5)),b.opening);
   battle={n:b.n,peak:b.opening.length,expandedSlots:0,drawn:[],operations:b.ops.length,
    exchanges:b.exchanges.length,turns:b.attacks.length+b.prepares};
   report.resources.push(battle);
  }
  const purchase=['CHOOSE_REWARD','SHOP_BUY','SHOP_SERVICE'].includes(kind);
  const before=purchase||kind==='PREPARE'||cmd.ok===false?c.getState():null;
  if(kind==='PREPARE'){
   const action=tape.actions[prep++];
   assert.equal(action.n,battle.n);
   assert.equal(action.turn,before.combat.turnIndex);
   report.attempts.push({i,n:battle.n,reason:action.reason,remaining:before.combat.turnsRemaining,
     ...alternative(before,c)});
  }
  if(cmd.ok===false){
   const rejected=c.dispatch(cmd);
   assert.equal(rejected.ok,false);
   assert.equal(rejected.analysis?.status,'UNSUPPORTED');
   assert.deepEqual(c.getState(),before);
   continue;
  }
  const x=send(c,kind,cmd);
  if(purchase){
   const after=c.getState(),old=before.runes.instances;
   for(const rune of Object.values(after.runes.instances)){
    const previous=old[rune.instanceId];
    if(previous?.level===rune.level)continue;
    report.changed.push({i,n:battle.n,rune:rune.runeId.slice(5),
      action:previous?'upgrade':cmd.replaceRuneInstanceId?'replace':'equip',level:rune.level,
      previous:old[cmd.replaceRuneInstanceId]?.runeId?.slice(5),price:before.economy.gold-after.economy.gold});
   }
  }
  if(['PREPARE','FINISH_PRESENTATION','FINISH_OPERATION','EXCHANGE'].includes(kind)){
   const state=c.getState();
   if(state.status==='BATTLE'){
    const len=state.combat.handIds.length;
    battle.peak=Math.max(battle.peak,len);
    battle.expandedSlots+=Math.max(0,len-10);
    if(['PREPARE','FINISH_PRESENTATION'].includes(kind))battle.drawn.push(x.bonusDrawIds?.length??0);
   }
   if(kind==='FINISH_PRESENTATION'&&expects[attack-1]?.killed)battle.goldGain=state.economy.gold-goldBeforeSettlement;
  }
  if(kind!=='SUBMIT')continue;
  const r=x.resolution,ref=expects[attack++];
  goldBeforeSettlement=c.getState().economy.gold;
  assert.deepEqual([r.finalPower,r.actualHpLoss,r.killed,r.analysis.credit.grade],[ref.power,ref.loss,ref.killed,ref.grade]);
  const supplied=call.equippedRunes;
  const ids=r.scoreTimeline.filter(x=>x.phase==='RUNES').map(x=>x.sourceId);
  assert.deepEqual(ids.map(x=>x.slice(5)),ref.events);
  // Same committed input and order. Eligibility is measured independently
  // on the submitted sentence with a single rune; not all possible hands.
  for(const [slot,current] of supplied.entries()){
   const id=current.runeId;
   if(utility.has(id))continue;
   const only=attacks({...call,equippedRunes:[current]});
   const eligible=only.scoreTimeline.some(x=>x.sourceId===id);
   const without=attacks({...call,equippedRunes:supplied.filter(x=>x!==current)});
   report.opportunities.push({n:battle.n,i,slot,level:current.level,rune:id.slice(5),eligible,
     events:ids.filter(x=>x===id).length,delta:r.finalPower-without.finalPower});
  }
 }
 assert.equal(c.getState().status,tape.status);
 assert.equal(attack,tape.attacks);
 assert.equal(prep,tape.actions.length);
 return report;
}
if(!isMainThread){
 parentPort.on('message',({id})=>{
  try{
   const str=readFileSync(join(input,id+'.json'),'utf8'),r=JSON.parse(str);
   const result=mode==='branch'?branch(r):replay(r);
   writeFileSync(join(out,id+'.json'),JSON.stringify({rawHash:hash(str),...result}));
   parentPort.postMessage(id);
  }catch(e){
   throw Error(id+' '+e.stack);
  }
 });
}else{
 assert.ok(['branch','replay'].includes(mode));
 if(mode==='branch')assert.ok(old);
 mkdirSync(out,{recursive:true});
 const selected=process.env.ONLY?.split(',').filter(Boolean);
 const files=readdirSync(input).filter(f=>f.endsWith('.json'))
  .map(f=>f.slice(0,-5)).filter(id=>!selected?.length||selected.includes(id))
  .filter(id=>mode!=='branch'||(/^\d{3}$/.test(id)&&[7,12,27].includes(JSON.parse(readFileSync(join(input,id+'.json'),'utf8')).reached)));
 assert.ok(files.length);
 const tasks=files.filter(id=>{
  const path=join(out,id+'.json');
  if(!existsSync(path))return true;
  assert.equal(JSON.parse(readFileSync(path,'utf8')).rawHash,hash(readFileSync(join(input,id+'.json'),'utf8')));
  return false;
 });
 const t=Date.now(),n=tasks.length,workers=Math.min(Number(process.env.JOBS??3),n);
 console.log('new',n,'cached',files.length-n);
 let done=0;
 for(let i=0;i<workers;i++){
  const worker=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2)});
  worker.on('message',id=>{
   done++;
   console.log(done,id,Math.floor((Date.now()-t)/1000));
   next();
  });
  function next(){
   if(tasks.length)worker.postMessage({id:tasks.shift()});
   else worker.terminate();
  }
  next();
 }
}
