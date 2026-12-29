import test from 'node:test';
import assert from 'node:assert/strict';
import {getEncounter} from '../src/data/stages.js';
import {BOSS_POLICY} from '../src/data/bossPolicy.js';
import {battleLearningGuide} from '../src/data/battleLearningGuide.js';
import {describeBoss} from '../src/ui/bossGuideModel.js';
import {targetGrammarModel} from '../src/ui/targetGrammar.js';
import {resolveDualRelativeSeal} from '../src/engine/dualRelativeSeal.js';
import {skyShieldEvent,skyShieldReleaseHits} from '../src/engine/skyShield.js';
import {choose} from './helpers/grammar0244.js';

const run=(stageId,difficulty,bossPolicy=BOSS_POLICY)=>{
 const config={difficulty,bossPolicy},version='0.14.0';
 const enemyState=getEncounter(stageId,4,version,undefined,config);
 return {version,config,status:'BATTLE',combat:{enemyState},progress:{stageId,roundIndex:4,battleNumber:enemyState.battleNumber}};
};
const lesson=(s,preview=false)=>battleLearningGuide(s,{preview}).strategy;
const boss=s=>describeBoss(s.combat.enemyState,{run:s});
function material(text){
 const {analysis,snapshot}=choose(text);
 return {analysis,cards:snapshot.orderedTokens.map(t=>({instanceId:t.cardInstanceId,cardDefId:t.cardDefId}))};
}
for(const difficulty of [1,2]){
 test('Library guide explains both the prevention condition and turn healing, D'+difficulty,()=>{
  const s=run('stage.09',difficulty);
  const rules=boss(s).sections[0].paragraphs;
  assert.ok(rules.some(rule=>rule.includes('성공하면 그 턴의 회복을 막습니다')));
  assert.ok(rules.some(rule=>rule.includes('다른 공격을 하거나 턴을 넘기면 최대 '+s.combat.enemyState.bossMechanic.healPerTurnEnd)));
 });
 test('Frost guide distinguishes the live lock count from example damage, D'+difficulty,()=>{
  const s=run('stage.06',difficulty),enemy=s.combat.enemyState;
  const remaining='빙결핵 '+enemy.bossMechanic.crystalsRemaining+'개 남음';
  assert.ok(boss(s).statusLines.includes(remaining));
  assert.ok(boss(s).sections[0].paragraphs.includes(remaining));
  assert.ok(!describeBoss(enemy,{run:s,preview:true}).sections[0].paragraphs.includes(remaining));
 });
 test('0.9.19 shield instructions agree with word vs clause coordination, D'+difficulty,()=>{
  const s=run('stage.04',difficulty),m=s.combat.enemyState.bossMechanic;
  const expected=difficulty===1?'연결어 카드 한 장을 바르게 쓰거나 두 절을 이으세요.':'인정되는 두 절을 연결하세요.';
  assert.equal(lesson(s,true),expected);
  assert.equal(boss(s).strategy,expected);
  const target=targetGrammarModel(s);
  assert.match(target.topics[target.index].instruction,/두 개 이상의 절/);
  for(const [text,clauses] of [['I like cats and dogs',false],['I run because I am happy',true]]){
   const {analysis,cards}=material(text),hits=skyShieldReleaseHits(analysis,cards);
   assert.equal(hits.length>0,clauses);
   const result=skyShieldEvent(analysis,200,m,hits,cards);
   assert.equal(result.bossStateAfter.active,difficulty===2&&!clauses);
   if(clauses)s.combat.enemyState.bossMechanic=result.bossStateAfter;
  }
  assert.match(boss(s).strategy,/자유롭게/);
 });
 test('0.9.19 dual seal progress follows submitted roles, D'+difficulty,()=>{
  for(const reverse of [false,true]){
   const s=run('stage.08',difficulty),enemy=s.combat.enemyState;
   const expected=difficulty===1?'이번 전투에서 주격·목적격 관계절을 한 번씩 쓰세요. 서로 다른 턴에 나눠도 돼요.':'한 문장 안에 주격·목적격 관계절을 모두 넣으세요.';
   assert.equal(lesson(s,true),expected);
   assert.equal(boss(s).strategy,expected);
   const fire=(text,attackId)=>{
    const {analysis,cards}=material(text);
    const result=resolveDualRelativeSeal(analysis,1,enemy,{attackId,submittedCards:cards});
    enemy.bossMechanic=result.bossStateAfter;
    return result;
   };
   const parts=['I see a child who runs','I like a book you made'];
   if(reverse)parts.reverse();
   fire(parts[0],'one');
   assert.equal(boss(s).strategy,lesson(s));
   if(difficulty===1)assert.match(lesson(s),reverse?/목적격.*완료.*주격/:/주격.*완료.*목적격/);
   else assert.equal(lesson(s),expected);
   fire(parts[1],'two');
   assert.equal(enemy.bossMechanic.unlocked,difficulty===1);
   if(difficulty===2)fire('A child who runs likes a book I made','three');
   assert.ok(enemy.bossMechanic.unlocked);
   assert.match(boss(s).strategy,/자유롭게/);
   assert.equal(boss(s).examples.length,0);
   assert.equal(lesson(s,true),expected);
  }
 });
}
test('0.9.19 pre-policy saves and committed mechanics take precedence over UI difficulty',()=>{
 const legacy=run('stage.08',1,'boss.095.v1');
 legacy.config.difficulty=2;
 assert.match(lesson(legacy),/서로 다른 턴/);
 assert.match(lesson(legacy,true),/한 문장/);
 delete legacy.config.bossPolicy;
 assert.match(lesson(legacy,true),/한 문장/);
});
