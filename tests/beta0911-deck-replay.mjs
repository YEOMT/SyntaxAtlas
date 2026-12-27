// Replay controller commands against the same revision to attribute each
// action to its real battle number. Opening probes only read the first hand.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [checkout,out,filter='all']=process.argv.slice(2);
const load=file=>import(pathToFileURL(resolve(checkout,file)));
const {start,send,resume,use}=await load('tests/helpers/starter096.js');
const {findPlayableSentences}=await load('src/game/deck.js');
const {submissionRegistry}=await load('src/data/language/index.js');
const {isTurnSealed}=await load('src/game/turnHandSeal.js');
const {operationAvailability}=await load('src/game/operations.js');
const {RunController}=await load('src/game/runController.js');
const {STARTER_DECKS,starterRunes}=await load('src/data/starterDecks.js');
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const checkpoints=new Set([1,2,3,4,5,6,7,12,17,27,37,42,47,48,49,50]);
const seeds=['school-7','class-911','atlas-911'];

function opening(s){
 const registry=submissionRegistry(s), {handIds}=s.combat;
 const playable=handIds.filter(i=>!isTurnSealed(s,i)&&registry.cardById[s.cardInstances[i].cardDefId]?.lexemeId);
 const options=findPlayableSentences(playable,s.cardInstances,{registry,includeSvoo:true,perFrame:1,maxChecks:120});
 return options[0]?.text??'';
}

function checkStarter(def,c){
 const s=c.getState(), b=s.combat;
 assert.equal(s.config.vocabularyMode,'BEGINNER');
 assert.equal(s.activeCardIds.length,def.size);
 assert.equal(b.handIds.length,def.openingHand);
 assert.equal(b.exchangesRemaining,def.discards);
 assert.deepEqual(s.runes,starterRunes(def.id));
 for(const [id,level] of def.operations){
  const copies=s.activeCardIds.map(i=>s.cardInstances[i]).filter(card=>card.cardDefId===id);
  assert.equal(copies.length,def.operations.filter(([x])=>x===id).length);
  assert.ok(copies.every(card=>card.polishLevel===level));
 }
 if(def.id==='editor') {
  const source=b.openingTrace.operations.find(o=>s.cardInstances[o.id].cardDefId==='card.operation.exchange');
  assert.ok(source);
  assert.ok(source.guaranteed?b.handIds.includes(source.id):b.drawIds.includes(source.id));
 }
 if(def.id==='storyteller'){
  const reg=submissionRegistry(s);
  const cards=s.activeCardIds.map(id=>reg.cardById[s.cardInstances[id].cardDefId]);
  for(const [pos,count] of [['ADJECTIVE',4],['ADVERB',3]])assert.equal(cards.filter(card=>reg.lexemeById[card.lexemeId].pos===pos).length,count);
  for(const id of def.connectors)assert.equal(cards.filter(card=>card.id===id).length,1);
 }
 resume(c);
}

// Supplementary branch only. Preserve the common journey, including its failures.
// Play the editor's two physical cards or a collector supply from that opening.
// One attempt per checkpoint, no regenerated packs or combat assignments.
function supplement(def,file){
 const {state,profile}=read(file), c=new RunController({profile});
 send(c,'RESUME_RUN',{state});
 assert.deepEqual(c.getState(),state);
 const editor=def.id==='editor';
 const sample={exchange:0,retrieve:0,supply:0,discard:0,prepare:0,status:'NO_SOURCE'};
 const ids=type=>state.activeCardIds.filter(id=>state.cardInstances[id].cardDefId==='card.operation.'+type);
 const exchange=ids('exchange')[0],retrieve=ids('retrieve')[0],supply=ids('supply');
 const operation=(id,args)=>{
  const before=c.getState().combat.exchangesRemaining;
  const r=use(c,id,args);
  const b=c.getState().combat;
  assert.equal(b.exchangesRemaining,before);
  assert.ok(r.drawnCardIds.every(x=>b.handIds.includes(x)));
  assert.ok(!b.handIds.includes(id));
  sample[r.operationType.toLowerCase()]++;
  resume(c);
 };
 let cost;
 for(let i=0;i<12;i++){
  const s=c.getState(),b=s.combat,hand=b.handIds;
  if(editor&&!sample.exchange&&hand.includes(exchange)){
   const {candidates,costs}=send(c,'OPEN_OPERATION',{sourceCardId:exchange});
   cost=costs.find(id=>id!==retrieve&&submissionRegistry(s).cardById[s.cardInstances[id].cardDefId]?.lexemeId);
   if(cost&&candidates.length){
    operation(exchange,{costCardId:cost,targetCardIds:[candidates[0].cardInstanceId]});
    assert.ok(c.getState().combat.discardIds.includes(cost));
    sample.status='NO_RETRIEVE';
    continue;
   }
  }
  if(editor&&sample.exchange&&hand.includes(retrieve)&&operationAvailability(s,retrieve).ok){
   const {candidates}=send(c,'OPEN_OPERATION',{sourceCardId:retrieve});
   if(!candidates.some(card=>card.cardInstanceId===cost)){sample.status='COST_LEFT_DISCARD';break;}
   operation(retrieve,{targetCardIds:[cost]});
   sample.status='OK';break;
  }
  if(!editor){
   const id=supply.find(x=>hand.includes(x)&&operationAvailability(s,x).ok);
   if(id){operation(id,{});sample.status='OK';break;}
  }
  const discard=hand.filter(x=>x!==exchange&&x!==retrieve&&!supply.includes(x)).slice(0,4);
  if(b.exchangesRemaining&&discard.length){
   send(c,'EXCHANGE',{cardIds:discard});
   sample.discard++;
  }else if(b.turnsRemaining>1&&hand.length<b.rulesSnapshot.handLimit){
   send(c,'PREPARE',{confirmed:true});
   sample.prepare++;
  }else break;
 }
 return sample;
}
function audit(def,difficulty,seed){
 const name=def.id+difficulty,dir=resolve(out,'common',name,seed);
 const {commands,results,log}=read(dir+'/'+name+'.json');
 const meta=read(dir+'/metadata.json');
 const controller=start(def.id,{seed,difficulty});
 const prefix=commands.find(cmd=>cmd.type==='FINISH_PRESENTATION')?.attackId.split(':')[0];
 const stream=prefix?JSON.parse(JSON.stringify(commands).replaceAll(prefix,controller.getState().runId)):commands;
 const rows=[],firstHand=new Map();
 let battle=0,row,attacks=0;
 for(const {type,...payload} of stream){
  const state=controller.getState(),b=state.combat,n=state.progress.battleNumber;
  if(state.status==='BATTLE'&&battle!==n){
   assert.equal(n,battle+1);
   battle=n;
   if(n===1)checkStarter(def,controller);
   const defs=b.handIds.map(id=>state.cardInstances[id].cardDefId);
   const connectors=defs.filter(id=>['card.and','card.because'].includes(id)).length;
   const starter=b.openingTrace?.operations?.find(o=>state.cardInstances[o.id].cardDefId==='card.operation.exchange');
   firstHand.set(n,new Set(b.handIds.filter(id=>['card.and','card.because'].includes(state.cardInstances[id].cardDefId))));
   row={n,linkFromOpening:0,opening:checkpoints.has(n)?opening(state):null,connectors,usedLinks:0,
    discard:0,prepare:0,operations:[],order:[],remaining:b.turnsRemaining,power:0,loss:0,hp:b.enemyState.hp,
    regions:0,breaks:0,killed:false,charged:0,amber:0,amberOmitted:0,amberMismatch:0,
    initialExchange:starter?.guaranteed??false,followUp:null};
   if(n<=7&&['editor','collector'].includes(def.id))row.followUp=supplement(def,dir+'/'+name+'-'+n+'.json');
   rows.push(row);
  }
  const result=send(controller,type,payload);
  if(type==='USE_OPERATION')row.operations.push(result.operationEffect.operationType);
  if(type==='EXCHANGE')row.discard++;
  if(type==='PREPARE')row.prepare++;
  if(type==='SUBMIT'){
   const r=result.resolution, old=results[attacks++],snap=r.sentenceSnapshot;
   const runes=r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId.slice(5));
   const text=snap.orderedTokens.map((t,i)=>t.surface+(snap.punctuation?.[0]?.gapIndex===i+1?',':'')).join(' ');
   assert.equal(r.analysis.credit.grade,'FULL',text);
   assert.equal(n,old.n);
   assert.equal(text,old.text);
   assert.equal(r.finalPower,old.power);
   assert.equal(r.enemyHpBefore,old.hp);
   assert.equal(r.actualHpLoss,old.loss);
   assert.equal(r.killed,old.killed);
   assert.deepEqual(runes,old.runes);
   row.power+=r.finalPower;
   row.loss+=r.actualHpLoss;
   row.charged+=runes.length;
   row.regions+=r.scoreTimeline.filter(e=>e.phase==='REGION').length;
   row.breaks+=Number(!!r.resistanceResult?.breakthrough);
   row.usedLinks+=snap.orderedTokens.filter(t=>['card.and','card.because'].includes(t.cardDefId)).length;
   if(def.id==='herald'&&n<=7&&old.gear.some(g=>g.startsWith('short'))){
    const eligible=r.wordEvidence.ids.length<=4;
    if(eligible)row.amber++; else row.amberOmitted++;
    if(eligible!==runes.includes('short'))row.amberMismatch++;
   }
   row.order.push(text);
   const openingIds=firstHand.get(n);
   row.linkFromOpening+=snap.orderedTokens.filter(t=>openingIds.delete(t.cardInstanceId)).length;
   row.killed=r.killed;
  }
  if(['PREPARE','FINISH_PRESENTATION'].includes(type)){
   const settled=controller.getState().combat;
   // A real attack already spent its turn in SUBMIT before its animation.
   row.remaining=settled?.turnsRemaining??b.turnsRemaining;
   assert.equal(row.remaining,b.turnsRemaining-Number(type==='PREPARE'));
   const enemy=settled?.enemyState;
   row.hp=row.killed?0:enemy?.hp??row.hp;
   const mechanic=enemy?.bossMechanic;
   row.mechanic=mechanic?.id??'';
   row.crystals=mechanic?.crystalsRemaining;
   row.layers=mechanic?.layersRemaining;
   row.phases=mechanic?.activePhase;
   row.active=mechanic?.active;
   row.unlocked=mechanic?.unlocked;
   row.threads=mechanic?.threads?Object.values(mechanic.threads).filter(Boolean).length:undefined;
  }
 }
 const end=controller.getState();
 assert.equal(end.status,meta.status);
 assert.equal(end.progress.battleNumber,meta.battle);
 assert.ok(['CONTENT_COMPLETE','DEFEAT'].includes(end.status));
 assert.equal(attacks,results.length);
 assert.equal(rows.length,meta.battle);
 assert.equal(row.killed,end.status==='CONTENT_COMPLETE');
 if(!row.killed)assert.equal(row.remaining,0);
 assert.equal(log.at(-1),'end '+meta.battle+' '+meta.status);
 writeFileSync(dir+'/audit.json',JSON.stringify(rows));
 console.log(name,seed,meta.status,meta.battle,attacks,rows.reduce((sum,r)=>sum+r.amberMismatch,0));
}
for(const def of STARTER_DECKS)if(filter==='all'||filter.split(',').includes(def.id))
 for(const difficulty of [1,2])for(const seed of seeds)audit(def,difficulty,seed);
