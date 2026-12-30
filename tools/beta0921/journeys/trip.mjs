// Command adapter. For comparability, keep the original visible reward and
// purchase preferences, changing only in-battle play and the decision trace.
import assert from 'node:assert/strict';
import {preferences} from '../../beta0920/student.mjs';
import {decide} from './policy.mjs';
import {observe} from './observe.mjs';
import {start,send,use} from '../../../tests/helpers/starter096.js';
import {RunController} from '../../../src/game/runController.js';
import {newProfile} from '../../../src/services/localStore.js';
import {submissionRegistry} from '../../../src/data/language/index.js';
import {canPolish} from '../../../src/data/cardCatalog.js';
import {shopRuneQuote} from '../../../src/game/shopRuneUpgrades.js';
const shortId=id=>id?.slice(5);
const additive=new Set(['roseQuartz','perfectSentence','adverbs','past','progressive','polished']);

export function travel(plan,passAt=0,branch) {
  const {deck,seed,difficulty,vocabularyMode,style,build,first}=plan;
  const pref=preferences({style,build});
  const weight=({runeId,level})=>pref.weight({runeId,level});
  const config={seed,difficulty,vocabularyMode,starterDeckId:deck};
  const c=branch?.controller??(first?new RunController({profile:newProfile('Traveler QA')}):start(deck,config));
  const commands=first||branch?[]:[{type:'NEW_RUN',config}];
  const actions=[],battles=[],shops=[],rewards=[];
  let prev,shop,attacks=0,maxPower=0,startTime=performance.now();
  const result={plan,passAt,commands,actions,battles,shops,rewards};
  const act=(type,args={})=>{
    commands.push({type,...args});
    return send(c,type,args);
  };
  const operations={getState:()=>c.getState(),dispatch:cmd=>act(cmd.type,cmd)};
  try {
    if(!branch) {
      if(first)act('NEW_RUN',{config});
      act('START_BATTLE');
      const init=c.getState();
      if(first&&init.tutorialSession)act('SKIP_TUTORIAL',{sessionId:init.tutorialSession.sessionId,confirmed:true,expectedRevision:init.revision,commandId:'skip.'+init.revision});
    }
    const reg=submissionRegistry(c.getState());
    result.grading=reg.gradingPolicy;
    const inspect=i=>({key:shortId(i.cardDefId),pos:reg.lexemeById[reg.cardById[i.cardDefId]?.lexemeId]?.pos});
    for(let step=0;step<1100;step++) {
      if(performance.now()-startTime>240000)throw Error('time limit');
      const s=c.getState(),b=s.combat,n=s.progress.battleNumber,ci=s.cardInstances;
      const key=id=>shortId(ci[id].cardDefId);
      const meta={commandId:'pilot.'+s.revision,expectedRevision:s.revision};
      const owned=s.runes.orderedInstanceIds.map(i=>s.runes.instances[i]);
      const gear=owned.map(r=>shortId(r.runeId)),gold=s.economy.gold;
      if(branch&&prev?.n===branch.until&&prev.attacks.at(-1)?.killed)
        return {...result,status:branch.alternate?'ALTERNATE_WIN':'TWO_WINS',reached:prev.n,gold,attacks,maxPower};
      if(s.status==='STAGE_CLEAR'){act('NEXT_STAGE');continue;}
      if(s.status==='STAGE_INTRO'){
        if(s.entryChoice?.pending)act('CHOOSE_STAGE4_CONNECTOR',{...meta,choiceId:s.entryChoice.choiceId,entryId:s.entryChoice.entryId,cardDefId:'card.and'});
        else if(s.waterwaysEntryChoice?.pending)act('CHOOSE_STAGE8_WORD',{...meta,choice:'WHICH',offerId:s.waterwaysEntryChoice.offerId});
        else act('ENTER_STAGE');
        continue;
      }
      if(s.status==='BETWEEN_BATTLES'){act('NEXT_BATTLE');continue;}
      if(s.status==='REWARD'||s.status==='SHOP'){
        const buying=s.status==='SHOP',items=buying?s.shop.inventory:s.reward.choices;
        const shopId=s.shop?.shopId,offerId=s.reward?.offerId;
        const full=owned.length>=s.runes.slotLimit;
        const weakest=[...owned].sort((a,b)=>weight(a)-weight(b))[0];
        const relevant=i=>i.runeId?pref.related(shortId(i.runeId)):!!i.cardDefId&&pref.relevant(inspect(i));
        if(!buying||shop?.id!==shopId) {
          const shown=items.map(i=>({id:i.runeId??i.cardDefId??i.serviceKind??i.kind,
            price:i.price??0,canPay:!buying||i.price<=gold,relevant:relevant(i),
            duplicate:!!i.runeId&&gear.includes(shortId(i.runeId))}));
          const screen={id:buying?shopId:offerId,n:prev.n,gold,shown,decisions:[]};
          if(buying){shop=screen;shops.push(screen);}
          else rewards.push(screen);
        }
        const panel=buying?shop:rewards.at(-1);
        const choose=(reason,type,args,item)=>{
          act(type,args);
          panel.balance=c.getState().economy.gold;
          panel.decisions.push({reason,type,item,delta:panel.balance-gold});
        };
        if(buying&&prev.n===passAt){choose('matched pass', 'LEAVE_SHOP',{shopId});continue;}
        const preference=items.filter(i=>i.runeId&&!i.purchased&&!i.ownedLevel&&(!buying||i.price<=gold)&&!gear.includes(shortId(i.runeId)))
          .sort((a,b)=>weight(b)-weight(a));
        const pick=preference.find(x=>weight(x)>(full?weight(weakest):0)&&(!buying||weight(x)>10));
        if(pick) {
          choose('preferred rune',buying?'SHOP_BUY':'CHOOSE_REWARD',{shopId,offerId,itemId:pick.itemId,choiceId:pick.choiceId,replaceRuneInstanceId:full?weakest.instanceId:undefined},pick.runeId);
          continue;
        }
        const useful=['have','be','and','make','see','will','they','very'];
        if(buying) {
          const next=owned.sort((a,b)=>weight(b)-weight(a)).map(r=>shopRuneQuote(s,r.instanceId)).find(q=>!q.blocked&&weight(q.rune)>7);
          if(next) {
            const {rune,item}=next;
            choose('upgrade',item?'SHOP_BUY':'SHOP_SERVICE',{...meta,shopId,serviceKind:'RUNE_UPGRADE',itemId:item?.itemId,targetRuneInstanceId:rune.instanceId,expectedLevel:rune.level},rune.runeId);
            continue;
          }
          const card=items.find(i=>i.cardDefId&&!i.purchased&&i.price<=gold&&(relevant(i)||['card.and','card.operation.supply'].includes(i.cardDefId)));
          if(card){
            choose('preferred card','SHOP_BUY',{shopId,itemId:card.itemId},card.cardDefId);
            continue;
          }
          const service=s.shop.services.POLISH;
          const id=s.activeCardIds.find(id=>useful.includes(key(id))&&canPolish(ci[id],s));
          if(!service.used&&id&&gold>=service.price){
            choose('polish','SHOP_SERVICE',{shopId,serviceKind:'POLISH',targetCardInstanceId:id},ci[id].cardDefId);
            continue;
          }
          const removal=s.shop.services.REMOVE;
          const cut=s.activeCardIds.find(id=>inspect(ci[id]).pos==='PREPOSITION');
          if(removal&&!removal.used&&gold>=removal.price+14&&cut&&s.activeCardIds.length>29&&style==='S1') {
            choose('thin deck','SHOP_SERVICE',{shopId,serviceKind:'REMOVE',targetCardInstanceId:cut},ci[cut].cardDefId);
            continue;
          }
          choose(items.some(i=>!i.purchased&&i.price<=gold)?'off strategy':'no affordable stock','LEAVE_SHOP',{shopId});
        }else{
          const boost=items.find(i=>i.runeId&&owned.some(r=>r.runeId===i.runeId&&r.level<3));
          const plus=items.find(i=>i.serviceKind==='POLISH'&&i.targetCardIds?.length);
          const id=plus?.targetCardIds?.find(i=>useful.includes(key(i)));
          const extra=items.find(i=>i.cardDefId&&relevant(i))??items.find(i=>['card.have','card.be','card.and','card.operation.supply','card.very'].includes(i.cardDefId));
          const claim=boost??(id?plus:extra);
          if(claim)choose('preferred reward','CHOOSE_REWARD',{offerId,choiceId:claim.choiceId,targetCardInstanceId:claim===plus?id:undefined},claim.runeId??claim.cardDefId??claim.serviceKind);
          else choose('retain gold','SKIP_REWARD',{offerId});
        }
        continue;
      }
      if(['DEFEAT','CONTENT_COMPLETE'].includes(s.status)) {
        return {...result,status:s.status,reached:n,gold,attacks,maxPower};
      }
      if(s.status!=='BATTLE')throw Error(s.status);
      if(n!==prev?.n) {
        prev={n,gold,hp:b.enemyState.hp,rules:b.rulesSnapshot,gear,levels:owned.map(r=>r.level),
          opening:b.handIds.map(key),attacks:[],ops:[],exchanges:[],prepares:0,actionsStart:commands.length};
        battles.push(prev);
        const order=[...owned].sort((a,b)=>Number(additive.has(shortId(b.runeId)))-Number(additive.has(shortId(a.runeId)))).map(r=>r.instanceId);
        if(order.join()!==s.runes.orderedInstanceIds.join()){act('REORDER_RUNES',{instanceIds:order});continue;}
      }
      const turn=b.turnIndex,remaining=b.turnsRemaining;
      const rejected=prev.rejected??=[];
      const {view,ids,menus}=observe(s,{style,...prev,rejected});
      const choice=decide(view);
      const {type,reason,proposal,details}=choice;
      const trace={turn,command:commands.length,type,reason,detail:choice.cause,
        hand:b.handIds.length,usable:view.words.length,remaining,phase:view.phase,ice:view.ice,...details};
      (prev.decisions??=[]).push(trace);
      if(type==='OP'){
        const id=ids[choice.source];
        const args={targetCardIds:choice.targets.map(i=>menus.get(choice.source)[i])};
        if(choice.cost!=null)args.costCardId=ids[choice.cost];
        use(operations,id,args);
        prev.ops.push({turn,id,key:key(id),before:b.handIds.length,after:c.getState().combat.handIds.length});
        continue;
      }
      if(type==='EXCHANGE'){
        const toss=choice.discard.map(i=>ids[i]);
        prev.exchanges.push({turn,ids:toss.map(key),reason});
        act('EXCHANGE',{cardIds:toss});
        continue;
      }
      const staged=proposal?.cards??[];
      for(const {index,formId} of staged){
        const cardId=ids[index];
        act(index<b.handIds.length?'ADD_CARD':'CALL_SUPPORT',{cardId});
        act('SET_FORM',{cardId,formId});
      }
      if(proposal?.comma)act('SET_COMMA',{afterCardInstanceId:ids[staged[proposal.comma-1].index]});
      if(type==='HOLD'||type==='PREPARE'){
        actions.push({n,turn,reason,detail:choice.cause??'extend next turn',resources:choice.resource,
          command:commands.length,remaining,hand:b.handIds.length});
        prev.prepares++;
        const bonus=act('PREPARE',{confirmed:true}).bonusDrawIds;
        prev.remaining=remaining-1;
        prev.prepareDraw=(prev.prepareDraw??0)+(bonus?.length??0);
        continue;
      }
      assert.equal(type,'ATTACK');
      const edited=c.getState(),submit={type:'SUBMIT'};
      commands.push(submit);
      const response=c.dispatch(submit);
      if(!response.ok){
        assert.equal(response.analysis?.status,'UNSUPPORTED',response.message);
        const after=c.getState();
        assert.deepEqual(after,edited,'Rejected action consumed state');
        Object.assign(submit,{ok:false,status:'UNSUPPORTED',n,turn,turnsBefore:remaining,
          turnsAfter:after.combat.turnsRemaining,cardsUnchanged:true});
        rejected.push(proposal?.key??'retained');
        act('CLEAR_SENTENCE');
        if(c.getState().combat.sentenceSlots.length){
          // The hand is full. Make room only through a real turn, never
          // discard or edit the remaining cards by changing the state.
          actions.push({n,turn,reason:'search exhausted',detail:'rejected retained clause',command:commands.length});
          prev.prepares++;act('PREPARE',{confirmed:true});prev.remaining=remaining-1;
        }
        continue;
      }
      const r=response.resolution;
      const row={turn,attempts:details.considered,expanded:staged.length>3,
        text:r.sentenceSnapshot.orderedTokens.map(t=>t.surface).join(' '),grade:r.analysis.credit?.grade,
        count:r.wordEvidence?.ids.length??0,temporary:r.consumedTemporaryCardIds?.length??0,
        events:r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>shortId(e.sourceId)),
        goal:r.scoreTimeline.some(e=>e.phase==='REGION'),
        boss:r.bossEffects?.map(e=>e.labelKo),
        pre:r.preRuneScore,post:r.postRuneScore,region:r.postRegionScore,beforeBoss:r.preBossScore,
        power:r.finalPower,hp:r.enemyHpBefore,loss:r.actualHpLoss,overkill:r.overkill,
        hpAfter:r.enemyHpAfter,afterTurn:r.turnEndReceipt?.hpAfterTurnEnd??r.enemyHpAfter,
        killed:r.killed,phase:r.phaseId,phaseBreak:r.phaseBreak,phaseExcess:r.phaseExcess};
      attacks++;
      maxPower=Math.max(maxPower,r.finalPower);
      prev.attacks.push(row);
      if(row.grade==='FULL')prev.firstFull??=commands.length-prev.actionsStart;
      prev.remaining=remaining-1;
      act('FINISH_PRESENTATION',{attackId:r.attackId});
    }
    throw Error('step limit');
  } catch(err) {
    return {...result,status:'STOP',error:err.stack,reached:prev?.n};
  }
}
