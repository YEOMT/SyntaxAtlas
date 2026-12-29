import {RUNE_MAX_LEVEL} from '../data/runes.js';
import {shopRuneQuote} from '../game/shopRuneUpgrades.js';

/** A priced quote can still be inspected when the balance is short. */
export function upgradeOffers(state){
 const service=state.shop.services.RUNE_UPGRADE;
 const quotes=service?state.runes.orderedInstanceIds.map(id=>shopRuneQuote(state,id)):[];
 const eligible=quotes.filter(q=>q.price&&(!q.blocked||q.blocked.endsWith('골드 부족')));
 if(!eligible.length){
  const summary=!quotes.length?'보유 룬 없음':quotes.every(q=>q.rune?.level===RUNE_MAX_LEVEL)?'모두 최고 레벨':'이번 상점 강화 완료';
  return {quotes,summary,available:false};
 }
 const listed=eligible.filter(q=>q.item&&!q.blocked).length;
 const direct=eligible.some(q=>!q.item);
 const counts=[(direct||service.used)&&'자유 강화 '+(service.used?0:1)+'회',listed>0&&'매물 강화 '+listed+'개 가능'];
 const lowest=Math.min(...eligible.map(q=>q.price));
 const cost=(!direct&&!listed?'매물 강화 ':'')+lowest+'골드'+(eligible.some(q=>q.price>lowest)?'부터':'');
 const short=lowest-state.economy.gold;
 return {quotes,available:true,summary:[...counts,cost,short>0&&short+'골드 부족'].filter(Boolean).join(' · ')};
}
