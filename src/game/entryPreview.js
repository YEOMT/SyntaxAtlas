import {registryForVersion} from '../data/language/index.js';
import {isBeta} from '../data/betaPolicy.js';
import {hasPolishCampaign} from '../data/campaignFeatures.js';
import {cardKind} from '../data/cardCatalog.js';
import {CORRIDOR_PACK} from '../data/corridorPolicy.js';
import {LIBRARY_REWARD_PACK} from '../data/libraryPolicy.js';
import {frostWords} from './frostCards.js';
import {corridorFrostDefinitions} from './corridorFrost.js';
import {libraryFrostDefinitions} from './libraryFrost.js';
import {dustCount} from './emberDust.js';
import {BLACK_DUST} from '../data/obstacles.js';
import {missingTimeWords} from './timeCanyon.js';
import {skyEntryPlan} from './skyIslands.js';
import {missingDesertWords} from './wishDesert.js';
import {waterwaysEntryOffer} from './ancientWaterways.js';
import {ENTRY_STOCK_POLICY,usesShopBeforeEntry} from './shopFlow.js';

// A double object need not have a to/for alternate (e.g. duration take).
// Use the same eligible binding for the shop preview, the grant and its receipt.
export function harborEntryBinding(registry,card){
  const lexeme=registry.lexemeById[card?.lexemeId];
  if(!card?.runtimeReady||!lexeme?.runtimeReady)return;
  return lexeme.senseIds.flatMap(id=>registry.senseById[id].frameBindings)
    .find(b=>b.runtimeReady&&b.frameId==='frame.svoo'&&
      ['to','for'].includes(b.dativePreposition)&&registry.cardById['card.'+b.dativePreposition]?.runtimeReady);
}

// Work with card definitions only. A possible purchase must never create a
// card instance, stamp a grant, or spend a random draw.
export function harborEntryPlan(run,extraCardDefId){
  const registry=registryForVersion(run);
  const owned=run.activeCardIds.map(id=>run.cardInstances[id])
    .filter(card=>cardKind(card,run)==='WORD').map(card=>registry.cardById[card.cardDefId]);
  if(extraCardDefId)owned.push(registry.cardById[extraCardDefId]);
  const ownedVerb=owned.filter(card=>harborEntryBinding(registry,card))
    .sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)[0];
  const representative=ownedVerb??registry.cardById['card.give'];
  const binding=harborEntryBinding(registry,representative);
  if(!binding)throw new TypeError('No registered Stage 2 entry frame');
  const connector=registry.cardById['card.'+binding.dativePreposition];
  return {
    representativeVerbCardDefId:representative.id,connectorCardDefId:connector.id,
    cardDefIds:[...(!ownedVerb?[representative.id]:[]),...(!owned.some(c=>c.id===connector.id)?[connector.id]:[])],
  };
}

/** Entry into the current shop's destination, before any choice. No actor,
 * instance, RNG or progress mutation. Optional picks are never automatic. */
export function previewEntry(run,extraCardDefId=null){
  const stage=run.progress.stageId;
  const result={cardDefIds:[],choices:[],unlockPacks:[],battleOnly:[]};
  if(run.entryGrants?.[stage]?.applied||run.combat||run.progress.roundIndex!==0)return result;
  const permanent=()=>run.activeCardIds.map(id=>run.cardInstances[id]).filter(c=>!c.temporary).map(c=>c.cardDefId);
  switch(stage){
    case 'stage.02':return {...result,...harborEntryPlan(run,extraCardDefId)};
    case 'stage.03':result.cardDefIds=missingTimeWords(run);break;
    case 'stage.04':
      if(hasPolishCampaign(run))return {...result,...skyEntryPlan(run,extraCardDefId)};
      break;
    case 'stage.05':{
      const missing=missingDesertWords(run);
      result.cardDefIds=missing.map(r=>r.cardDefId);
      result.conditions=missing.map(r=>r.reason);
      break;
    }
    case 'stage.06':result.battleOnly=frostWords(run).words.map(word=>'card.'+word);break;
    case 'stage.07':result.battleOnly=Array(dustCount(run)).fill(BLACK_DUST.id);break;
    case 'stage.08':{
      const offer=waterwaysEntryOffer(run);
      if(offer)result.choices=offer.choices.map(id=>id==='NONE'?id:'card.'+id.toLowerCase());
      break;
    }
    case 'stage.09':
      result.unlockPacks=[LIBRARY_REWARD_PACK];
      result.battleOnly=libraryFrostDefinitions(0,permanent());
      break;
    case 'stage.10':
      result.unlockPacks=[CORRIDOR_PACK];
      result.battleOnly=corridorFrostDefinitions(0,permanent(),run.version);
      break;
  }
  return result;
}

function comparison(run,id,without){
  if(!id||!usesShopBeforeEntry(run)||!['stage.02','stage.04'].includes(run.progress.stageId)||
     !registryForVersion(run).cardById[id]?.runtimeReady)return null;
  const withCard=previewEntry(run,id);
  // Cancel the unchanged active instances, including their levels and special
  // effects, on both sides. Only plain new cards remain in this multiset.
  const expected=[...without.cardDefIds].sort();
  const actual=[...withCard.cardDefIds,id].sort();
  if(without.choices.length&&!withCard.choices.length)return 'LOSE_CHOICE';
  if(expected.length===actual.length&&expected.every((def,i)=>def===actual[i])&&
     without.choices.length===withCard.choices.length&&without.choices.every((def,i)=>def===withCard.choices[i]))return 'DUPLICATE';
  return null;
}

// Called after role/rarity/availability selection. Never widen that pool or
// take a second draw if every suitable card is a guaranteed duplicate.
export function entryStockCandidates(run,candidates){
  if(!isBeta(run)||run.config?.shopStockPolicy!==ENTRY_STOCK_POLICY||!usesShopBeforeEntry(run)||
     !['stage.02','stage.04'].includes(run.progress.stageId))return candidates;
  const plan=previewEntry(run);
  const eligible=candidates.filter(c=>!plan.cardDefIds.includes(c.id)||c.polishLevel||c.specialEffectId||
    comparison(run,c.id,plan)!=='DUPLICATE');
  return eligible.length?eligible:candidates;
}

// A previous release may have committed an otherwise redundant offer.
// Explain it, but never rewrite the existing transaction or prevent purchase.
export function entryAdvice(run,item){
  if(item?.kind!=='CARD'||item.purchased||item.polishLevel||item.specialEffectId)return '';
  const reason=comparison(run,item.cardDefId,previewEntry(run));
  if(reason==='LOSE_CHOICE')return '구매하면 입장 때 연결어를 따로 고르지 않아요.';
  return reason==='DUPLICATE'?'현재 덱이면 입장 시 무료 보충':'';
}
