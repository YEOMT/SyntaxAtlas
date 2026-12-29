import {hasGrammar0917} from '../data/betaPolicy.js';
import {scoreHeatVisual} from './scoreHeat.js';

// Presentation starting values only. These never feed damage, boss rules or RNG.
export const IMPACT_THRESHOLDS=Object.freeze([100,300,600,1000,2000,5000]);
// Charge and travel retain their original thresholds. Contact uses a finer
// scale, but is gated by an actual hit (including a one-HP last blow).
export const CONTACT_THRESHOLDS=Object.freeze([100,300,600,1000,2000,3000,5000,10000]);
const tuning=[
 [0,24,30,.005,4,1],[1,25,40,.01,8,2],[2,40,50,.015,12,2],
 [3,55,60,.02,18,3],[4,70,70,.03,24,3],[6,90,85,.04,36,4],
 [7,96,90,.055,40,4],[8,110,100,.068,48,4],[8,110,110,.08,48,4],
];
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0?n:0;

/** Derive bounded decoration from a committed receipt; retain power vs HP loss separately. */
export function impactProfile(receipt,options={}){
 const power=nonnegative(receipt.finalPower),actualHpLoss=nonnegative(receipt.actualHpLoss);
 const maxHp=Math.max(1,nonnegative(receipt.visualBasis?.enemyMaxHp??receipt.visualBasis?.enemyBefore?.maxHp??receipt.enemyHpBefore));
 const tier=IMPACT_THRESHOLDS.filter(n=>power>=n).length;
 const [,,,,,layers]=tuning[tier];
 const grammar=['INCOMPLETE_SENTENCE','ACCURACY_ZERO'].includes(receipt.zeroReason);
 const protection=receipt.preventedDamage>0;
 const transition=!!(actualHpLoss&&receipt.killed&&['FINALE_SURFACE','FINALE_DEEP'].includes(receipt.bossStateBefore?.id));
 const surplus=actualHpLoss&&receipt.killed&&!transition?Math.min(1,Math.log2(1+nonnegative(receipt.overkill)/actualHpLoss)/3):0;
 const kind=!actualHpLoss?(grammar?'grammar':protection?'protected':'blocked'):receipt.killed?'kill':receipt.phaseBreak?'phase':'hit';
 const mobile=Boolean(options.mobile),short=Boolean(options.shortLandscape);
 const quiet=Boolean(options.effectsOff||options.reducedMotion),hit=actualHpLoss>0;
 const ratio=Math.min(1,actualHpLoss/maxHp);
 const bodyTier=hit?CONTACT_THRESHOLDS.filter(n=>power>=n).length:0;
 const quake=Math.max(0,bodyTier-5);
 const [baseShake,baseStop,flash,compression,particles]=tuning[bodyTier];
 const strong=hit&&(receipt.killed||receipt.phaseBreak||ratio>=.5||power>=600);
 // Retain the original hold length for archived replays. The visible
 // contact level is still derived from final power on every version.
 const recorded=receipt.sentenceSnapshot?.gradingPolicy;
 const hold=recorded&&!hasGrammar0917(recorded)
   ?[24,25,40,55,70,90,110][IMPACT_THRESHOLDS.filter(n=>actualHpLoss>=n).length]
   :baseStop;
 const stop=strong?Math.max(hold,Math.round(70+13*ratio)):hold;
 // Damage ratio remains a small, bounded contributor to recoil.
 const recoil=hit?Math.min(short||mobile?2:10,1+ratio*9):0;
 const drop=quiet||!quake?0:Math.min(mobile||short?4:12,[0,7,9,12][quake]);
 const shake=hit&&!quiet?Math.min(Math.max(baseShake,Math.round(ratio*5)),short?2:mobile?4:8):0;
 return Object.freeze({stageId:receipt.visualBasis?.enemyBefore?.stageId,bossId:receipt.bossStateBefore?.id,transition,surplus,power,actualHpLoss,maxHp,tier,bodyTier,kind,killed:hit&&Boolean(receipt.killed),
  phaseBreak:hit&&!receipt.killed&&Boolean(receipt.phaseBreak),overkill:nonnegative(receipt.overkill),
  damageRatio:ratio,quake,drop,recoil:quiet?0:recoil,shake,hitStop:hit&&!quiet?stop:0,
  flash:hit?flash:30,compression:quiet||!hit?0:compression+(.095-compression)*.8*ratio,
  particles:hit&&!quiet?Math.min(particles,short||options.lowBudget?12:mobile?24:48):0,layers:hit?layers:1,
  vibrationMs:hit&&!quiet?[0,0,8,12,16,20,24,30,40][bodyTier]:0,
  color:hit?scoreHeatVisual(power).color:grammar?'#ff956d':'#a9c8df',
  duckGain:strong?.53:1,
  settle:strong?730:hit?300:180,
 });
}
