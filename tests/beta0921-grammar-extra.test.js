// Independent variants separate from the supplied acceptance inputs.
// Every card has an instance ID and fixed form, including repeated cards.
import assert from 'node:assert/strict';
import test from 'node:test';
import {writeFileSync} from 'node:fs';
import {grading0920,gradingRegistry,makeToken} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {attack} from './helpers/attack098.js';

const groups=[
 ['if',[
   ['Had they known me, they could have helped my friend.',7,'help'],
   ['If you had seen us, you would have visited our school.',8,'visit'],
   ['I could have wanted a book if the teacher had smiled.',3,'want',{10:'form.smile.pp'}],
   ['If my teacher had seen the game, she would have enjoyed it.',10,'enjoy'],
   ['If we had known the answer, we could have really helped them.',10,'help'],
   ['If she had known that I was happy, she would have smiled.',11,'smile']
 ]],
 ['what',[
   ['What he wanted to do was play the game.'],
   ['What I need to do is watch a game.'],
   ['What my friend has to do is visit me.'],
   ['What they want to do is help their teacher.'],
   ['What we want to do is make him happy.'],
   ['What I have to do is to read my books.'],
   ['What my friend want to do is write stories.',false],
   ['What he needs to do is helps us.',false],
   ['What I need to do is solve.',false],
   ['What we want to do is make happy him.',false],
   ['What we want is play a game.',false],
   ['What the child has to do is help he.',false]
 ]],
 ['motion',[
   ['She comes home very happy.'],
   ['He runs home looking happy.'],
   ['They will come home reading books.'],
   ['My teacher went home feeling very sad.'],
   ['The students ran home smiling.'],
   ['We came home making a plan.'],
   ['He come home smiling.',false],
   ['The students ran school smiling.',false],
   ['He went home feeling the.',false],
   ['I came home solving.',false],
   ['He was home solves the problem.',false],
   ['My teacher went home smiling a book.',false]
 ]],
 ['imperative',[
   ['Read my story.','read'],
   ['Come to my school.','come'],
   ['Run to the teacher.','run'],
   ['Read the new book.','read'],
   ['Become a good student.','become'],
   ['Read my friend a book.','read'],
   ['Become the.',false],
   ['Read a.',false],
   ['Come him.',false],
   ['Run the my.',false]
 ]]
];

function grade(registry,text,forms){
 const s=snapshotFromText(text,{registry});
 s.orderedTokens=s.orderedTokens.map((t,i)=>{
  assert.ok(t.selectionId&&t.cardDefId,text);
  const selected=makeToken(t.cardInstanceId,t.cardDefId,forms[i]??t.selectionId,i,registry,true);
  assert.equal(t.surface,selected.surface);
  return selected;
 });
 const a=analyzeSentence(s,registry);
 assert.ok(a.credit,text+' '+a.status);
 return a;
}

const results=[];
for(const [group,rows] of groups)test('0921 · fixed physical variants · '+group,()=>{
 const check=(text,target,forms={})=>{
  const old=grade(grading0920,text,forms);
  const a=grade(gradingRegistry,text,forms);
  if(target==='NOT_FULL')assert.notEqual(a.credit.grade,'FULL',text);
  else assert.equal(a.credit.grade,target,text);
  if(target==='FULL')assert.deepEqual(a.issues,[],text);
  else assert.ok(a.issues.length,text);
  if(group==='what')assert.doesNotMatch(a.issues.map(i=>i.messageKo).join(' '),/현재분사|과거분사/,text);
  results.push([group,text,JSON.stringify(forms),target,old.credit.grade,a.credit.grade,
   a.issues.map(i=>i.code).join('+')]);
  return a;
 };
 for(const [text,slot,verb,common] of rows){
  if(group==='if'){
   const options={runes:['unrealPresent','clauseLink','pinkDiamond']};
   const [bad,good]=['past','pp'].map((form,i)=>{
    const selections={...common,[slot]:'form.'+verb+'.'+form};
    const a=check(text,i?'FULL':'MINOR',selections);
    assert.equal(a.grammarHits.some(h=>h.tag==='CORRIDOR.UNREAL_PAST'),!!i);
    const r=attack(2,47,text,{...options,selections});
    assert.equal(r.analysis.credit.grade,a.credit.grade);
    assert.equal(r.bossEffects.some(e=>e.unlockedThreads?.length),!!i);
    return r;
   });
   assert.ok(bad.preRuneScore<=good.preRuneScore&&bad.postRuneScore<=good.postRuneScore&&
    bad.finalPower<good.finalPower,text);
  }else if(group==='imperative'&&slot){
   check(text,'FULL',{0:'form.'+slot+'.present'});
   const a=check(text,'MINOR',{0:'form.'+slot+'.pp'});
   assert.deepEqual(a.issues.map(i=>i.code),['IMPERATIVE_BASE_REQUIRED']);
   assert.equal(a.issues[0].position,0);
   assert.equal(a.issues[0].expectedFormId,'form.'+slot+'.present');
  }else check(text,slot===false?'NOT_FULL':'FULL');
 }
});

test('0921 · independent grammar table',()=>{
 assert.equal(results.length,52);
 if(process.env.GRAMMAR_0921_CSV){
  const fields=['group','sentence','fixedOverrides0','target','grading0920','grading0921','issues'];
  writeFileSync(process.env.GRAMMAR_0921_CSV,[fields,...results].map(row=>
   row.map(s=>'"'+s.replaceAll('"','""')+'"').join(',')).join('\n')+'\n');
 }
});
