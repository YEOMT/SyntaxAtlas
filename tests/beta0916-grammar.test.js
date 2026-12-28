import test from 'node:test';
import assert from 'node:assert/strict';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {createPractice} from '../src/engine/practiceSession.js';
import {attack} from './helpers/attack098.js';

const variants={
 find:[[
  'You found creating a game useful',
  'We find living in a small home important',
  'She finds solving the problems really hard',
  'He will find working with friends easy',
  'My friend found writing new stories a good idea',
 ],[
  'You find cleaning the room are',
  'We find solving a problem easy happy',
  'They find play a game important',
 ]],
 make:[[
  'The game made developing new skills possible',
  'His work makes helping people difficult',
  'They made solving this problem a goal',
  'She makes living with friends interesting',
  'We can make cleaning the room easy',
 ],[
  'I make writing story easy',
  'She makes making a plan is easy',
  'My friend makes solve this problem hard',
 ]],
 expect:[[
  'She expects seeing the teacher to help her',
  'He expected living with his friend to be interesting',
  'I expect working with them to take time',
  'We expect running in the park to be good',
  'They will expect cleaning the room to be difficult',
 ],[
  'He expects solving the problem to',
  'She expects making a plan to is easy',
  'We expect helping the teacher be useful',
 ]],
 want:[[
  'They wanted watching the game to be useful',
  'You want teaching children to be easy',
  'I want making a plan to help the students',
  'She wants working at school to be interesting',
  'He wants solving problems to take time',
 ],[
  'We want solving this problem to was difficult',
  'You want reading a story to',
  'They want helping him be easy',
 ]],
 see:[[
  'We saw working at school as a good idea',
  'He sees making a gift as a problem',
  'I see developing new skills as a goal',
  'She will see reading a story as a good plan',
  'They see helping the teacher as a duty',
 ],[
  'You see solving the problem as',
  'He see playing the game as a dream',
  'I see reading books as an hobby',
 ]]
};
const slots=['gerund','svoc','svoo'];
const events=r=>r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId.slice(5));
const grade=text=>{
 const snapshot=snapshotFromText(text,{registry});
 assert.ok(snapshot.orderedTokens.every(t=>t.cardDefId),text);
 return analyzeSentence(snapshot,registry);
};

for(const d of [1,2])for(const [lemma,[valid,invalid]] of Object.entries(variants)){
 test('0916 · '+lemma+' · independent activities, contexts and malformed complements D'+d,()=>{
  for(const text of valid){
   let original;
   for(const stage of [1,42])for(const runes of [[],slots,slots.toReversed()]){
    const r=attack(d,stage,text,{runes}),a=r.analysis;
    assert.equal(r.credit.grade,'FULL',text);
    assert.equal(a.mainFrameId,'frame.svoc',text);
    const main=a.clauses.find(c=>c.id===a.mainClauseId);
    const evidence=a.grammarHits.filter(h=>h.tag==='CLAUSE.GERUND');
    assert.deepEqual(evidence.map(h=>[h.scopeNodeId,h.function,h.validity]),[[main.objectNodeId,'OBJECT','VALID']],text);
    assert.ok(a.grammarHits.some(h=>h.tag==='FRAME.SVOC'&&h.scope==='MAIN_CLAUSE'),text);
    const oc=a.nodes.find(n=>n.id===main.objectComplementNodeId);
    assert.ok(oc.cardIds.length&&oc.cardIds.every(id=>!evidence[0].cardIds.includes(id)),text);
    const internal=a.clauses.find(c=>c.nodeId===main.objectNodeId);
    assert.equal(internal.verbCardId,evidence[0].headCardId);
    if(internal.objectNodeId)assert.ok(a.nodes.find(n=>n.id===internal.objectNodeId).cardIds.every(id=>evidence[0].cardIds.includes(id)));
    assert.deepEqual(events(r),runes.filter(id=>id!=='svoo'),text);
    const structure=[a.nodes,a.clauses,a.nonfinitePhrases];
    original??=structure;
    assert.deepEqual(structure,original,text);
   }
  }
  for(const text of invalid){
   const a=grade(text);
   const r=attack(d,1,text,{runes:slots,expectedZero:a.credit.grade==='ZERO'});
   assert.equal(r.analysis.credit.grade,a.credit.grade,text);
   assert.ok(['ZERO','MINOR'].includes(r.analysis.credit.grade),text);
   assert.ok(!events(r).includes('svoo'),text);
  }
 });
}

test('0916 · nested predicates cannot award a main-clause rune or license two objects in one gap',()=>{
 for(const text of [
  'I know that they expect solving a problem to be hard',
  'We like the teacher who finds making a plan easy',
  'I know when you find playing games difficult',
  'They want to make teaching children possible',
  'I know the story that he finished writing',
  'I know what he enjoys reading',
  'I like the game that she enjoys teaching me',
  'I like the story that she enjoys teaching a child',
  'I like the book that he enjoys giving me',
 ]){
  for(const [stage,runes] of [[1,slots],[42,slots.toReversed()],[42,[]]]){
   const r=attack(1,stage,text,{runes});
   assert.equal(r.credit.grade,'FULL',text);
   assert.equal(r.analysis.mainFrameId,'frame.svo',text);
   assert.deepEqual(events(r),runes.length?['gerund']:[],text);
  }
 }
 assert.notEqual(grade('He likes the game that she enjoys playing a game').credit.grade,'FULL');
});

test('0916 · one selected reading drives harbor shield, final power and learning history',()=>{
 for(const d of [1,2])for(const [text,frame,keys] of [
  ['She finds him a book','svoo',['svoo']],
  ['I make the children a book','svoo',['svoo']],
  ['I make children the teachers','svoc',['svoc']],
  ['We find reading a good book useful','svoc',['gerund','svoc']],
  ['They make helping people a habit','svoc',['gerund','svoc']],
 ]){
  const r=attack(d,7,text,{runes:slots});
  const row=learningRecord(r);
  assert.equal(r.credit.grade,'FULL',text);
  assert.equal(r.analysis.mainFrameId,'frame.'+frame,text);
  assert.equal(row.mainFrameId,r.analysis.mainFrameId);
  assert.equal(row.regionCount,frame==='svoo'?1:0);
  assert.equal(r.bossStateAfter.active,frame!=='svoo',text);
  assert.equal(r.finalPower,frame==='svoo'?r.preBossScore:Math.floor(r.preBossScore/(d===1?2:4)));
  assert.deepEqual(events(r),keys,text);
  assert.equal(createPractice(row).check().analysis.mainFrameId,row.mainFrameId);
 }
});

test('0916 · explicit homographs retain form-specific evidence across attack and practice',()=>{
 for(const d of [1,2])for(const kind of ['past','pp']){
  const formId='form.find.'+kind;
  for(const text of ['I have found working with children interesting','We have found teaching students useful']){
   const r=attack(d,1,text,{runes:slots,selections:{2:formId}});
   assert.equal(r.credit.grade,kind==='pp'?'FULL':'MINOR');
   assert.deepEqual(r.analysis.issues.map(i=>i.code),kind==='pp'?[]:['AUXILIARY_FORM_REQUIRED']);
   assert.equal(r.sentenceSnapshot.orderedTokens[2].selectionId,formId);
   assert.deepEqual(events(r),['gerund','svoc']);
   const retry=createPractice(learningRecord(r)).check();
   assert.equal(retry.analysis.credit.grade,r.credit.grade);
   const activity=r.analysis.grammarHits.find(h=>h.tag==='CLAUSE.GERUND');
   assert.equal(activity.function,'OBJECT');
   assert.deepEqual(activity.cardIds,r.sentenceSnapshot.orderedTokens.slice(3,-1).map(t=>t.cardInstanceId));
   assert.equal(r.analysis.mainFrameId,'frame.svoc');
  }
 }
 for(const selection of ['object','possessive']){
  const r=attack(1,1,'He remembers her playing the game',{runes:slots,selections:{2:'form.she.'+selection}});
  assert.equal(r.credit.grade,'FULL');
  assert.deepEqual(events(r),['gerund']);
 }
});

test('0916 · local feedback cannot invent missing main verbs or reward an incomplete construction',()=>{
 for(const text of ['He find writing stories hard','She makes solving problem easy','I enjoy he reading a story']){
  const r=attack(1,1,text,{runes:slots});
  assert.equal(r.credit.grade,'MINOR',text);
  assert.equal(r.analysis.issues.length,1);
  assert.equal(r.analysis.issues[0].cardIds.length,1);
  if(text.includes('enjoy'))assert.match(r.analysis.issues[0].messageKo,/him.*his/);
 }
 const a=grade('I find solving a problem is');
 assert.notEqual(a.credit.grade,'FULL');
 assert.ok(a.issues.some(i=>i.code==='MISSING_REQUIRED_COMPLEMENT'));
});

test('0916 · independently modified activities keep their attachment and full span',()=>{
 for(const [text,role,part] of [
  ['Quickly making a plan is important','SUBJECT','Quickly making a plan'],
  ['I remember thinking deeply','OBJECT','thinking deeply'],
  ['They made reading the story really interesting','OBJECT','reading the story'],
  ['She finds solving the problems really hard','OBJECT','solving the problems'],
  ['We found teaching children quickly useful','OBJECT','teaching children quickly'],
  ['My hobby is playing the game with my friends','SUBJECT_COMPLEMENT','playing the game with my friends'],
  ['He is good at helping a friend','PREPOSITION_OBJECT','helping a friend'],
  ['I am tired of my friend quickly reading a story','PREPOSITION_OBJECT','quickly reading a story'],
  ['I am tired of the children playing the game','PREPOSITION_OBJECT','playing the game']
 ]){
  const r=attack(1,1,text,{runes:slots});
  assert.equal(r.credit.grade,'FULL',text);
  const hits=r.analysis.grammarHits.filter(h=>h.tag==='CLAUSE.GERUND');
  assert.equal(hits.length,1);
  assert.equal(hits[0].function,role);
  const words=r.sentenceSnapshot.orderedTokens.filter(t=>hits[0].cardIds.includes(t.cardInstanceId));
  assert.equal(words.map(t=>t.surface).join(' ').toLowerCase(),part.toLowerCase());
 }
});

test('0916 · motion, progressive and participle readings remain distinct from objects',()=>{
 for(const text of ['I go running','He came running','I see him running','She pictures him running','She sees a running dog','I keep him working','I am reading a book']){
  const r=attack(2,1,text,{runes:['gerund','progressive']});
  assert.equal(r.credit.grade,'FULL',text);
  if(text==='I go running'||text==='He came running')assert.equal(r.analysis.nonfinitePhrases[0].function,text.startsWith('I ')?'ACTIVITY':'MANNER');
  assert.deepEqual(events(r),text.includes(' am ')?['progressive']:[],text);
 }
 for(const text of ['I become reading a book','He goes making a plan'])assert.notEqual(grade(text).credit.grade,'FULL',text);
});

test('0916 · concrete inner objects cannot masquerade as descriptions of an activity',()=>{
 for(const text of ['I find reading a book','We make carefully reading a story','She finds writing a book','They make giving a gift',
  'I find helping him','I find teaching a child','I find helping a friend','I find cleaning the room',
  'I find playing the game','We make helping a friend','I make teaching him','I find running me']){
  assert.notEqual(grade(text).credit.grade,'FULL',text);
 }
 for(const text of ['We find reading a good idea','He makes reading a story a habit','They find writing a good story useful']){
  assert.equal(grade(text).credit.grade,'FULL',text);
 }
});
