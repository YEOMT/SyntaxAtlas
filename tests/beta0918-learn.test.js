import assert from 'node:assert/strict';
import test from 'node:test';
import {attack} from './helpers/attack098.js';
import {grading0917,gradingRegistry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {hasFrostCore} from '../src/ui/models.js';
import {resolveFrostCrystalLock} from '../src/engine/frostCrystalLock.js';

for(const difficulty of [1,2]){
 test('The committed gap offers one verified copy before checking · '+difficulty,()=>{
  const {resolution:r,controller:c}=attack(difficulty,1,'He needs friend.',{returnController:true});
  const record=learningRecord(r);
  const game=()=>[c.getState(),c.getProfile(),r,record];
  const before=structuredClone(game());
  const p=createPractice(record);
  const initial=p.offer;
  assert.equal(initial.word,'a');
  assert.equal(initial.at,2);
  assert.equal(p.result,null);
  assert.equal(p.edited,false);
  assert.equal(p.state.slots.length,3);
  const friend=p.state.slots[2].cardInstanceId;
  assert.ok(p.move(friend,1));
  assert.equal(p.offer,undefined);
  assert.ok(!p.addSupport(initial));
  assert.ok(p.undo());
  assert.ok(!p.addSupport(initial));
  assert.ok(p.addSupport());
  assert.equal(p.result,null);
  assert.ok(!p.addSupport());
  const extra=p.state.slots[2].cardInstanceId;
  assert.ok(p.setForm(extra,'form.a.an'));
  const retry=p.check().analysis;
  assert.equal(retry.credit.grade,'MINOR');
  assert.equal(retry.issues[0].code,'ARTICLE_FORM');
  assert.ok(p.remove(extra));
  assert.equal(p.check().offer,undefined);
  assert.ok(!p.addSupport());
  assert.ok(p.restore(extra,2));
  assert.ok(p.setForm(extra,'form.a.a'));
  assert.equal(p.check().analysis.credit.grade,'FULL');
  assert.ok(p.reset());
  assert.equal(p.result,null);
  assert.equal(p.state.bank.length,0);
  assert.equal(p.offer.word,'a');
  assert.deepEqual(game(),before);

  assert.ok(!createPractice({...record,practiceContext:{support:[]}}).offer);
  assert.ok(!createPractice({...record,credit:{examples:['He needs an apple.']}}).offer);
  const invalid=structuredClone(record);
  invalid.issues[0].gap=0;
  invalid.credit.examples=['A he needs friend.'];
  assert.ok(!createPractice(invalid).offer);
  const be=createPractice(learningRecord(attack(difficulty,1,'I be nice.')));
  assert.ok(!be.offer);
  assert.ok(be.setForm(be.state.slots[1].cardInstanceId,'form.be.am'));
  assert.equal(be.check().analysis.credit.grade,'FULL');
 });

 test('The actual governing auxiliary and explicit past form determine feedback · '+difficulty,()=>{
  for(const [sentence,i,lemma,aux] of [
   ['She has made homes.',2,'make','has'],
   ['He has liked music.',2,'like','has'],
   ['She has really wanted a book.',3,'want','has'],
   ['We have really read books.',3,'read','have'],
   ['They have really made homes.',3,'make','have'],
   ['My friend had made a gift.',3,'make','had']
  ]){
   const use=kind=>attack(difficulty,1,sentence,{selections:{[i]:'form.'+lemma+'.'+kind},runes:['presentPerfect','moonstone']});
   const wrong=use('past'),right=use('pp');
   const pulses=r=>r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId);
   assert.equal(wrong.credit.grade,'MINOR',sentence);
   assert.ok(wrong.finalPower>0,sentence);
   const issue=wrong.analysis.issues[0];
   assert.deepEqual(issue.cardIds,[wrong.sentenceSnapshot.orderedTokens[i].cardInstanceId],sentence);
   assert.equal(issue.position,i);
   assert.ok(issue.messageKo.includes(aux+' 뒤'),issue.messageKo);
   assert.match(issue.messageKo,/과거형.*철자는 같아요.*과거분사/);
   assert.deepEqual(pulses(wrong),[]);
   assert.equal(right.credit.grade,'FULL',sentence);
   assert.ok(right.analysis.verbPhrases.some(v=>v.auxiliaries.some(a=>a.role==='PERFECT')),sentence);
   assert.deepEqual(pulses(right),aux==='had'?[]:['rune.presentPerfect'],sentence);
   const record=learningRecord(wrong);
   const p=createPractice(record);
   assert.ok(!p.offer);
   assert.ok(p.setForm(p.state.slots[i].cardInstanceId,'form.'+lemma+'.pp'));
   assert.equal(p.check().analysis.credit.grade,'FULL');
   assert.equal(record.sentenceSnapshot.orderedTokens[i].selectionId,'form.'+lemma+'.past');
  }
 });
}

test('An unlocked legacy homograph is still eligible for perfect aspect',()=>{
 const s=snapshotFromText('She has made homes.',{registry:grading0917});
 assert.ok(!s.orderedTokens[2].fixedTense);
 for(const registry of [grading0917,gradingRegistry]){
  const a=analyzeSentence(s,registry);
  assert.equal(a.credit.grade,'FULL');
  assert.ok(a.grammarHits.some(h=>h.tag==='TIME.PERFECT'));
 }
});

test('Frozen copies are marked by battle and source, never by shared spelling',()=>{
 const enemy={id:'deer',hp:1,bossMechanic:{id:'FROST_CRYSTAL_LOCK',crystalsMax:4,crystalsRemaining:1,
  brokenCount:3,brokenCardIds:['a','b','c'],totalPreventedDamage:0,appliedAttackIds:[]}};
 const base={battleId:enemy.id,cardDefId:'card.twice',crystalBearing:true,supportOnly:false,source:'MIRROR_RESCUE'};
 const temporaryCardMeta={rescue:base,normal:{...base,source:'MIRROR_SNOWFIELD'},wrongBattle:{...base,battleId:'last'},
  wrongCard:{...base,cardDefId:'card.enough'},other:{...base,source:'BOSS_SUPPORT'},helper:{...base,supportOnly:true},
  plain:{...base,crystalBearing:false}};
 for(const id of [...Object.keys(temporaryCardMeta),'permanent']){
  const card={instanceId:id,cardDefId:'card.twice'};
  const marked=['rescue','normal'].includes(id);
  assert.equal(hasFrostCore(card,{enemyState:enemy,temporaryCardMeta}),marked,id);
  const trial=(power,affected=[])=>resolveFrostCrystalLock({
   status:'VALID_WITH_ISSUES',credit:{policy:gradingRegistry.gradingPolicy},
   coverage:{consumedCardIds:[id],issueAffectedCardIds:affected}
  },power,enemy,{attackId:'probe',temporaryCardMeta,submittedCards:[card,card]});
  const hit=trial(100);
  assert.equal(hit.brokenCrystalCount,Number(marked));
  assert.equal(hit.actualHpLoss,Number(marked));
  assert.equal(hit.preventedDamage,marked?0:100);
  assert.equal(hit.overkill,marked?99:0);
  assert.equal(trial(100,[id]).brokenCrystalCount,0);
  assert.equal(trial(0).brokenCrystalCount,0);
  const replay=resolveFrostCrystalLock({status:'VALID',coverage:{consumedCardIds:[id]}},100,
   {...enemy,hp:hit.enemyHpAfter,bossMechanic:hit.bossStateAfter},
   {attackId:'probe',temporaryCardMeta,submittedCards:[card]});
  assert.equal(replay.replayed,true);
  assert.equal(replay.brokenCrystalCount,0);
  assert.equal(replay.actualHpLoss,0);
 }
});
