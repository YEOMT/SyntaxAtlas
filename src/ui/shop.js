import {entryAdvice} from '../game/entryPreview.js';
import {entryResources} from './entryResources.js';
import {prepareShopFeedback} from './runePromotion.js';
import './shopFeedback.css';
import {shopRuneQuote} from '../game/shopRuneUpgrades.js';
import {upgradeOffers} from './shopOffers.js';
import {showRuneSwap,runeEffect} from './runeSwap.js';
import {canSaveRun} from '../services/localStore.js';
import {nextVisualSceneForRun} from '../services/scenePreloadPlan.js';
import {chooseServiceCard} from './servicePicker.js';
import {runeArt} from './runeArt.js';
import {resolvePresentationRegion} from '../services/presentationRegion.js';
import {sceneBackdrop} from '../services/sceneAssets.js';
import './shopBackdrop020.css';
import {stageForRun,roundsForRun} from '../data/stages.js';
import {stageDisplayName,enemyDisplayName} from './displayText.js';
import {openBossGuide} from './bossGuide.js';
import {describeBoss} from './bossGuideModel.js';
import {soundButton} from './soundControls.js';
import {usesPostBossShop} from '../game/shopFlow.js';
import {shopViewport} from './viewport.js';
import {applyStageTheme} from './theme.js';
import {canPolish} from '../data/cardCatalog.js';
import {runeView,bindRuneDrag,runeNotice,participleNote} from './runes.js';
import { el, button, modal, confirmDialog } from './dom.js';
import { wordCard } from './cards.js';
import { cardModel, operationText, runeCondition, runeUpgrade, runeDescription as describeRuneForUI } from './models.js';
import { runeForVersion } from '../data/runes.js';

// This set controls only an entrance animation; the controller owns the persisted grant.
const displayedGrants=new Set();
let commandSerial=0;

/** Render a frozen shop. Opening/cancelling dialogs never dispatches a transaction. */
export function renderShop(root,state,{command,onDictionary,onRecords,onSaves,onLobby,audio}={}){
  prepareShopFeedback(audio);
  applyStageTheme(state);
  const runeDescription=(r,l)=>describeRuneForUI(r,l,state);
  const postBoss=usesPostBossShop(state),placeId=resolvePresentationRegion(state),place=stageForRun({...state,progress:{...state.progress,stageId:placeId}});
  const shop=state.shop,finale=shop.stageId==='stage.final',corridor=shop.stageId==='stage.10',waterways=shop.stageId==='stage.08',snow=shop.stageId==='stage.06',sky=shop.stageId==='stage.04',gold=state.economy.gold,grant=state.entryGrants?.[shop.stageId];
  const nextRegion={...state,combat:null,progress:{...state.progress,stageId:shop.stageId}},nextRounds=roundsForRun(nextRegion),nextBoss=finale?nextRounds[0]:nextRounds.at(-1);
  let pending=false;
  const orderRunes=(from,to)=>{if(pending||document.querySelector('dialog[open]'))return;const ids=[...state.runes.orderedInstanceIds];ids.splice(to,0,...ids.splice(from,1));command({type:'REORDER_RUNES',instanceIds:ids,expectedRevision:state.revision});};
  const transaction=async(type,fields)=>{
    if(pending)return;
    pending=true;
    try{return await command({type,shopId:shop.shopId,expectedRevision:state.revision,commandId:`shop.ui.${state.runId}.${state.revision}.${++commandSerial}`,...fields});}
    finally{pending=false;}
  };
  async function buy(item,options={}){
    const result=await transaction('SHOP_BUY',{itemId:item.itemId,...options});
    if(result?.needsReplacement)replacement(item);
    return result;
  }
  function replacement(item){
    if(!pending)showRuneSwap(state,item,{price:item.price,commit:replaceRuneInstanceId=>buy(item,{replaceRuneInstanceId})});
  }
  const pickerMemory={};
  function targets(kind){
    const entry=shop.services[kind];
    if(pending||entry.used||entry.price>gold)return;
    const ids=state.activeCardIds.filter(id=>kind!=='POLISH'||canPolish(state.cardInstances[id],state));
    chooseServiceCard(state,{kind,ids,price:entry.price,memory:pickerMemory[kind]??={},
     commit:id=>transaction('SHOP_SERVICE',{serviceKind:kind,targetCardInstanceId:id,...(kind==='REMOVE'?{confirmRemoval:true}:{})})});
  }
  const levelService=shop.services.RUNE_UPGRADE;
  const {quotes:quoted,summary:upgradeCounts,available}=upgradeOffers(state);
  const sourceLabel=q=>q.item?'매물 강화 · 자유 강화 횟수 유지':'자유 강화 · 상점당 1회';
  function upgradeDetail(q){
    const {rune,definition:def}=q;
    return el('div',{class:'shop-upgrade-info'},
      el('strong',{text:def.nameKo}),
      el('p',{text:runeCondition(def)}),
      el('p',{class:'rune-steps',text:rune.level===3?'Lv.3 · 최고 레벨':runeUpgrade(def,rune.level,rune.level+1,state)}),
      def.soloValues&&el('details',{},el('summary',{text:'효과 확인'}),
        el('p',{text:'현재 · '+runeEffect(def,rune.level,state)}),
        rune.level<3&&el('p',{text:'강화 후 · '+runeEffect(def,rune.level+1,state)}),
        el('small',{text:participleNote})),
      q.price&&el('small',{text:sourceLabel(q)}));
  }
  function confirmUpgrade(q,fromList){
    if(pending||q.blocked)return;
    const {rune,item,price}=q;
    const commit=()=>transaction(item?'SHOP_BUY':'SHOP_SERVICE',{
      ...(item?{itemId:item.itemId}:{serviceKind:'RUNE_UPGRADE'}),
      targetRuneInstanceId:rune.instanceId,expectedLevel:rune.level,price});
    const view=modal('룬 강화 확인',[
      el('section',{class:'rune-upgrade-summary'},runeArt(q.definition,{size:'offer'}),upgradeDetail(q)),
      el('p',{class:'shop-balance-preview',text:`보유 ${gold}골드 → 강화 후 ${gold-price}골드`})
    ],{actions:[
      button('취소',()=>{if(!pending){view.close();if(fromList)showUpgrades(rune.runeId);}},'secondary',{id:'cancel-rune-upgrade'}),
      button(`강화 · ${price}골드`,commit,'primary',{id:'confirm-rune-upgrade'})
    ]});
    view.dialog.addEventListener('cancel',event=>{
      if(pending){event.preventDefault();return;}
      if(fromList){
        event.preventDefault();
        view.close();
        showUpgrades(rune.runeId);
      }
    });
  }
  function showUpgrades(returnId){
    if(pending||!available)return;
    const view=modal('룬 강화',[
      el('p',{class:'helper',text:`보유 ${gold}골드 · ${upgradeCounts}`}),
      quoted.map(q=>el('section',{class:'rune-upgrade-option panel',dataset:{runeId:q.rune.runeId}},
        runeArt(q.definition,{size:'offer'}),upgradeDetail(q),
        el('div',{},q.blocked&&q.price&&el('small',{text:q.blocked}),
          button(q.price?`강화 · ${q.price}골드`:q.blocked,()=>confirmUpgrade(q,true),'secondary',{disabled:!!q.blocked}))))
    ]);
    if(returnId)view.dialog.querySelector(`[data-rune-id="${returnId}"] button`)?.focus();
  }
  function description(text){
    if(text.length<=26)return el('small',{text});
    return el('details',{class:'shop-item-info'},el('summary',{title:'전체 설명 열기 · 접기'},el('small',{text})));
  }
  const inventory=shop.inventory.map(item=>{
    const advice=entryAdvice(state,item);
    const upgrade=!!item.targetRuneInstanceId;
    const swap=item.kind==='RUNE'&&!item.ownedLevel&&!item.purchased&&state.runes.orderedInstanceIds.length>=state.runes.slotLimit;
    const q=upgrade?shopRuneQuote(state,item.targetRuneInstanceId):null;
    let detail,name;
    if(item.kind==='RUNE'){
      const def=runeForVersion(item.runeId,state);
      name=def.nameKo;
      const level=item.ownedLevel,next=item.offeredLevel;
      detail=[runeArt(def,{size:'offer'}),el('h2',{text:name}),
        el('strong',{text:item.purchased?'구매 완료 · Lv.'+next:upgrade?sourceLabel({item}):level?'룬 강화':swap?'Lv.'+next+' · 교체 필요':'새 룬 · Lv.1'}),
        description(!item.purchased&&level?runeCondition(def)+' · '+runeUpgrade(def,level,next,state):runeDescription(def,next)),
        runeNotice(item.runeId,state)];
    }else{
      const model=cardModel({instanceId:`shop.preview.${item.itemId}`,cardDefId:item.cardDefId,polishLevel:0},null,state,state.wordPolishPolicy);
      name=model.surface;
      detail=[wordCard(model,{readonly:true}),description(model.cardKind==='OPERATION'?operationText(model).effect:model.glossKo)];
    }
    const [art,...copy]=detail,action=upgrade?'강화':swap?'교체 구매':'구매';
    const blocked=item.purchased?'구매 완료':q?.blocked??(gold<item.price?`${item.price-gold}골드 부족`:'');
    return el('article',{class:'shop-item panel','aria-label':name,dataset:{itemId:item.itemId,itemKind:item.kind,purchased:String(item.purchased),upgrade:String(upgrade)}},
      el('div',{class:'shop-art'},art),...copy,
      advice&&el('small',{class:'shop-advice',text:advice}),
      blocked&&el('strong',{class:'shop-price',text:`가격 ${item.price} 골드`}),
      button(blocked||`${action} · ${item.price} 골드`,()=>upgrade?confirmUpgrade(q,false):swap?replacement(item):buy(item),'primary',
        {disabled:!!blocked,'aria-label':`${name} ${action}`}));
  });
  const services=Object.entries(shop.services).filter(([kind])=>kind!=='RUNE_UPGRADE').map(([kind,entry])=>{
    const action=kind==='POLISH'?'연마':'제거';
    const eligible=state.activeCardIds.some(id=>kind!=='POLISH'||canPolish(state.cardInstances[id],state));
    const blocked=entry.used?'사용 완료':!eligible?'대상 없음':gold<entry.price?`${entry.price-gold}골드 부족`:'';
    return el('article',{class:'shop-service panel',dataset:{serviceKind:kind}},
      el('div',{},el('h2',{text:'카드 '+action}),
        el('strong',{text:`${entry.price}골드 · 남은 횟수 ${entry.used?0:1}회`})),
      button(blocked||action,()=>targets(kind),'secondary',{disabled:!!blocked,'aria-label':action+' 대상 선택'}));
  });
  if(levelService){
    services.push(el('article',{class:'shop-service panel',dataset:{serviceKind:'RUNE_UPGRADE'}},
      el('div',{},el('h2',{text:'룬 강화'}),el('strong',{text:upgradeCounts})),
      available&&button('룬 선택',()=>showUpgrades(),'secondary',{'aria-label':'룬 강화 대상 선택'})));
  }
  const animateGrant=grant&&!displayedGrants.has(grant.entryGrantId);
  if(grant)displayedGrants.add(grant.entryGrantId);
  root.replaceChildren(el('header',{class:'topbar shop-topbar'},el('span',{class:'brand-small',text:'SYNTAX ATLAS'}),
    el('nav',{},soundButton(),button('사전',onDictionary,'quiet'),button('도감',onRecords,'quiet'),button('로비',onLobby,'quiet'))),
    el('main',{class:'shop-page harbor-page last-sentence-shop'},
      el('header',{class:'shop-heading'},el('div',{},el('h1',{text:stageDisplayName(place)+(finale?' · 마지막 준비 상점':' · 상점')})),
        el('div',{class:'shop-resources'},el('strong',{text:`${gold} 골드`,dataset:{shopGold:String(gold)}}),el('span',{class:'shop-counts'},entryResources(state)))),
      describeBoss(nextBoss,{run:nextRegion,preview:true})&&el('section',{class:'shop-boss-hint'},el('p',{text:'다음 보스 · '+enemyDisplayName(nextBoss)}),button('보스 공략',()=>openBossGuide(nextBoss,{run:nextRegion,preview:true}),'secondary')),
      state.runes.orderedInstanceIds.length>0&&el('details',{class:'shop-equipped'},el('summary',{text:'현재 장착 룬 설명'}),
        el('div',{class:'shop-equipped-grid'},state.runes.orderedInstanceIds.map((id,index)=>runeView(state.runes.instances[id],{index,total:state.runes.orderedInstanceIds.length,run:state,version:state.version,command:cmd=>pending?null:command(cmd),onOrder:orderRunes})))),
      grant&&!finale&&el('section',{class:`entry-grant ${animateGrant?'entry-grant-arriving':''}`,dataset:{entryGrantId:grant.entryGrantId}},
        el('div',{},el('strong',{text:waterways&&grant.choice==='NONE'?'입장 선택 완료 · 받지 않기':snow?'전투 한정 빙정 공급 준비 완료':grant.cardInstanceIds.length?`입장 준비 완료 · ${grant.cardInstanceIds.length}장이 덱에 들어갔습니다`:'입장 준비 완료 · 필요한 동사와 연결 카드가 이미 있습니다'}),
          el('p',{text:snow?'빙정은 매 전투에 잠시 제공되며 영구 덱은 늘어나지 않습니다.':postBoss?'입장 지급은 이번 원정에서 한 번입니다. 지역 입장 후 첫 전투에서 덱을 섞습니다.':'입장 지급은 이번 원정에서 한 번입니다. 상점을 나올 때 전체 덱을 섞습니다.'}),grant.warningKo&&el('p',{class:'entry-warning',text:grant.warningKo})),
        el('div',{class:'entry-grant-cards'},grant.cardInstanceIds.filter(id=>state.cardInstances[id]).map(id=>wordCard(cardModel(state.cardInstances[id],null,state,state.wordPolishPolicy),{readonly:true,compact:true})))),
      el('section',{class:'shop-inventory','aria-label':'상점 상품'},inventory),
      el('section',{class:'shop-services','aria-label':'상점 서비스'},services),
      el('footer',{class:'shop-footer flow-actions'},
        onSaves&&button(canSaveRun(state)?'저장하기':'불러오기',onSaves,'secondary save-action',{id:'save-shop'}),
        button('상점 나가기',()=>confirmDialog('상점을 나가시겠습니까?',postBoss?'상점을 나가면 다시 돌아올 수 없습니다. 다음 지역 입장 화면으로 이동합니다.':'상점을 나가면 다시 돌아올 수 없습니다. 현재 덱을 섞고 '+(finale?'최종전':corridor?'별의 회랑':waterways?'수로도시':snow?'설원':sky?'하늘섬':'항구')+' 첫 전투를 시작합니다.',postBoss?'다음 지역으로':'전투 시작',()=>transaction('LEAVE_SHOP',{})),'primary',{id:'leave-shop'}))));
  const background=sceneBackdrop(root,'shop','background',{full:true,next:nextVisualSceneForRun(state)});
  const viewportCleanup=shopViewport(root.querySelector('.shop-page'),JSON.stringify([state.runId,shop.shopId])),dragCleanup=bindRuneDrag(root.querySelector('.shop-equipped-grid')??root,orderRunes,{enabled:()=>!pending});
  return()=>{background?.cleanup();viewportCleanup();dragCleanup();};
}
