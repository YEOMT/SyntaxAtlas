import {previewEntry} from '../game/entryPreview.js';
import {el} from './dom.js';

// Always use the original inventory. The simulated enemy in a lesson
// preview already looks like a started battle to the grant planner.
export function entrySummary(state,first=false){
  const pending=state.status==='SHOP'||(first&&state.status==='STAGE_INTRO');
  const plan=pending?previewEntry(state):null;
  return {
    count:state.activeCardIds.length,
    grant:plan?.cardDefIds.length?'입장 시 +'+plan.cardDefIds.length+'장':'',
    choice:plan?.choices.length?(state.progress.stageId==='stage.04'?'연결어 선택':'관계사 선택'):''
  };
}

export function entryResources(state,first=false){
  const {count,grant,choice}=entrySummary(state,first);
  const shop=state.status==='SHOP',runes=state.runes.orderedInstanceIds.length;
  return [
    el('span',{class:'entry-deck'},(shop?'현재 덱 ':'덱 ')+count+'장',
      grant&&el('b',{class:'shop-advice',text:' · '+grant})),
    choice&&el('b',{class:'shop-advice',text:' · '+choice}),
    el('span',{class:'entry-balance',text:shop?' · 룬 '+runes+' / '+state.runes.slotLimit:
      ' · 룬 '+runes+'개 · '+state.economy.gold+' 골드'})
  ];
}
