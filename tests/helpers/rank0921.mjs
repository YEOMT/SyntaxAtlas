import {compareScores,rankScores,publicScore} from '../../shared/unifiedHall.js';
export {canQueue} from '../../shared/unifiedHall.js';
const adapt=record=>({...record,clearedBattles:record.wins,bestDamage:record.power,starterDeckId:record.deck});
export const compare=(a,b)=>compareScores(adapt(a),adapt(b));
export const rank=records=>rankScores(records.map(adapt));
export const project=record=>publicScore(adapt(record));
