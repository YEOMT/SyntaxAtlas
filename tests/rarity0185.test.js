import test from 'node:test';
import assert from 'node:assert/strict';
import {WORD_RARITY_POLICY as POLICY,WORD_POLISH_POLICY as PREVIOUS,wordBaseScore,wordCardScore,validateWordPolishPolicy} from '../src/data/wordPolishPolicy.js';
import {RunController} from './helpers/legacy-0186-controller.js';
import {newProfile,validateRunState} from '../src/services/localStore.js';
import {registryForVersion,createSentenceSnapshot} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';
import {resolveAttack} from '../src/engine/stage.js';
import {getEncounter,stageForRun} from '../src/data/stages.js';
import {cardModel,cardDisplayScore,polishPreview,wordPolishSummary} from '../src/ui/models.js';
import {createShop,useShopService,grantStage2Entry} from '../src/game/shop.js';
import {resolveReward} from '../src/game/rewards.js';
import {assignedCorridor,assignPiles,checked} from './helpers/corridor-state.js';
import {validateClauseThreadsRun} from '../src/game/clauseThreadsState.js';
import {prepareFinaleBattle} from '../src/game/finaleState.js';
import {rulesetForRun} from '../src/services/clearLeaderboard.js';
const registry=registryForVersion('0.14.0'),profile={...newProfile('Rarity QA'),guidedTutorialCompletedVersion:'0.2.1'};
function start(seed='rarity.0185'){const c=new RunController({profile});checked(c,{type:'NEW_RUN',config:{seed}});return c;}
function physical(text,level=0){
 const fixture=snapshotFromText(text,{registry});
 const cards=fixture.orderedTokens.map((t,i)=>({instanceId:'physical.'+i,cardDefId:t.cardDefId,polishLevel:level,baseScore:registry.cardById[t.cardDefId].baseScore,rarity:registry.cardById[t.cardDefId].rarity,specialEffectId:null}));
 const slots=cards.map((c,i)=>({cardInstanceId:c.instanceId,selection:fixture.orderedTokens[i].selectionId}));
 const snapshot=createSentenceSnapshot(slots,cards,{languageVersion:'0.14.0',punctuation:fixture.punctuation});return{cards,slots,snapshot,analysis:analyzeSentence(snapshot,registry)};
}
function attack(p,policy,{stageId='stage.01',round=0,runes=[]}={}){const enemy=getEncounter(stageId,round,'0.14.0');if(stageId==='stage.final'){const run=start().getState();run.progress={stageId,roundIndex:round,battleNumber:48+round};prepareFinaleBattle(run,enemy);}return resolveAttack({analysis:p.analysis,cards:p.cards,sentenceSnapshot:p.snapshot,policyVersion:'0.14.0',wordPolishPolicy:policy,stage:stageForRun({version:'0.14.0',progress:{stageId,roundIndex:round}}),enemy,equippedRunes:runes,attackId:'rarity.attack'});}
test('0.18.5 all 12 real-card UI/CARD_BASE combinations match the approved table; definitions and forms stay unchanged',()=>{
 const before=JSON.stringify(registry.cardById),tables={COMMON:[10,20,35,55],UNCOMMON:[15,25,40,60],RARE:[20,30,45,65]},seen=new Set();
 for(let level=0;level<4;level++){
  const p=physical('I have a book.',level),result=attack(p,POLICY);assert.equal(result.status,'VALID');
  for(const card of p.cards){const m=cardModel(card,null,'0.14.0',POLICY),e=result.scoreTimeline.find(e=>e.phase==='CARD_BASE'&&e.sourceId===card.instanceId);seen.add(card.rarity+level);assert.equal(m.baseScore,wordBaseScore(registry.cardById[card.cardDefId],POLICY));assert.equal(e.operand,tables[card.rarity][level]);assert.equal(cardDisplayScore(m),e.operand);assert.equal(e.baseScore,tables[card.rarity][0]);assert.equal(e.polishBonus,[0,10,25,45][level]);
   for(const form of m.forms)assert.equal(cardDisplayScore(cardModel(card,form.id,'0.14.0',POLICY)),e.operand);
  }
 }
 assert.equal(seen.size,12);assert.equal(JSON.stringify(registry.cardById),before);
 assert.throws(()=>wordCardScore({rarity:'UNKNOWN'},0,POLICY));assert.throws(()=>wordCardScore(10,0,POLICY));assert.throws(()=>wordCardScore({cardKind:'OPERATION',rarity:'RARE'},0,POLICY));
 assert.equal(wordCardScore({baseScore:12,rarity:'RARE'},3,PREVIOUS),57);assert.equal(wordCardScore({baseScore:12,rarity:'RARE'},3),27);
 const frost=cardModel({instanceId:'ice',cardDefId:'card.twice',polishLevel:0,temporary:{source:'MIRROR_SNOWFIELD'}},null,'0.14.0',POLICY);assert.equal(cardDisplayScore(frost),20);assert.ok(frost.temporary);
});
test('0.18.5 NEW_RUN only: three policies retain cards/RNG/records exactly across load and reject cross-policy receipts',()=>{
 const fresh=start().getState();assert.equal(fresh.wordPolishPolicy,POLICY);assert.equal(fresh.contentManifest.wordPolishPolicy,POLICY);assert.equal(fresh.activeCardIds.length,28);assert.equal(fresh.version,'0.14.0');
 for(const policy of [undefined,PREVIOUS,POLICY]){
  const c=start(),s=c.getState();if(policy){s.wordPolishPolicy=policy;s.contentManifest.wordPolishPolicy=policy;}else{delete s.wordPolishPolicy;delete s.contentManifest.wordPolishPolicy;}
  c._state=s;checked(c,{type:'START_BATTLE'});const p=physical('I have a book.',1),state=c.getState();for(const card of p.cards){state.cardInstances[card.instanceId]=card;state.activeCardIds.push(card.instanceId);}c._state=state;assignPiles(c,{sentence:p.slots});
  const before=c.getState(),r=checked(c,{type:'SUBMIT'}).resolution,after=c.getState();assert.deepEqual(after.rng,before.rng);assert.equal(after.combat.turnsRemaining,before.combat.turnsRemaining-1);assert.equal(r.wordPolishPolicy,policy);assert.equal(validateRunState(after,registry),true);assert.deepEqual(new RunController({profile,initialState:after}).getState(),after);assert.equal(c.dispatch({type:'SUBMIT'}).ok,false);assert.deepEqual(c.getState(),after);
  if(policy){assert.equal(after.finale.bestAttackSnapshot.scorePolicyVersion,policy);const bad=structuredClone(after);bad.stats.history[0].versions.balance=policy===POLICY?PREVIOUS:POLICY;assert.throws(()=>validateWordPolishPolicy(bad));const badBest=structuredClone(after);badBest.finale.bestAttackSnapshot.scorePolicyVersion=policy===POLICY?PREVIOUS:POLICY;assert.throws(()=>validateWordPolishPolicy(badBest));}
 }
});
test('0.18.5 exclusion removes the whole new-policy contribution and iron only sees contributing polished cards',()=>{
 const p=physical('I very like dogs.',3),r=attack(p,POLICY,{runes:[{instanceId:'iron',runeId:'rune.polished',level:1}]});
 assert.equal(r.status,'VALID_WITH_ISSUES');const excluded=r.scoreTimeline.find(e=>e.sourceId==='UNLICENSED_CARD');assert.ok(excluded);const card=p.cards.find(c=>c.instanceId===excluded.highlightCardIds[0]);assert.equal(excluded.operand,-wordCardScore(card,3,POLICY));assert.ok(!r.scoreTimeline.some(e=>e.sourceId==='rune.polished'&&e.highlightCardIds?.includes(card.instanceId)));
});
test('0.18.5 shop and reward polish share 45→65, costs/RNG/idempotency and operation +1 are preserved',()=>{
 const run=start().getState();run.progress={stageId:'stage.02',roundIndex:0,battleNumber:4};run.status='SHOP';run.economy.gold=100;grantStage2Entry(run);createShop(run);const id=run.activeCardIds.find(id=>run.cardInstances[id].cardDefId==='card.have'),card=run.cardInstances[id];card.polishLevel=1;
 const rng=structuredClone(run.rng),gold=run.economy.gold,r=useShopService(run,run.shop.shopId,'POLISH',{targetCardInstanceId:id});assert.equal(r.ok,true);assert.deepEqual([r.rewardEffect.beforeScore,r.rewardEffect.afterScore],[30,45]);assert.equal(run.economy.gold,gold-8);assert.deepEqual(run.rng,rng);assert.equal(polishPreview(cardModel(card,null,run.version,POLICY)),'카드 점수 45 → 65');
 const once=structuredClone(run);assert.equal(useShopService(run,run.shop.shopId,'POLISH',{targetCardInstanceId:id}).ok,false);assert.deepEqual(run,once);
 run.status='REWARD';run.reward={offerId:'r',battleNumber:4,type:'CARD_ENHANCE',resolved:false,choices:[{choiceId:'c',cardInstanceId:id}],skipGold:2};const reward=resolveReward(run,'r','c');assert.equal(reward.ok,true);assert.deepEqual([reward.rewardEffect.beforeScore,reward.rewardEffect.afterScore],[45,65]);const done=structuredClone(run);assert.equal(resolveReward(run,'r','c').ok,false);assert.deepEqual(run,done);assert.deepEqual(run.rng,rng);
 assert.match(wordPolishSummary(POLICY),/희귀도/);assert.match(wordPolishSummary(PREVIOUS),/10 → 20 → 35 → 55/);
 const op={instanceId:'op',cardDefId:'card.operation.supply',polishLevel:0};run.cardInstances.op=op;run.activeCardIds.push('op');run.status='SHOP';run.shop.services.POLISH.used=false;const effect=useShopService(run,run.shop.shopId,'POLISH',{targetCardInstanceId:'op'}).rewardEffect;assert.equal(effect.afterOperation.requestedCount,2);assert.equal(effect.afterOperation.afterUseDestination,'DISCARD');assert.ok(!('afterScore' in effect));assert.equal(op.polishLevel,1);
});
test('0.18.5 Fate receipts validate definition rarity and policy without rewriting old receipts',()=>{
 const {c,slots}=assignedCorridor({version:'0.14.0',sentences:['Seeing you, I smiled.'],polish:3});const s=c.getState();s.wordPolishPolicy=POLICY;s.contentManifest.wordPolishPolicy=POLICY;c._state=s;assignPiles(c,{sentence:slots[0]});checked(c,{type:'SET_COMMA',afterCardInstanceId:slots[0][1].cardInstanceId});checked(c,{type:'SUBMIT'});const after=c.getState();assert.equal(validateClauseThreadsRun(after),true);assert.equal(validateRunState(after,registry),true);const bad=structuredClone(after);bad.combat.clauseThreadReceipts[0].cardScoringSnapshot[0].rarity='RARE';assert.throws(()=>validateClauseThreadsRun(bad),/receipt chain/);
});
test('0.18.5 balance probes keep actual definitions/runes/grammar/HP: early, middle, 24 words and final 3 phases',t=>{
 const rows=[];
 for(const [text,level,stageId,round] of [['Dogs run.',0,'stage.01',0],['I make you happy.',0,'stage.01',0],['I have a book.',0,'stage.01',0],['I give you a book.','mixed +1/+2','stage.05',0],['I give you a book and you give me a book and they give her a book and we give him a good book.',3,'stage.10',0],...Array.from({length:3},(_,round)=>['I give you a book.',3,'stage.final',round])]){
  const p=physical(text,typeof level==='number'?level:0);if(typeof level==='string')p.cards.forEach((c,i)=>c.polishLevel=i%2+1);const opts={stageId,round,runes:level?[{instanceId:'topaz',runeId:'rune.svoo',level:2},{instanceId:'iron',runeId:'rune.polished',level:2}]:[]},old=attack(p,PREVIOUS,opts),now=attack(p,POLICY,opts);assert.equal(now.status,'VALID');assert.deepEqual(now.analysis,old.analysis);assert.ok(now.finalPower>=old.finalPower);rows.push({text,words:p.cards.length,level,stageId,round,oldPower:old.finalPower,newPower:now.finalPower,hp:now.enemyHpBefore,oldLoss:old.actualHpLoss,newLoss:now.actualHpLoss});
 }
 assert.equal(wordCardScore(registry.cardById['card.book'],1,POLICY),wordCardScore(registry.cardById['card.have'],0,POLICY),'COMMON +1 and RARE +0 both contribute 20 before grammar/runes');assert.equal(rows[4].words,24);assert.equal(rows[0].newPower,rows[0].oldPower);
 const seeds=['rarity.a','rarity.b','rarity.c'].map(seed=>{const s=start(seed).getState();return{seed,rarities:s.activeCardIds.reduce((r,id)=>{const k=registry.cardById[s.cardInstances[id].cardDefId].rarity;r[k]=(r[k]??0)+1;return r;},{})};});
 const run=start().getState(),old={...run,wordPolishPolicy:PREVIOUS};assert.equal(rulesetForRun(run),rulesetForRun(old),'Existing ranking groups still combine polish policies; release gate is a documented limit, not silently migrated');
 t.diagnostic(JSON.stringify({scope:'Actual-card arithmetic/assigned states and generated starting decks, not natural win rates',rows,seeds}));
});
