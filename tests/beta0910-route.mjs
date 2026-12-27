// Branch actual traveler checkpoints through ordinary controller commands.
// No selected cards, hands, run history, difficulty, HP or streams are written.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RunController} from '../src/game/runController.js';
import {submissionRegistry} from '../src/data/language/index.js';
import {snapshotFromText} from '../src/engine/grammar/index.js';
import {send,resume,use} from './helpers/starter096.js';
const root=process.env.SB_TRIP_DIR??'.local-validation/beta0910/natural';

const pairs=new Map([
 [7,['They likes gifts.','I make him food.']],
 [12,['The dogs goes.','I was kind.']],
 [17,['He go.','I am happy and they need gifts.']],
 [37,['Children is happy.','Dogs that went saw gifts I had.']],
 [42,['You will goes.','I see that he is kind.']],
 [47,['He are kind.','Having money, they would go.']]
]);
function perform(c,text,next){
 const reg=submissionRegistry(c.getState());
 const snap=snapshotFromText(text,{registry:reg});
 const {orderedTokens:tokens,punctuation}=snap;
 for(const t of tokens)assert.ok(t.selectionId,t.surface);
 for(let step=0;step<16;step++){
  const s=c.getState(),b=s.combat,free=[...b.handIds],def=id=>s.cardInstances[id].cardDefId;
  const cards=[];
  for(const t of tokens){
   const i=free.findIndex(id=>def(id)===t.cardDefId);
   if(i>=0)cards.push(free.splice(i,1)[0]);
  }
  if(cards.length===tokens.length){
   for(const [i,cardId] of cards.entries()){
    send(c,'ADD_CARD',{cardId});
    send(c,'SET_FORM',{cardId,formId:tokens[i].selectionId});
    if(punctuation[0]?.gapIndex===i+1)send(c,'SET_COMMA',{afterCardInstanceId:cardId});
   }
   const {resolution:r}=send(c,'SUBMIT');
   assert.deepEqual(r.sentenceSnapshot.orderedTokens.map(t=>t.cardInstanceId),cards);
   assert.deepEqual(r.sentenceSnapshot.orderedTokens.map(t=>t.selectionId),tokens.map(t=>t.selectionId));
   send(c,'FINISH_PRESENTATION',{attackId:r.attackId});
   resume(c);
   return r;
  }
  const supply=free.find(id=>def(id)==='card.operation.supply');
  if(supply&&b.handIds.length<b.rulesSnapshot.handLimit){
   use(c,supply);
  }else if(b.handIds.length<=b.rulesSnapshot.handLimit-2&&b.turnsRemaining>=4){
   send(c,'PREPARE',{confirmed:true});
  }else if(b.exchangesRemaining&&free.length){
   const need=next?snapshotFromText(next,{registry:reg}).orderedTokens.map(t=>t.cardDefId):[];
   const discard=free.filter(id=>{
    const i=need.indexOf(def(id));
    if(i<0)return true;
    need.splice(i,1);
    return false;
   });
   send(c,'EXCHANGE',{cardIds:discard.length?discard:free});
  }else throw Error('No route to '+text+' from '+b.handIds.map(def).join(' ')+' remaining '+b.turnsRemaining+' exchange '+b.exchangesRemaining);
 }
 throw Error('Too many draws');
}


function verify(n,wrong,correct){
 assert.equal(wrong.analysis.credit.grade,'MINOR');
 assert.deepEqual(wrong.analysis.issues.map(i=>i.code),[n===42?'AUXILIARY_FORM_REQUIRED':'SUBJECT_VERB_AGREEMENT']);
 assert.equal(correct.analysis.credit.grade,'FULL');
 assert.ok(correct.actualHpLoss>0);
 assert.notEqual(wrong.attackId,correct.attackId);
 assert.equal(wrong.battleId,correct.battleId);
 const before=wrong.bossStateAfter,after=correct.bossStateAfter;
 if(n===7||n===17){
  assert.equal(before.active,true);
  assert.equal(after.active,false);
  if(n===7)assert.equal(correct.analysis.mainFrameId,'frame.svoo');
  else assert.equal(correct.runeEvidence['rune.clauseLink'].count,2);
 }else if(n===12){
  assert.equal(wrong.actualHpLoss,0);
  assert.equal(before.activePhase,0);
  assert.equal(correct.phaseId,'PAST');
 }else if(n===37){
  assert.equal(before.unlocked,false);
  assert.equal(after.unlocked,true);
  assert.deepEqual(correct.analysis.relativeClauses.map(r=>r.relativeRole),['SUBJECT','OBJECT']);
 }else if(n===42){
  assert.equal(wrong.turnEndReceipt.suppressed,false);
  assert.equal(correct.turnEndReceipt.suppressed,true);
 }else if(n===47){
  for(const key of ['PARTICIPIAL','COUNTERFACTUAL']){
   assert.ok(!before.threads[key]);
   assert.equal(after.threads[key].attackId,correct.attackId);
  }
 }
}

const read=name=>JSON.parse(readFileSync(root+'/'+name+'.json','utf8'));
for(const d of [1,2]){
 const name='traveler'+d,run=read(name);
 assert.deepEqual(run.results.filter(r=>r.killed).map(r=>r.n),Array.from({length:50},(_,i)=>i+1));
 assert.deepEqual(run.shops,['stage.02','stage.04','stage.06','stage.08','stage.10','stage.final']);
 assert.equal(run.log.at(-1),'end 50 CONTENT_COMPLETE');
 console.log(name,run.seed,run.results.length,'attacks',run.results.flatMap(r=>r.runes).length,'rune events');
 for(const [n,[first,second]] of pairs){
  const {profile,state}=read(name+'-'+n);
  assert.equal(state.config.difficulty,d);
  assert.equal(state.config.seed,run.seed);
  assert.equal(state.progress.battleNumber,n);
  assert.equal(state.combat.turnIndex,1);
  const c=new RunController({profile});
  send(c,'RESUME_RUN',{state});
  assert.deepEqual(c.getState(),state);
  const wrong=perform(c,first,second);
  const correct=perform(c,second);
  verify(n,wrong,correct);
  console.log(d,n,...[wrong,correct].map(r=>r.analysis.credit.grade+' '+r.finalPower+'/'+r.actualHpLoss));
 }
}
