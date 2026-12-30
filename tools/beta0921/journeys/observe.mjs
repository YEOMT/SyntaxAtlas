// Whitelist a student's actionable information. Resolve public positions back
// to instance IDs on the adapter side only. Never send a live game object.
import {isTurnSealed} from '../../../src/game/turnHandSeal.js';
import {operationAvailability,searchCandidates} from '../../../src/game/operations.js';
import {callableSupport} from '../../../src/game/bossSupport.js';
import {formsForCard,submissionRegistry} from '../../../src/data/language/index.js';

export function topic(stageId){
 return {
  'stage.02':['give'],'stage.03':['extend'],'stage.04':['link'],
  'stage.06':['compare'],'stage.07':['gerund','infinitive','describe'],
  'stage.08':['relative'],'stage.09':['content'],'stage.10':['participle','condition']
 }[stageId]??['basic'];
}

export function observe(s,{style,ops=[],exchanges=[],prepares=0,rejected=[]}){
 const b=s.combat,mechanic=b.enemyState.bossMechanic,turn=b.turnIndex;
 const reg=submissionRegistry(s);
 const visible=(id,index)=>{
  const instance=s.cardInstances[id],def=reg.cardById[instance.cardDefId];
  const pos=reg.lexemeById[def?.lexemeId]?.pos;
  return {index,key:instance.cardDefId.slice(5),pos,polish:instance.polishLevel,
    crystal:!!b.temporaryCardMeta?.[id]?.crystalBearing,sealed:isTurnSealed(s,id),
    forms:pos?formsForCard(instance,{registry:reg}).map(({id,surface})=>({id,surface})):[]};
 };
 // Callable cards may originate in either pile, so destroy pile order before
 // presenting this separate list. Equal descriptions are interchangeable.
 const ids=[...b.handIds,...callableSupport(b).sort((a,c)=>s.cardInstances[a].cardDefId.localeCompare(s.cardInstances[c].cardDefId)||a.localeCompare(c))];
 const cards=ids.map(visible),hand=cards.slice(0,b.handIds.length);
 const menus=new Map(),available=[];
 for(const {key,index,sealed} of hand){
  const id=ids[index];
  if(sealed||!key.startsWith('operation.')||ops.some(o=>o.turn===turn&&o.id===id))continue;
  const a=operationAvailability(s,id);
  if(!a.ok)continue;
  const direct=a.spec.selectionMode==='DIRECT';
  const picks=direct?searchCandidates(s,a.spec).map(r=>r.cardInstanceId):[];
  menus.set(index,picks);
  available.push({index,direct,pool:picks.map(visible),count:direct?a.actualDrawCount:0,
    costs:a.spec.extraCost?a.costs.map(id=>ids.indexOf(id)):[]});
 }
 const view={words:cards.filter(w=>w.forms.length&&!w.sealed),hand,ops:available,
   style,turn,remaining:b.turnsRemaining,room:b.rulesSnapshot.handLimit-hand.length,discards:b.exchangesRemaining,
   exchanged:exchanges.filter(e=>e.turn===turn).length,waited:prepares,prefix:b.sentenceSlots.length,
   rejected:rejected.slice(),gear:s.runes.orderedInstanceIds.map(i=>s.runes.instances[i].runeId.slice(5)),
   comma:!!b.commaUnlocked,focus:topic(s.progress.stageId),
   hp:b.enemyState.hp,active:mechanic?.active===false?'':mechanic?.id??'',
   phase:mechanic?.id==='TIME_GOLEM'?mechanic.phases[mechanic.activePhase].id:undefined,
   ice:mechanic?.crystalsRemaining??0};
 return {view,ids,menus};
}
