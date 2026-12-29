import assert from 'node:assert/strict';
import test,{after} from 'node:test';
import { writeFileSync } from 'node:fs';
import { gradingRegistry as registry } from '../src/data/language/index.js';
import { snapshotFromText } from '../src/engine/grammar/index.js';
import { runesForVersion } from '../src/data/runes.js';
import { runeDescription, runeUpgrade, runeValue } from '../src/ui/models.js';
import { drawNextTurn } from '../src/game/turnResources.js';
import { attack } from './helpers/attack098.js';
import { start, resume, send } from './helpers/starter096.js';

// Independent numeric oracle from Runes_27.csv. Multipliers are integer
// percentages. Never infer an expected score from the runtime definition.
const contracts = {
 short: [140,180,240], sv: [160,220,280], svc: [160,220,280], svo: [160,220,280],
 perfectSentence: [30,60,110], adverbs: [15,35,80], polished: [5,8,12],
 openingHand: [2,3,4], handSize: [2,3,4], discards: [1,2,3],
 svoo: [170,240,360], longSentence: [[180,240],[220,280],[260,320]],
 past: [30,50,70], progressive: [30,50,70], svoc: [170,240,360],
 presentPerfect: [160,210,270], clauseLink: [[150,180,210],[200,230,260],[250,280,310]],
 infinitive: [145,210,290], gerund: [165,190,225], passive: [190,255,320],
 relative: [210,280,360], unrealPresent: [200,270,350], taaffeite: [1,1,2],
 malachite: [1,2,3], roseQuartz: [12,28,60],
 moonstone: [[130,110,150],[150,115,190],[170,120,235]],
 pinkDiamond: [[150,200,250],[190,245,295],[240,300,350]]
};
const utility = {openingHand:'initialHand', handSize:'handLimit', discards:'discardActions',
 taaffeite:'turnLimit', malachite:'turnDraw'};
const add = new Set(['adverbs','perfectSentence','polished','past','progressive','roseQuartz']);
const names = runesForVersion(start('traveler').getState());
const events = r => r.scoreTimeline.filter(e=>e.phase==='RUNES');
const ids = r => events(r).map(e=>e.sourceId.slice(5));
const levels = [1,2,3];

test('0920 · 27 current definitions and all three catalogue, offer and upgrade levels agree',()=>{
 const run=start('traveler').getState();
 assert.equal(names.length,27);
 assert.deepEqual(new Set(names.map(n=>n.id.slice(5))),new Set(Object.keys(contracts)));
 for (const d of names) for(const lv of levels) {
  const key=d.id.slice(5), plus=add.has(key)||!!utility[key];
  assert.equal(d.group==='UTILITY',!!utility[key],key);
  assert.equal(d.operation==='MULTIPLY_SCORE',!plus,key);
  const contract=contracts[key][lv-1];
  const value=runeValue(d,lv,run);
  const expected=[contract].flat().map(x=>plus?x:x/100);
  if(key==='taaffeite'&&lv>1) expected.push(1);
  assert.deepEqual([...value.matchAll(/[×+](\d+\.?\d*)/g)].map(m=>Number(m[1])),expected,key);
  assert.ok(runeDescription(d,lv,run).includes(d.soloValues?value.split(' · 단독')[0]:value));
  if(lv>1) assert.ok(runeUpgrade(d,lv-1,lv,run).endsWith(value));
 }
});

// The first row for each rune is the representative for its marginal
// contribution. Tiers are listed once per expected effect, not per tag.
const examples=[
 ['short','I read a book.','I read a good book.'],
 ['sv','I smile when she reads books.','I read books when she smiles.'],
 ['svc','I am happy when you smile.','I smile when you are happy.'],
 ['svo','She likes books when I smile.','She smiles when I like books.'],
 ['svoo','I give you the book that helps me.','I read the book that she gave me.'],
 ['svoc','He finds the book that I gave him useful.','He gave me the book that I find useful.'],
 ['perfectSentence','They enjoy reading.','She enjoy reading.',{offGrade:'MINOR'}],
 ['adverbs','She really works very hard.','A dream makes really books.',{indices:[1,3,4],offGrade:'MINOR'}],
 ['roseQuartz','The kind teacher reads a good book.','He works hard.',{indices:[1,5]}],
 ['polished','I help you.','I help you.',{polish:[1,0,2],indices:[0,2]}],
 ['longSentence','I read a good book.','I read a book.'],
 ['past','She wrote the story.','I have written the story.'],
 ['progressive','I have been reading books.','Reading books is good.'],
 ['presentPerfect','They have seen him.','They had seen him.'],
 ['clauseLink','He works and I smile.','He likes books and games.'],
 ['infinitive','She wants to work.','She goes to school.'],
 ['gerund','She enjoys reading.','She is reading.'],
 ['passive','The story was written by him.','I see the story written by him.'],
 ['relative','I know the school where you work.','I know where you work.'],
 ['unrealPresent','I had seen him.','I see the smiling child.'],
 ['moonstone','The smiling child reading a story written by him runs.','I have been reading.',
  {tiers:[0,0,1],indices:[1,3,6]}],
 ['pinkDiamond','I want to be helped by you.','She has seen the book.',
  {selections:{4:'form.help.pp'},families:['passive','infinitive']}]
];

function assign(text,keys,level,{polish=[],selections={},battle=1,difficulty=1}={}){
 return attack(difficulty,battle,text,{runes:keys,selections,inspectEdit(c){
  for(const key of keys)c._state.runes.instances[key].level=level;
  polish.forEach((value,i)=>{c._state.cardInstances['fixture.'+i].polishLevel=value;});
 }});
}

function verify(r,key,lv,{indices,tiers=indices?.map(()=>0)??[0],families,grade='FULL'}={}){
 const value=contracts[key][lv-1];
 assert.equal(r.credit.grade,grade,key+' '+r.analysis.issues.map(i=>i.code));
 assert.deepEqual(ids(r),tiers.map(()=>key),key);
 let sum=r.preRuneScore;
 for(const [i,event] of events(r).entries()){
  const n=Array.isArray(value)?value[tiers[i]]:value;
  assert.equal(event.runeLevel,lv);
  assert.equal(event.before,sum);
  assert.equal(event.operation,add.has(key)?'ADD':'MULTIPLY');
  if(add.has(key))assert.equal(event.operand,n);
  else assert.equal(event.operand.num*100,n*event.operand.den);
  sum=add.has(key)?sum+n:Math.floor(sum*n/100);
  assert.equal(event.after,sum);
  assert.ok(event.evidenceRefs.length,key);
  const highlights=event.highlightCardIds;
  assert.ok(highlights.length&&highlights.every(id=>r.wordEvidence.ids.includes(id)),key);
  assert.equal(new Set(highlights).size,highlights.length,key);
  if(indices)assert.deepEqual(highlights,['fixture.'+indices[i]]);
  if(families)assert.deepEqual(event.runeFamilies,families);
 }
 assert.equal(r.postRuneScore,sum);
 assert.equal(r.finalPower,r.actualHpLoss+r.overkill);
 return sum;
}

const report=new Map();
for(const [key,on,off,opt={}] of examples)test('0920 · '+key+' · trigger, non-trigger and contribution at Lv.1–3',()=>{
 const base=assign(on,[],1,opt), values=[];
 assert.equal(base.preRuneScore,base.postRuneScore);
 for(const lv of levels){
  const r=assign(on,[key],lv,opt);
  assert.equal(base.preRuneScore,r.preRuneScore);
  values.push(verify(r,key,lv,opt)-base.postRuneScore);
  const inactive=assign(off,[key],lv);
  assert.equal(inactive.credit.grade,opt.offGrade??'FULL',off);
  assert.deepEqual(ids(inactive),[],off);
  assert.equal(inactive.preRuneScore,inactive.postRuneScore);
 }
 report.set(key,[on,off,base.preRuneScore,...values]);
});

for(const lv of levels)test('0920 · additional tiers and roles Lv.'+lv,()=>{
 const check=(text,key,opt={})=>verify(assign(text,[key],lv,opt),key,lv,opt);
 check('I read a book and she reads a book.','longSentence');
 check('I read a book and she reads a good book.','longSentence',{tiers:[1]});
 const long='I know that the kind teacher who works at the school has written a very good book that my friends and I really like.';
 check(long,'longSentence',{tiers:[1]});
 check('I know whether you like books and where you live.','clauseLink',{tiers:[1]});
 check('I go and you work and he runs and she smiles.','clauseLink',{tiers:[2]});
 check('I know that the teacher who reads has seen you.','pinkDiamond',
  {tiers:[1],families:['perfect','relative','nominal']});
 for(const [vp,gerund] of [['runs',[]],['likes running',['gerund']]]){
  check('I know that she has been helped by the student who '+vp+'.','pinkDiamond',
   {selections:{6:'form.help.pp'},tiers:[2],families:['perfect','passive',...gerund,'relative','nominal']});
 }
 check('Seeing you, I smile.','moonstone',{battle:17,tiers:[2],indices:[0]});
 const excluded=assign('A dream makes really books.',['short','longSentence','polished'],lv,{polish:[1,0,0,2,0]});
 assert.equal(excluded.cardScoringSnapshot.length,5);
 assert.equal(excluded.wordEvidence.ids.length,4);
 verify(excluded,'polished',lv,{indices:[0],grade:'MINOR'});
 const punct=assign('Seeing you, I smile.',['short','longSentence','moonstone'],lv,{battle:17});
 assert.equal(punct.sentenceSnapshot.punctuation.length,1);
 assert.deepEqual(ids(punct),['short','moonstone']);
 const mixed=assign('I am happy and she are kind.',['roseQuartz','clauseLink','perfectSentence'],lv);
 assert.deepEqual(ids(mixed),['roseQuartz','clauseLink']);
 assert.deepEqual(events(mixed)[0].highlightCardIds,['fixture.2']);
 const repeated=assign('She is very very happy.',['adverbs','roseQuartz'],lv);
 assert.deepEqual(ids(repeated),['adverbs','adverbs','roseQuartz']);
 assert.deepEqual(events(repeated).flatMap(e=>e.highlightCardIds),['fixture.2','fixture.3','fixture.4']);
});

test('0920 · structure and supply are independent in the first encounter',()=>{
 for(const [text,kit,expected,selections] of [
  ['I have to go.',['infinitive','presentPerfect','unrealPresent'],[]],
  ['I have been reading books.',['progressive','presentPerfect','moonstone'],['progressive','presentPerfect']],
  ['I have read the book that you have written.',['presentPerfect','relative','pinkDiamond'],['presentPerfect','relative','pinkDiamond'],{2:'form.read.pp'}],
  ['I will have finished the book when he comes.',['presentPerfect','unrealPresent','past'],[],{3:'form.finish.pp'}],
  ['He makes me a book.',['svoo','svoc','svo'],['svoo']],
  ['He makes me happy.',['svoo','svoc','svo'],['svoc']],
  ['The game we made was good.',['relative','clauseLink','svc'],['relative','svc']],
  ['I know where you work.',['relative','clauseLink','svo'],['clauseLink','svo']],
 ]){
  const r=assign(text,kit,2,{selections});
  assert.equal(r.credit.grade,'FULL',text);
  assert.deepEqual(ids(r),expected,text);
  assert.ok(!r.scoreTimeline.some(e=>e.phase==='REGION'&&e.sourceId!=='stage.01'));
  assert.equal(r.sentenceSnapshot.punctuation.length,0);
 }
});

test('0920 · G19 replay preserves floors, order and the finalized score after reordering',()=>{
 const kit=['roseQuartz','gerund','svoc'];
 for(const [order,expected] of [[kit,[375,843,3034]],[kit.toReversed(),[1134,2551,2611]]]){
  const {controller:c,resolution:r}=attack(1,1,'I find reading books useful.',{
   runes:kit,returnController:true,inspectEdit(c){
    send(c,'REORDER_RUNES',{instanceIds:order});
    resume(c);
   }
  });
  assert.equal(r.preRuneScore,315);
  assert.deepEqual(ids(r),order);
  assert.deepEqual(events(r).map(e=>e.after),expected);
  send(c,'REORDER_RUNES',{instanceIds:order.toReversed()});
  resume(c);
  assert.deepEqual(c.getState().stats.history[0],r);
 }
});

function equipped(kit,level){
 const c=start('traveler',{vocabularyMode:'FREE'});
 const {runes}=c._state;
 runes.orderedInstanceIds=[...kit];
 runes.instances=Object.fromEntries(kit.map(k=>[k,{instanceId:k,runeId:'rune.'+k,level}]));
 send(c,'START_BATTLE');
 return c;
}

for(const [key,field] of Object.entries(utility))test('0920 · '+key+' · real commands and capped resources',()=>{
 const initial=equipped([],1).getState().combat.rulesSnapshot[field],deltas=[];
 for(const lv of levels){
  const effect=contracts[key][lv-1],kit=[key,'sv'];
  const c=equipped(kit,lv);
  const {combat,rng}=c.getState();
  const {rulesSnapshot:rules}=combat;
  assert.equal(rules[field],initial+effect);
  deltas.push(rules[field]-initial);
  assert.equal(combat.handIds.length,rules.initialHand);
  assert.equal(combat.exchangesRemaining,rules.discardActions);
  assert.equal(combat.turnsRemaining,rules.turnLimit);
  send(c,'REORDER_RUNES',{instanceIds:kit.toReversed()});
  resume(c);
  assert.deepEqual(c.getState().combat.rulesSnapshot,rules);
  assert.deepEqual(c.getState().rng,rng);
  if(key==='discards'){
   for(let count=rules.discardActions;count>0;count--){
    send(c,'EXCHANGE',{cardIds:c.getState().combat.handIds.slice(0,1)});
    assert.equal(c.getState().combat.exchangesRemaining,count-1);
   }
   const before=c.getState();
   assert.equal(c.dispatch({type:'EXCHANGE',cardIds:before.combat.handIds.slice(0,1)}).ok,false);
   assert.deepEqual(c.getState(),before);
  }else if(key==='taaffeite'){
   assert.equal(rules.taaffeiteVictoryGold,lv===1?0:1);
   const s=c.getState();
   // Assign only the physical hand of a lethal action, without changing HP,
   // earned rewards, turn count, bonus gold or the victory path.
   const {orderedTokens}=snapshotFromText('I find reading books useful.',{registry});
   const cards=orderedTokens.map(({selectionId,cardDefId},i)=>{
    const cardId=s.combat.handIds[i];
    s.cardInstances[cardId].cardDefId=cardDefId;
    return {cardId,formId:selectionId};
   });
   c._state=s;
   for(const card of cards){
    send(c,'ADD_CARD',{cardId:card.cardId});
    send(c,'SET_FORM',card);
   }
   const {resolution:r}=send(c,'SUBMIT');
   assert.deepEqual(ids(r),[]);
   assert.equal(r.killed,true);
   send(c,'FINISH_PRESENTATION',{attackId:r.attackId});
   const after=c.getState(),v=after.combat.victorySummary;
   assert.equal(v.paidRemaining,initial-1);
   assert.equal(v.turnBonusGold,initial-1);
   assert.equal(v.totalGold,v.baseGold+v.turnBonusGold+(lv>=2?1:0));
   assert.equal(after.economy.gold-s.economy.gold,v.totalGold);
   assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok,false);
   assert.deepEqual(c.getState(),after);
   continue;
  }else {
   // A full hand earns no deferred draw, and empty piles supply zero cards.
   const empty={rulesSnapshot:rules,handIds:[],drawIds:[],discardIds:[]};
   assert.deepEqual(drawNextTurn(empty,c.getState().version,rng.deck),{ids:[],bonus:[]});
   if(key==='malachite'){
    for(const cardId of combat.handIds.slice(0,3))send(c,'ADD_CARD',{cardId});
    assert.equal(send(c,'PREPARE').bonusDrawIds.length,effect);
   }
   for(let i=0;i<3&&c.getState().combat.handIds.length<rules.handLimit;i++)send(c,'PREPARE');
   assert.equal(c.getState().combat.handIds.length,rules.handLimit);
   const full=c.getState();
   assert.deepEqual(send(c,'PREPARE').bonusDrawIds,[]);
   assert.deepEqual(c.getState().combat.handIds,full.combat.handIds);
   assert.deepEqual(c.getState().combat.drawIds,full.combat.drawIds);
  }
  assert.deepEqual(ids(assign('I run.',[key],lv)),[]);
 }
 report.set(key,[field,'전투 시작 이전 기본값',initial,...deltas]);
});


test('0920 · invalid conditional result cannot turn hypothetical morphology into a Fossil bonus',()=>{
 const kit=['past','unrealPresent','pinkDiamond'];
 for(const [i,[text,index,verb]] of [
  ['If I had seen you, I would have helped you.',8,'help'],
  ['If we had known you, we would have visited you.',8,'visit'],
  ['He could have finished the book if he had seen it.',3,'finish']
 ].entries()){
  const act=suffix=>assign(text,kit,3,{battle:47,difficulty:i===1?2:1,selections:{[index]:'form.'+verb+'.'+suffix}});
  const broken=act('past'),complete=act('pp');
  assert.equal(broken.credit.grade,'MINOR');
  assert.equal(complete.credit.grade,'FULL');
  assert.ok(broken.finalPower<complete.finalPower,text);
  for(const r of [broken,complete]){
   assert.deepEqual(ids(r),['unrealPresent']);
   const [e]=events(r);
   const source=r.analysis.grammarHits.find(h=>h.id===e.evidenceRefs[0]);
   const valid=r===complete;
   assert.equal(source.tag,valid?'CORRIDOR.UNREAL_PAST':'CORRIDOR.PAST_PERFECT');
   assert.equal(source.validity,'VALID');
   assert.deepEqual(r.runeEvidence['rune.pinkDiamond'].families,[valid?'unreal':'perfect']);
   assert.deepEqual(r.bossEffects[0].unlockedThreads,valid?['COUNTERFACTUAL']:[]);
   assert.equal(r.bossEffects[0].bypassed,valid);
  }
 }
 // An independent temporal clause still counts even when the main clause
 // chooses the wrong "finished". Conversely the main perfect needs its PP.
 for(const suffix of ['past','pp']){
  const r=assign('I had finished the book when she came.',kit,3,
   {battle:47,selections:{2:'form.finish.'+suffix}});
  assert.deepEqual(ids(r),suffix==='pp'?['past','unrealPresent']:['past']);
  assert.ok(events(r)[0].highlightCardIds.includes('fixture.7'));
  assert.deepEqual(r.bossEffects[0].unlockedThreads,[]);
 }
});

test('0920 · operation and comma tools cannot extend word-based rune counts',()=>{
 const c=start('editor');
 send(c,'START_BATTLE');
 const before=c.getState();
 const cardId=before.combat.handIds.find(id=>before.cardInstances[id].cardDefId==='card.operation.exchange');
 assert.ok(cardId);
 assert.equal(c.dispatch({type:'ADD_CARD',cardId}).ok,false);
 assert.deepEqual(c.getState(),before);
 assert.equal(c.dispatch({type:'SET_COMMA',afterCardInstanceId:cardId}).ok,false);
 assert.deepEqual(c.getState(),before);
});

after(()=>{
 if(!process.env.SA_RUNE_MATRIX)return;
 assert.equal(report.size,27);
 const rows=names.map(d=>[d.id,d.nameKo,d.rarity,...report.get(d.id.slice(5))]);
 writeFileSync(process.env.SA_RUNE_MATRIX,
  ['ID,이름,등급,대표 조건,대조군,기본값,Lv.1 증가량,Lv.2 증가량,Lv.3 증가량',
   ...rows.map(row=>row.map(v=>JSON.stringify(v)).join(','))].join('\n')+'\n');
});
