import {runeForVersion,RUNE_MAX_LEVEL} from '../data/runes.js';
import {shopRuneQuote} from '../game/shopRuneUpgrades.js';
import {hasBalance099} from '../data/betaPolicy.js';
import {runeValue,runeCondition} from './models.js';

// A cosmetic receipt never changes state. Require the actual chosen offer,
// its physical instance, and (for paid upgrades) both sides of the ledger.
export function runeReceipt(before,after,result,cmd){
 if(!result?.ok||!before?.runId||before.runId!==after?.runId||after.revision!==before.revision+1)return null;
 const reward=cmd.type==='CHOOSE_REWARD',spent=before.economy.gold-after.economy.gold;
 let instanceId,runeId,level,source;
 if(reward){
  const offer=before.reward,choice=offer?.choices.find(c=>c.choiceId===cmd.choiceId);
  if(before.status!=='REWARD'||after.status==='REWARD'||offer?.offerId!==cmd.offerId||offer.resolved||
     !choice?.runeId||choice.disabled||spent!==0)return null;
  // A post-boss shop may already have superseded the offer on the new state.
  if(after.reward&&(!after.reward.resolved||after.reward.offerId!==offer.offerId||after.reward.selectedChoiceId!==cmd.choiceId))return null;
  runeId=choice.runeId;
  instanceId=choice.runeInstanceId??before.runes.orderedInstanceIds.find(id=>before.runes.instances[id].runeId===runeId)??'reward.'+offer.offerId+'.rune';
  level=choice.offeredLevel;
  if(after.reward&&after.reward.resolution?.runeInstanceId!==instanceId)return null;
  source='reward';
 }else{
  const {shop}=before,updated=after.shop;
  if(!shop||shop.closed||shop.shopId!==cmd.shopId||updated?.shopId!==cmd.shopId||
     before.status!=='SHOP'||after.status!=='SHOP'||!(spent>0)||before.revision!==cmd.expectedRevision||
     !cmd.commandId||!after.appliedCommandIds.includes(cmd.commandId))return null;
  if(cmd.type==='SHOP_BUY'){
   const previous=shop.inventory.find(i=>i.itemId===cmd.itemId);
   const item=updated.inventory.find(i=>i.itemId===cmd.itemId);
   if(previous?.kind!=='RUNE'||previous.purchased||!item?.purchased||!item.resolution||
      item.runeId!==previous.runeId||previous.price!==spent||item.price!==spent)return null;
   runeId=item.runeId;
   instanceId=item.resolution.runeInstanceId;
   level=previous.offeredLevel;
   source='item';
  }else if(cmd.type==='SHOP_SERVICE'&&cmd.serviceKind==='RUNE_UPGRADE'){
   instanceId=cmd.targetRuneInstanceId;
   runeId=before.runes.instances[instanceId]?.runeId;
   level=cmd.expectedLevel+1;
   source='service';
  }else return null;
  if(hasBalance099(before)&&level>1){
   const quote=shopRuneQuote(before,instanceId);
   const receipt=quote.item?updated.inventory.find(i=>i.itemId===quote.item.itemId)?.resolution:updated.services.RUNE_UPGRADE?.resolution;
   if(quote.blocked||!quote.price||quote.price!==spent||quote.item?.itemId!==cmd.itemId||
      cmd.targetRuneInstanceId!==instanceId||cmd.expectedLevel!==level-1||
      (cmd.price!==undefined&&cmd.price!==spent)||
      ![receipt,result.runeUpgrade].every(r=>r?.kind==='RUNE_LEVEL_UP'&&r.commandId===cmd.commandId&&r.shopId===cmd.shopId&&
       r.revision===before.revision&&r.price===spent&&r.source===source.toUpperCase()&&
       r.runeId===runeId&&r.runeInstanceId===instanceId&&r.level===level&&r.beforeLevel===level-1))return null;
  }
 }
 const old=before.runes.instances[instanceId],now=after.runes.instances[instanceId];
 if(!now||now.instanceId!==instanceId||now.runeId!==runeId||now.level!==level||
    !Number.isInteger(level)||level<1||level>RUNE_MAX_LEVEL||!after.runes.orderedInstanceIds.includes(instanceId))return null;
 if(level>1){
  if(!old||old.instanceId!==instanceId||old.runeId!==runeId||old.level+1!==level||
     before.runes.orderedInstanceIds.indexOf(instanceId)!==after.runes.orderedInstanceIds.indexOf(instanceId))return null;
 }else if(old||before.runes.orderedInstanceIds.some(id=>before.runes.instances[id].runeId===runeId))return null;
 const definition=runeForVersion(runeId,after);
 if(!definition)return null;
 const label=n=>runeValue(definition,n,after).replace(/×(\d+(?:\.\d+)?)/g,(_,m)=>'×'+Number(m).toFixed(2));
 let from=level>1?label(level-1):'',to=label(level);
 if(runeId==='rune.taaffeite'&&level===3){
  // The victory grant already exists at level two. Only turns change.
  from=from.split(' · ')[0];
  to=to.split(' · ')[0];
 }
 return Object.freeze({source,instanceId,runeId,level,spent,definition,from,to,condition:runeCondition(definition)});
}
