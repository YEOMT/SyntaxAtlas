// Use QA/flow from the previous package. Only issue the recorded commands.
// Compare the same input on each difficulty, without editing HP, piles or RNG.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {start,send,resume} from './helpers/starter096.js';

const flow=process.argv[2]??'../beta0916-spec/LEGACY/QA/flow';
const out=process.argv[3]??'.local-validation/beta0917';
mkdirSync(out,{recursive:true});
for(const difficulty of [1,2]){
 const c=start('traveler',{difficulty,seed:'school-7'});
 const s=c.getState();
 const commands=JSON.parse(readFileSync(flow+'/school-7-'+difficulty+'.json','utf8').replaceAll('__RUN__',s.runId));
 const references=JSON.parse(readFileSync(flow+'/reference-'+difficulty+'.json','utf8'));
 let power=0,loss=0,count=0,best=0,moonstone=0,peak=0;
 const changes=[];
 for(const cmd of commands){
  const result=send(c,cmd.type,cmd);
  if(cmd.type==='SUBMIT'){
   const r=result.resolution;
   assert.equal(r.sentenceSnapshot.gradingPolicy,'grading.0921.v1');
   const [battle,prior,hp,killed]=references[count++];
   assert.equal(r.killed,killed);
   assert.equal(r.actualHpLoss,hp);
   const events=r.scoreTimeline.filter(e=>e.sourceId==='rune.moonstone');
   if(r.finalPower!==prior){
    assert.ok(events.length);
    changes.push({battle,prior,power:r.finalPower,hp,events:events.map(e=>[e.before,e.operand,e.after,e.highlightCardIds.map(id=>
     r.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===id).surface)])});
   }
   moonstone+=events.length;
   if(r.finalPower>best){peak=count;best=r.finalPower;}
   power+=r.finalPower;loss+=hp;
   assert.equal(c.dispatch({type:'SUBMIT'}).ok,false);
  }
  if(cmd.type==='FINISH_PRESENTATION'){
   const state=c.getState();
   if(state.progress.battleNumber===14||state.progress.battleNumber===15)
    assert.equal(state.combat.commaUnlocked,state.progress.battleNumber===15);
   assert.equal(state.stats.attacks,count);
   assert.equal(state.stats.bestAttack,best);
   assert.equal(state.stats.totalPower,power);
   assert.equal(state.stats.totalActualDamage,loss);
   assert.equal(c.dispatch(cmd).ok,false);
   assert.deepEqual(c.getState(),state);
   if(state.combat?.enemyState?.hp===0&&state.status!=='CONTENT_COMPLETE')resume(c);
  }
 }
 const final=c.getState();
 assert.equal(final.status,'CONTENT_COMPLETE');
 assert.equal(final.finale.bestAttackSnapshot.finalPower,best);
 assert.ok(final.finale.bestAttackSnapshot.sentenceText);
 assert.equal(count,references.length);
 assert.deepEqual(final.finale.phaseClearReceipts.map(r=>r.battleNumber),[48,49,50]);
 console.log(JSON.stringify({difficulty,count,peak,best,power,loss,moonstone,changes}));
 writeFileSync(out+'/clear'+difficulty+'.json',JSON.stringify(final));
}

// Separately assigned physical cards. Keep the real three-slot limit.
for(const difficulty of [1,2]){
 for(const pair of [['roseQuartz','pinkDiamond'],['gerund','unrealPresent']]){
  for(const runes of [['moonstone',...pair],pair.slice().reverse().concat('moonstone')]){
   const r=attack(difficulty,17,'Seeing a smiling child, I enjoy reading good books.',{runes});
   assert.equal(r.analysis.credit.grade,'FULL');
   const events=r.scoreTimeline.filter(e=>e.sourceType==='RUNE');
   assert.deepEqual(events.map(e=>e.runeInstanceId),runes.flatMap(id=>id==='moonstone'?[id,id]:[id]));
   assert.deepEqual(r.runeEvidence['rune.pinkDiamond'].families,['gerund','participleAdjunct']);
   assert.deepEqual(events.filter(e=>e.sourceId==='rune.moonstone').map(e=>e.highlightCardIds),[['fixture.0'],['fixture.2']]);
  }
 }
}
console.log('PASS 8 mixed loadouts');
