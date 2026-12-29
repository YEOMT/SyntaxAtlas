import { meaningfulComboEvent } from './comboFeel.js';
import { hasGrammar0910,hasGrammar0917 } from '../data/betaPolicy.js';

export const SCORE_BEAT_MS = 295;
export const RUNE_TRAVEL_MS = 150;
const scale = [0, 2, 4, 5, 7, 9, 11, 12];

function classify(event) {
  if (event.after < event.before) return 'LOSS';
  if (event.after === event.before || ['SET', 'CLAMP_ZERO', 'FINAL'].includes(event.operation)) return 'NEUTRAL';
  if (event.phase === 'CARD_BASE') return 'CARD';
  if (event.phase === 'REGION') return 'REGION';
  return meaningfulComboEvent(event) ? event.operation : 'NEUTRAL';
}

// Unscaled lengths. A neutral receipt still reaches the log callback but only
// a real boss transition (such as breaking a veil) needs a reading beat.
function scoreBeat(event,runeIndex) {
  if (event.phase === 'BOSS') return event.after < event.before ? 480 : 360;
  if (event.before === event.after) return 0;
  if (event.phase === 'CARD_BASE') return 244;
  if (event.phase === 'COMPLETE_BONUS') return 280;
  if (event.phase === 'MAIN_FRAME') return 320;
  if (event.sourceType === 'RUNE') return runeIndex===1 ? 320 : 360;
  if (event.after < event.before) return 480;
  return SCORE_BEAT_MS;
}

/** Read the committed receipt once. No changes to its IDs, scores, RNG or ordering. */
export function buildScoreCrescendoPlan({scoreTimeline,sentenceSnapshot}) {
  const rhythm=hasGrammar0910(sentenceSnapshot?.gradingPolicy);
  const seen = new Set();
  let bonusCount = 0, runeIndex = 0;
  const events = scoreTimeline.map((event, eventIndex) => {
    const displayEventKey = event.eventId ? 'id:' + event.eventId : 'index:' + eventIndex;
    const duplicate = seen.has(displayEventKey);
    seen.add(displayEventKey);
    const pierce = rhythm && event.phase==='RESISTANCE' && event.breakthrough==='PIERCE' && event.before>event.after;
    const cueKind = duplicate ? 'NEUTRAL' : pierce ? 'PIERCE' : classify(event);
    const bonus = cueKind === 'ADD' || cueKind === 'MULTIPLY';
    if (bonus) bonusCount++;
    if(!duplicate && event.sourceType==='RUNE' && event.after>event.before)runeIndex++;
    return {eventIndex, displayEventKey, duplicate, cueKind, bonusOrdinal: bonusCount, bonus,
      baseDurationMs: duplicate ? 0 : scoreBeat(event,runeIndex)};
  });

  // Count consecutive additions and explicitly repeated multipliers. A skipped
  // duplicate neither contributes a beat nor interrupts the visible chain.
  if(rhythm){
    let chain,instance;
    for(const cue of events){
      if(cue.duplicate)continue;
      const e=scoreTimeline[cue.eventIndex];
      const repeated=hasGrammar0917(sentenceSnapshot?.gradingPolicy)&&e.runeCount>1&&
        e.sourceId==='rune.moonstone'&&cue.cueKind==='MULTIPLY';
      const id=e.sourceType==='RUNE'&&(cue.cueKind==='ADD'||repeated)&&e.runeInstanceId;
      if(!id||id!==instance)chain={length:0};
      instance=id;
      if(!id)continue;
      chain.length++;
      if(chain.length>1)cue.baseDurationMs=chain.length===2?260:chain.length===3?220:200;
      cue.chain=chain;
      cue.ordinal=chain.length;
    }
  }
  return events.map(({bonus, chain, ordinal, ...cue}) => {
    const {cueKind, bonusOrdinal, eventIndex} = cue;
    const slot = bonusCount <= scale.length ? bonusOrdinal - 1
      : Math.round((bonusOrdinal - 1) * (scale.length - 1) / (bonusCount - 1));
    const pitched = bonus || cueKind === 'REGION';
    const pitchSlot = pitched && bonusOrdinal ? slot : null;
    const leadHz = pitchSlot === null ? null : 440 * 2 ** (scale[pitchSlot] / 12);
    const progress = bonusOrdinal ? slot / (scale.length - 1) : 0;
    const pulsePeak = cueKind === 'MULTIPLY' ? 1.10 + .06 * progress
      : cueKind === 'ADD' ? 1.07 + .02 * progress
      : cueKind === 'CARD' ? 1.035 : cueKind === 'REGION' ? 1.05 : 1;
    return {...cue, ...(chain?.length>1&&{repeatIndex:ordinal,repeatTotal:chain.length}),
      bonus, bonusCount, isLastBonus: bonus && bonusOrdinal === bonusCount, pitchSlot, leadHz, pulsePeak};
  });
}
