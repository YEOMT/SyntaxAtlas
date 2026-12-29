// node tools/beta0920/compare.mjs OLD NEW OUTPUT [SHOP_PAIR_FOLDER]
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {builds} from './student.mjs';
const [before,after,out,paired]=process.argv.slice(2);
mkdirSync(out,{recursive:true});
const norm=data=>JSON.stringify(data).replaceAll(/run\.[a-f0-9-]{36}/gi,'__RUN__');
const read=(dir,id)=>JSON.parse(readFileSync(join(dir,id+'.json'),'utf8'));
const csv=(name,headers,rows)=>{
  const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"';
  writeFileSync(join(out,'journeys-'+name+'.csv'),[headers,...rows].map(row=>row.map(quote).join(',')).join('\n')+'\n');
};
const core=Array.from({length:200},(_,i)=>String(i+1).padStart(3,'0'));
const extras=[...Object.keys(builds).flatMap(id=>[id+'-0',id+'-1']),'first','STANDARD','ADVANCED','FREE','holdout1','holdout2'];
const rows=[...core,...extras].map(id=>{
  const pre=read(before,id),post=read(after,id);
  assert.deepEqual(pre.plan,post.plan);
  assert.equal(pre.policy,post.policy);
  let i=0;
  while(i<pre.commands.length&&norm(pre.commands[i])===norm(post.commands[i]))i++;
  const same=i===pre.commands.length&&i===post.commands.length;
  const attacks=r=>r.battles.flatMap(b=>b.attacks.map(a=>[b.n,a]));
  const old=attacks(pre),now=attacks(post);
  let j=0;
  while(j<old.length&&norm(old[j])===norm(now[j]))j++;
  const equal=j===old.length&&j===now.length;
  if(!same||!equal)console.log('change',id,i+1,pre.commands[i],post.commands[i],old[j],now[j]);
  return {id,pre,post,firstDiff:same?'':i+1,attackDiff:equal?'':j+1};
});
const sum=v=>v.reduce((a,b)=>a+b,0);
const num=n=>Math.round(100*n)/100;
const mean=a=>a.length?num(sum(a)/a.length):'';
function stats(a){
  if(!a.length)return [0,'','','',''];
  const sorted=[...a].sort((a,b)=>a-b),n=a.length;
  return [n,mean(a),mean([sorted[Math.floor((n-1)/2)],sorted[Math.floor(n/2)]]),
    n>=10?sorted[Math.ceil(n*.9)-1]:'',sorted.at(-1)];
}
const diff=['n','mean','median','p90','max'];
const count=(a,p)=>a.filter(p).length;
const runStats=r=>[r.status,r.reached,r.attacks,r.maxPower,r.commands.length,
  sum(r.battles.map(b=>b.prepares)),sum(r.battles.map(b=>b.exchanges.length)),
  r.shops.length,sum(r.shops.map(s=>s.gold-s.balance)),r.gold];
const fields=['stop','battle','attacks','peak','commands','prepares','exchanges','shops','spent','gold'];
csv('paired',['case','deck','difficulty','style','seed','vocabulary','firstDifferentCommand','firstDifferentAttack',
  ...fields.map(k=>'before_'+k),...fields.map(k=>'after_'+k)],rows.map(({id,pre,post,firstDiff,attackDiff})=>
  [id,post.plan.deck,post.plan.difficulty,post.plan.style,post.plan.seed,post.plan.vocabularyMode,firstDiff,attackDiff,...runStats(pre),...runStats(post)]));
const main=rows.slice(0,200);
const all=main.map(x=>x.post);
const battles=all.flatMap(r=>r.battles);
const hits=battles.flatMap(b=>b.attacks);
const slots=list=>list.flatMap(b=>b.gear.map((name,i)=>({name,level:b.levels[i],attacks:b.attacks})));
const byGroup=[],groups=['traveler','herald','editor','collector','storyteller','S1','S2','S3','S4','S5'];
const curve=[],runes=[],shops=[],utility=[];
const ranges={early:[1,12],middle:[13,27],late:[28,47],final:[48,50]};
for(const phase of ['pre','post']) {
  const cohort=main.map(r=>r[phase]);
  for(const difficulty of [1,2]) {
    const subset=cohort.filter(r=>r.plan.difficulty===difficulty);
    for(const group of groups) {
      const runs=subset.filter(r=>[r.plan.style,r.plan.deck].includes(group));
      const fights=runs.flatMap(r=>r.battles),attacks=fights.flatMap(b=>b.attacks);
      byGroup.push([phase,difficulty,group,...stats(runs.map(r=>r.reached)),
        mean(runs.map(r=>r.battles[0].firstFull).filter(Boolean)),mean(attacks.map(a=>a.count)),mean(attacks.map(a=>a.power)),
        count(attacks,a=>a.goal),count(attacks,a=>a.count<=4),count(attacks,a=>a.count>=10),
        count(attacks,a=>a.count>=15),count(attacks,a=>a.count===24),
        sum(fights.map(b=>b.exchanges.length)),sum(fights.map(b=>b.prepares)),sum(fights.map(b=>b.ops.length)),
        count(fights,b=>b.n===7),count(fights,b=>b.n===17),count(fights,b=>b.n===37),attacks.length]);
    }
    for(const deck of groups.slice(0,5)) {
      const trips=subset.filter(r=>r.plan.deck===deck);
      const fights=trips.flatMap(r=>r.battles),ops=fights.flatMap(b=>b.ops);
      const wearing=id=>fights.filter(b=>b.gear.includes(id));
      const supply=ops.filter(o=>o.key==='operation.supply');
      const extraDraw=wearing('malachite');
      const extraSize=wearing('handSize');
      const extraExchanges=wearing('discards');
      const extraTurns=wearing('taaffeite');
      utility.push([phase,difficulty,deck,fights.length,wearing('openingHand').length,
        sum(wearing('openingHand').map(b=>b.opening.length-6)),extraDraw.length,
        sum(extraDraw.map(b=>b.prepareDraw??0)),extraSize.length,
        count(extraSize,b=>b.ops.some(o=>o.after>10)),extraExchanges.length,
        sum(extraExchanges.map(b=>Math.max(0,b.exchanges.length-(['herald','editor'].includes(deck)?3:4)))),
        extraTurns.length,sum(extraTurns.map(b=>Math.max(0,b.rules.turnLimit-b.remaining-6))),
        supply.length,sum(supply.map(o=>o.after-o.before)),count(ops,o=>o.key==='operation.retrieve'),
        count(ops,o=>o.key==='operation.exchange'),count(ops,o=>o.key==='operation.exchange'&&o.turn===1),
        count(fights.flatMap(b=>b.attacks),a=>a.text.split(' ').some(w=>w==='and'||w==='because')),
        count(trips,r=>!r.battles.at(-1).gear.includes('short')),count(trips,r=>!r.battles.at(-1).gear.includes('openingHand')),
        sum(fights.map(b=>b.rules.discardActions-b.exchanges.length)),sum(fights.map(b=>b.remaining))]);
    }
    for(let n=1;n<=50;n++) {
      const fights=subset.flatMap(r=>r.battles.filter(b=>b.n===n));
      const attacks=fights.flatMap(b=>b.attacks);
      const losses=subset.filter(r=>r.reached===n&&r.status==='DEFEAT');
      const exhausted=count(losses,r=>r.commands.at(-1).type==='PREPARE'&&r.actions.at(-1)?.reason==='search exhausted');
      curve.push([phase,difficulty,n,fights.length,losses.length,exhausted,losses.length-exhausted,
        mean(fights.map(b=>b.remaining)),mean(fights.map(b=>b.rules.turnLimit-b.remaining)),count(attacks,a=>a.goal),
        count(attacks,a=>a.boss?.length),count(attacks,a=>a.phaseBreak),...stats(attacks.map(a=>a.power)),
        sum(attacks.map(a=>a.loss)),sum(attacks.map(a=>a.overkill)),sum(attacks.map(a=>a.afterTurn-a.hpAfter)),
        mean(attacks.map(a=>a.count)),mean(attacks.map(a=>a.pre)),mean(attacks.map(a=>a.post)),mean(attacks.map(a=>a.region))]);
    }
    for(const n of [3,12,22,32,42,47]) {
      const visits=subset.flatMap(r=>r.shops.filter(s=>s.n===n));
      const decisions=visits.flatMap(s=>s.decisions),items=visits.flatMap(s=>s.shown);
      const times=reason=>count(decisions,d=>d.reason===reason);
      shops.push([phase,difficulty,n,visits.length,mean(visits.map(s=>s.gold)),mean(visits.map(s=>s.balance)),
        items.length,count(items,i=>i.canPay),count(items,i=>i.duplicate),count(visits,s=>s.balance===s.gold),
        times('preferred rune'),times('preferred card'),times('upgrade'),times('polish'),times('thin deck'),
        times('no affordable stock'),times('off strategy'),sum(visits.map(s=>s.gold-s.balance))]);
    }
  }
  for(const [band,[lo,hi]] of Object.entries(ranges)){
    const fights=cohort.flatMap(r=>r.battles.filter(b=>b.n>=lo&&b.n<=hi));
    const equipped=slots(fights);
    for(const name of [...new Set(equipped.map(x=>x.name))].sort()){
      const samples=equipped.filter(x=>x.name===name),a=samples.flatMap(x=>x.attacks);
      runes.push([phase,band,name,samples.length,a.length,count(a,x=>x.events.includes(name)),sum(a.map(x=>count(x.events,e=>e===name)))]);
    }
  }
}
csv('decks',['period','difficulty','deckOrStyle',...diff.map(k=>'reach_'+k),'firstFullCommands','words','power','goals','to4','from10','from15','at24','exchanges','prepare','operations','reach7','reach17','reach37','attacks'],byGroup);
csv('curve',['period','difficulty','battle','reached','losses','lastSearchExhausted','otherLoss','remaining','turnCost','goalHits','bossFeedback','cores',...diff.map(k=>'power_'+k),'damage','overkill','recovery','words','meanPreRune','meanAfterRune','meanAfterRegion'],curve);
csv('utility',['period','difficulty','deck','battles','openingBattles','openingAbove6','malachiteBattles','bonusCardsFromPrepareOnly','handSizeBattles','operationAfterAbove10Battles','extraExchangeBattles','extraExchangesUsed','extraTurnBattles','extraTurnsUsed','supplyUses','supplyNet','retrieveUses','exchangeCardUses','turn1ExchangeCardUses','attacksWithAndOrBecause','runsEndWithoutAmber','runsEndWithoutGoldRune','unusedExchanges','unusedTurns'],utility);
csv('runes',['period','band','rune','equippedBattles','attacks','triggeringAttacks','events'],runes);
csv('shops',['period','difficulty','afterBoss','visits','entryGold','exitGold','inventory','affordable','duplicateRune','noSpend','newRune','cards','upgrade','polish','remove','noAffordableStockAtExit','unpreferredAtExit','totalSpent'],shops);
const buildRows=[];
for(const {pre,post} of rows.filter(x=>x.post.plan.build)) {
  for(const [phase,r] of [['pre',pre],['post',post]]) {
    const {build,deck}=r.plan,[primary,secondary]=builds[build];
    const screens=[...r.rewards,...r.shops].sort((a,b)=>a.n-b.n);
    const related=(s,type)=>s.shown.filter(x=>x.relevant&&x.id.startsWith(type+'.'));
    const pool=screens.flatMap(s=>related(s,'rune'));
    const picked=screens.flatMap(s=>s.decisions.filter(d=>d.item&&s.shown.some(i=>i.relevant&&i.id===d.item)));
    const equipped=r.battles.filter(b=>primary.some(x=>b.gear.includes(x))&&
      (secondary.length?secondary.some(x=>b.gear.includes(x)):b.ops.length));
    const simultaneous=sum(equipped.map(b=>count(b.attacks,a=>{
      const active=x=>a.events.includes(x)||['handSize','malachite','openingHand','discards','taaffeite'].includes(x)&&b.gear.includes(x);
      return primary.some(active)&&(secondary.length?secondary.some(active):b.ops.some(o=>o.turn<=a.turn));
    })));
    buildRows.push([phase,build,deck,r.reached,screens.find(s=>related(s,'card').length)?.n,
      screens.find(s=>related(s,'rune').length)?.n,pool.length,count(pool,x=>x.canPay),
      count(picked,d=>d.item.startsWith('rune.')),count(picked,d=>d.item.startsWith('card.')),
      equipped[0]?.n,equipped.length,simultaneous,
      sum(r.battles.flatMap(b=>b.attacks.map(a=>count(a.events,e=>primary.includes(e)||secondary.includes(e))))),
      sum(r.shops.map(s=>s.gold-s.balance))]);
  }
}
csv('builds',['period','build','deck','reach','firstCardOffer','firstRuneOffer','runeOffers','affordableRunes','relatedRuneActionsInclUpgrades','relatedCards','formedAt','equippedBattles','attacksWithPairOrUtilityAndPriorOp','scoreEvents','spent'],buildRows);
if(paired) {
  const shopRows=[],route=[];
  for(const difficulty of [1,2]) {
    const {replay,gold}=read(paired,'route-'+difficulty);
    for(const b of replay)route.push([difficulty,b.n,b.startHP,b.startGold,b.remaining,b.attacks.length,count(b.attacks,a=>a.goal),
      ...['words','pre','post','region','power','damage','overkill'].map(k=>sum(b.attacks.map(a=>a[k]))),b.n===50?gold:'']);
    for(const pair of read(paired,'shop-pairs-'+difficulty)){
      for(const side of ['buy','pass']){
        const {run,exitGold}=pair[side];
        const a=run.battles.flatMap(b=>b.attacks);
        shopRows.push([difficulty,pair.n,side,pair.entryGold,exitGold,pair.stock.filter(([,price])=>price<=pair.entryGold).length,
          pair.stock.map(([id,price])=>id+'@'+price).join('/'),side==='buy'?pair.purchases.join('/'):'',
          run.status,run.reached,a.length,count(a,x=>x.killed),sum(a.map(x=>x.power)),sum(a.map(x=>x.loss)),run.gold]);
      }
    }
  }
  csv('route',['difficulty','battle','startHP','gold','remaining','attacks','goals','words','preRune','postRune','region','power','damage','overkill','endGold'],route);
  csv('pairs',['difficulty','afterBoss','branch','entryGold','exitGold','affordable','stock','transactions','status','reached','attacks','kills','power','damage','gold'],shopRows);
}
console.log('comparison',{commandsChanged:count(rows,r=>r.firstDiff),attacksChanged:count(rows,r=>r.attackDiff),
  stopped:rows.filter(r=>r.pre.status==='STOP'||r.post.status==='STOP').map(r=>r.id),
  main:all.length,cleared:count(all,r=>r.status==='CONTENT_COMPLETE'),defeated:count(all,r=>r.status==='DEFEAT'),
  reached:stats(all.map(x=>x.reached)),battles:battles.length,attacks:hits.length,
  grades:Object.groupBy([...new Set(hits.map(a=>a.grade))],g=>count(hits,a=>a.grade===g)),
  power:stats(hits.map(a=>a.power)),words:stats(hits.map(a=>a.count))});
if(rows.some(r=>r.pre.status==='STOP'||r.post.status==='STOP'))process.exitCode=1;
