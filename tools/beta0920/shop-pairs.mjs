// Branch at a naturally reached store *before* seeing the next battle.
// Supply the game's existing school-7-{1,2}.json command fixtures, not saves.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {travel} from './trip.mjs';
const {start,send}=await import(pathToFileURL(resolve('tests/helpers/starter096.js')));
const {RunController}=await import(pathToFileURL(resolve('src/game/runController.js')));
const [flow,out]=process.argv.slice(2);
mkdirSync(out,{recursive:true});
for(const difficulty of [1,2]){
  const plan={deck:'traveler',difficulty,seed:'school-7',vocabularyMode:'BEGINNER',style:'S4'};
  const c=start(plan.deck,plan),id=c.getState().runId;
  const commands=JSON.parse(readFileSync(join(flow,'school-7-'+difficulty+'.json'),'utf8').replaceAll('__RUN__',id));
  const visits=[],replay=[];
  let currentBattle;
  let current;
  for(const cmd of commands){
    if(['SHOP_SERVICE','SHOP_BUY','LEAVE_SHOP'].includes(cmd.type)){
      if(!current) {
        const s=c.getState();
        assert.equal(s.status,'SHOP');
        current={shopId:s.shop.shopId,profile:c.getProfile(),entry:s,purchases:[]};
      }
      if(cmd.type!=='LEAVE_SHOP')current.purchases.push(cmd);
      else {
        const n=[3,12,22,32,42,47][visits.length];
        const pair={n,difficulty,entryGold:current.entry.economy.gold,
          stock:current.entry.shop.inventory.map(i=>[i.cardDefId??i.runeId,i.price]),
          purchases:current.purchases.map(i=>i.serviceKind??i.type)};
        // Keep the orders in the recorded visit, or skip the entire visit.
        // Both branches resume the same snapshot then use the same public S4 policy.
        for(const take of [false,true]){
          const controller=new RunController({profile:structuredClone(current.profile)});
          send(controller,'RESUME_RUN',{state:structuredClone(current.entry)});
          assert.deepEqual(controller.getState(),current.entry);
          if(take)for(const buy of current.purchases)send(controller,buy.type,buy);
          const exitGold=controller.getState().economy.gold;
          send(controller,cmd.type,cmd);
          const run=travel(plan,0,{controller,until:n+2});
          assert.notEqual(run.status,'STOP',run.error);
          assert.equal(run.battles[0].n,n+1);
          pair[take?'buy':'pass']={exitGold,run};
        }
        visits.push(pair);
        console.log(difficulty,n,pair.purchases,pair.buy.run.status,pair.pass.run.status);
        current=null;
      }
    }
    // Keep a separate 50-battle series for this recorded route; never add
    // a replay to the survival denominator of the prospective 200.
    if(cmd.type==='SUBMIT') {
      const s=c.getState(),n=s.progress.battleNumber;
      if(n!==currentBattle?.n){
        currentBattle={n,startHP:s.combat.enemyState.hpMax??s.combat.enemyState.maxHp,attacks:[],startGold:s.economy.gold};
        replay.push(currentBattle);
      }
      const r=send(c,cmd.type,cmd).resolution;
      currentBattle.attacks.push({turn:s.combat.turnIndex,words:r.wordEvidence?.ids.length??0,goal:r.scoreTimeline.some(e=>e.phase==='REGION'),pre:r.preRuneScore,post:r.postRuneScore,region:r.postRegionScore,power:r.finalPower,damage:r.actualHpLoss,overkill:r.overkill,killed:r.killed});
      currentBattle.remaining=s.combat.turnsRemaining-1;
    } else send(c,cmd.type,cmd);
  }
  assert.equal(c.getState().status,'CONTENT_COMPLETE');
  assert.equal(visits.length,6);
  assert.equal(replay.length,50);
  writeFileSync(join(out,'route-'+difficulty+'.json'),JSON.stringify({replay,gold:c.getState().economy.gold}));
  writeFileSync(join(out,'shop-pairs-'+difficulty+'.json'),JSON.stringify(visits));
}
