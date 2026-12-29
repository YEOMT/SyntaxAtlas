import {quantity} from './quantity.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {propose,preferences,target} from './student.mjs';

// Resolve engine imports at the chosen checkout, keeping the policy identical.
const engine = path=>import(pathToFileURL(resolve(path)));
const {start,send,use}=await engine('tests/helpers/starter096.js');
const {RunController}=await engine('src/game/runController.js');
const {newProfile}=await engine('src/services/localStore.js');
const {formsForCard,submissionRegistry,createSentenceSnapshot}=await engine('src/data/language/index.js');
const {analyzeSentence}=await engine('src/engine/grammar/index.js');
const {explicitFormSelection}=await engine('src/game/deck.js');
const {isTurnSealed}=await engine('src/game/turnHandSeal.js');
const {operationAvailability,searchCandidates}=await engine('src/game/operations.js');
const {callableSupport}=await engine('src/game/bossSupport.js');
const {canPolish}=await engine('src/data/cardCatalog.js');
const {shopRuneQuote}=await engine('src/game/shopRuneUpgrades.js');
const shortId=id=>id?.slice(5);
const additive=new Set(['roseQuartz','perfectSentence','adverbs','past','progressive','polished']);

export function travel(plan,passAt=0,branch) {
  const {deck,seed,difficulty,vocabularyMode,style,build,first}=plan;
  const pref=preferences(plan);
  const {weight}=pref;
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
    const inspect=(i,id)=>{
      const def=reg.cardById[i.cardDefId],lex=reg.lexemeById[def?.lexemeId];
      return {id,key:shortId(i.cardDefId),pos:lex?.pos,frames:lex?.frameIds??[],polish:i.polishLevel,
        forms:lex?formsForCard(i,{registry:reg}):[]};
    };
    for(let step=0;step<750;step++) {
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
      const turn=b.turnIndex,remaining=b.turnsRemaining,room=b.rulesSnapshot.handLimit-b.handIds.length;
      const enemy=b.enemyState;
      const phase=n===12?enemy.bossMechanic.phases[enemy.bossMechanic.activePhase].id:undefined;
      const hand=b.handIds.filter(id=>!isTurnSealed(s,id));
      const reserve=callableSupport(b).sort();
      const words=hand.concat(reserve).map(id=>inspect(ci[id],id)).filter(w=>w.forms.length);
      const alternate=branch?.alternate;
      if(alternate&&n===27)for(const w of words)w.crystal=!!b.temporaryCardMeta?.[w.id]?.crystalBearing;
      const prefix=b.sentenceSlots.length;
      const important=['will','have','be','and','because','that','who','which','very'];
      if(n===7)important.unshift('give','make');
      if(n===27)important.unshift('as','twice','more');
      if(phase==='FUTURE')important.unshift('will');
      const seek=important.filter(k=>!words.some(x=>x.key===k));
      if(alternate&&n===27) {
        if(words.filter(w=>w.key==='as').length===1)seek.unshift('as');
        else seek.unshift('twice');
      }
      const availableOps=hand.filter(id=>key(id).startsWith('operation.')&&!prev.ops.some(o=>o.id===id&&o.turn===turn));
      let operated=false;
      for(const id of availableOps) {
        const avail=operationAvailability(s,id);
        if(!avail.ok||(!room&&avail.spec.selectionMode!=='DIRECT'))continue;
        const args={};
        if(avail.spec.selectionMode==='DIRECT') {
          const priority=i=>seek.includes(key(i))?10-seek.indexOf(key(i)):0;
          args.targetCardIds=searchCandidates(s,avail.spec).map(x=>x.cardInstanceId)
            .sort((a,b)=>priority(b)-priority(a)).slice(0,avail.actualDrawCount);
          if(avail.spec.extraCost)args.costCardId=avail.costs.find(i=>!important.includes(key(i)))??avail.costs[0];
        }
        use(operations,id,args);
        prev.ops.push({turn,id,key:key(id),before:b.handIds.length,after:c.getState().combat.handIds.length});
        operated=true;break;
      }
      if(operated)continue;
      const prep=reason=>{
        actions.push({n,turn,reason});
        prev.prepares++;
        const bonus=act('PREPARE',{confirmed:true}).bonusDrawIds;
        prev.remaining=remaining-1;
        prev.prepareDraw=(prev.prepareDraw??0)+(bonus?.length??0);
      };
      const goal=[7,12,17,27,37,42,47,48,49].includes(n);
      if(alternate!=='quantity'&&n>1 && room>=2 && remaining>=4 && words.length<target[style] && n!==12) {
        prep('collect');continue;
      }
      const select=({id,formId})=>({cardInstanceId:id,selection:explicitFormSelection(ci[id],formId,reg)});
      const languageCheck=({cards,comma})=>{
        const slots=b.sentenceSlots.concat(cards.map(select));
        const flags=comma?[{kind:'COMMA',gapIndex:comma}]:[];
        const snap=createSentenceSnapshot(slots,ci,{registry:reg,languageVersion:reg.languagePolicyVersion??reg.version,punctuation:flags,harborTarget:s.progress.stageId==='stage.02'});
        const analysis=analyzeSentence(snap,reg);
        return analysis.status==='VALID'&&analysis.credit?.grade==='FULL';
      };
      const ice=alternate==='quantity'&&n===27&&enemy.bossMechanic.crystalsRemaining;
      const crystal=ice&&quantity(words,languageCheck);
      const collect=ice&&!crystal&&(remaining>2||b.exchangesRemaining>0);
      if(collect&&room>=2&&remaining>2){prep('seek marked words');continue;}
      const proposal=crystal||(collect?{}:propose({words,n,phase,style,step,gear,build,prefix,canComma:b.commaUnlocked,alternate},languageCheck));
      const cards=proposal.cards;
      const canExchange=b.exchangesRemaining&&(style!=='S1'||goal||!prev.exchanges.some(e=>e.turn===turn));
      const short=!crystal&&cards&&cards.length+prefix<Math.min(target[style]-1,words.length-1,6);
      if(!cards||short&&canExchange&&remaining>1) {
        const keep=new Set(cards?.map(x=>x.id)??[]);
        if(alternate&&n===27) {
          for(const word of words)if(word.crystal||word.key==='be'||word.pos==='ADJECTIVE')keep.add(word.id);
        }
        if(collect) {
          const subject=words.find(x=>x.pos==='PRONOUN')??words.find(x=>x.pos==='NOUN');
          if(subject)keep.add(subject.id);
        }
        const toss=hand.filter(i=>!keep.has(i)&&(!important.includes(key(i))||alternate&&n===27));
        if(canExchange&&toss.length){
          prev.exchanges.push({turn,ids:toss.map(key),reason:cards?'extend':'no clause'});
          act('EXCHANGE',{cardIds:toss});continue;
        }
        if(!cards&&!prefix){prep('search exhausted');continue;}
      }
      const staged=cards??[];
      for(const {id:cardId,formId} of staged){
        act(reserve.includes(cardId)?'CALL_SUPPORT':'ADD_CARD',{cardId});
        act('SET_FORM',{cardId,formId});
      }
      if(proposal.comma)act('SET_COMMA',{afterCardInstanceId:staged[proposal.comma-1].id});
      if(style==='S5'&&!goal&&n>2&&!proposal.comma&&remaining>=3&&staged.length>=4&&prefix+staged.length<15&&
          words.some(x=>['and','because'].includes(x.key)&&!staged.includes(x)&&!staged.some(y=>x.id===y.id))) {
        prep('retain clause');continue;
      }
      const r=act('SUBMIT').resolution;
      const row={turn,attempts:proposal.attempts,expanded:!!proposal.expanded,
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
