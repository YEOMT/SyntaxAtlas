import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attack} from './helpers/attack098.js';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';

const groups={transfer:[],direction:[],conditional:[],complement:[]};
const sentence=s=>s[0].toUpperCase()+s.slice(1)+'.';
for(const [who,be,recipient,them] of [['my teacher','is','her','she'],['the students','are','him','he'],
 ['our friend','is','us','we'],['they','are','me','I']]){
 const add=(group,text,tag,error=null)=>groups[group].push({text:sentence(text),tag,error});
 for(const [verb,object,p] of [['will send','a gift','to'],['bought','the picture','for'],['made','a book','for']]){
  const v=who+' '+verb+' ';
  add('transfer',v+recipient+' '+object,'FRAME.SVOO');
  add('transfer',v+object+' '+p+' '+recipient,'FRAME.SVO');
  add('transfer',v+object+' '+recipient,null,'DATIVE_ORDER');
 }
 for(const [tail,tag] of [['ran home with my friend','TIME.PAST'],['will write home today','TIME.FUTURE_WILL'],
  [be+' now running home','TIME.PROGRESSIVE'],['can run home quickly','FRAME.SV'],[be+' taken home','VOICE.PASSIVE'],
  ['can write home because I am happy','LINK.CLAUSE']])add('direction',who+' '+tail,tag);
 for(const verb of ['reading','smiling','working'])add('direction',who+' '+be+' '+verb+' home today',null,'MISSING_PLACE_PREPOSITION');
 for(const modal of ['would','could']){
  const condition='if '+who+' were ready',result=them+' '+modal+' have seen the game';
  const earlier='if '+who+' had seen the picture',now=them+' '+modal+' be happy now';
  add('conditional',condition+', '+result,'CORRIDOR.UNREAL_PRESENT');
  add('conditional',result+' '+condition,'CORRIDOR.UNREAL_PRESENT');
  add('conditional',earlier+', '+now,'CORRIDOR.UNREAL_PAST');
  add('conditional',now+' '+earlier,'CORRIDOR.UNREAL_PAST');
  add('conditional',condition+', '+them+' '+modal+' have went home',null,'AUXILIARY_FORM_REQUIRED');
  add('conditional',them+' '+modal+' have gave a gift to us '+condition,null,'AUXILIARY_FORM_REQUIRED');
 }
 for(const [tail,tag] of [['enjoyed writing stories','CLAUSE.GERUND'],['finished playing games','CLAUSE.GERUND'],
  ['saw my friend run home','FRAME.SVOC'],['helped my teacher to read books','FRAME.SVOC'],
  ['helped my teacher read books','FRAME.SVOC']])add('complement',who+' '+tail,tag);
 add('complement','we know that '+who+' enjoyed playing games','NOMINAL');
 add('complement',who+' enjoyed to write stories',null,'GERUND_REQUIRED');
 add('complement','we know that '+who+' enjoyed to play games',null,'GERUND_REQUIRED');
 add('complement',who+' saw my friend to run home',null,'BARE_COMPLEMENT_REQUIRED');
 add('complement',who+' '+be+' made run home',null,'PASSIVE_TO_REQUIRED');
}

const all=Object.values(groups).flat();
assert.equal(new Set(all.map(t=>t.text.toLowerCase())).size,all.length);
const battle={transfer:7,direction:42,conditional:47,complement:42};
for(const [group,rows] of Object.entries(groups)){
 assert.ok(rows.filter(t=>!t.error).length>=20&&rows.filter(t=>t.error).length>=10);
 for(const difficulty of [1,2])test('0910 '+group+' D'+difficulty+' · '+rows.length+' physical submissions',()=>{
  const errors=[];
  for(const {text,tag,error} of rows){
   try{
    // Select the passive participle rather than the homographic finite past.
    const selections=error==='PASSIVE_TO_REQUIRED'?{[text.split(' ').indexOf('made')]:'form.make.pp'}:{};
    const r=attack(difficulty,battle[group],text,{selections});
    const a=r.analysis,ts=r.sentenceSnapshot.orderedTokens;
    assert.equal(r.sentenceSnapshot.gradingPolicy,'grading.0915.v1');
    assert.ok(ts.length<=24&&ts.every(t=>t.selectionId&&t.cardDefId));
    assert.equal(new Set(ts.map(t=>t.cardInstanceId)).size,ts.length);
    assert.deepEqual(a.issues.map(i=>i.code),error?[error]:[]);
    const tags=a.grammarHits.map(h=>h.tag);
    if(error){
     assert.ok(['MINOR','LOCAL'].includes(a.credit.grade),a.credit.grade);
     assert.ok(a.credit.examples.length&&a.issues[0].cardIds.every(id=>ts.some(t=>t.cardInstanceId===id)));
     for(const line of a.credit.examples)
      assert.equal(analyzeSentence(snapshotFromText(line,{registry}),registry).credit.grade,'FULL',line);
    }else{
     assert.equal(a.credit.grade,'FULL');
     if(tag!=='NOMINAL')assert.ok(tags.includes(tag),tags.join(' '));
    }
    const region=r.scoreTimeline.filter(e=>e.phase==='REGION').length;
    if(group==='transfer'){
     const ok=tag==='FRAME.SVOO';
     assert.equal(tags.includes('FRAME.SVOO'),ok);
     assert.equal(region,Number(ok));
     assert.equal(r.bossStateAfter?.active===false,ok);
    }
    if(group==='direction'&&!error){
     assert.ok(!tags.includes('CLAUSE.GERUND'));
     const home=ts.find(t=>t.surface==='home').cardInstanceId;
     assert.equal(a.resolvedTokenRoles.filter(role=>role.cardInstanceId===home).length,1);
    }
    if(group==='conditional'){
     assert.equal(!!r.bossStateAfter?.threads?.COUNTERFACTUAL,!error);
     assert.equal(a.corridorStructures.filter(row=>row.mixed).length,Number(!error));
     assert.equal(region,Number(!error));
     assert.ok(!r.scoreTimeline.some(e=>e.sourceId==='CORRIDOR.PAST_PERFECT'));
    }
    if(group==='complement'){
     assert.equal(!!r.turnEndReceipt.suppressed,tag==='NOMINAL');
     if(error)assert.ok(!a.relativeClauses?.length);
     if(error==='GERUND_REQUIRED'&&a.credit.clauses.some(c=>c.role==='CONTENT_OBJECT')){
      const content=a.credit.clauses.find(c=>c.role==='CONTENT_OBJECT');
      assert.ok(content.cardIds.includes(ts.find(t=>t.surface==='to').cardInstanceId));
     }
    }
   }catch(e){errors.push(text+' '+e.message.slice(0,150));}
  }
  assert.equal(errors.length,0,errors.join('\n'));
 });
}

for(const difficulty of [1,2]){
 test('0910 D'+difficulty+' · unreal time cannot clear the golem or double count as two rune families',()=>{
  for(const text of ['If we had seen the picture, we would be happy now.','Our friend could have gone home if I were ready.']){
   const r=attack(difficulty,47,text,{runes:['unrealPresent','pinkDiamond']});
   assert.equal(r.analysis.credit.grade,'FULL');
   assert.equal(r.bossStateAfter.threads.COUNTERFACTUAL!=null,true);
   assert.deepEqual(r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),['rune.unrealPresent']);
   // The comma tool does not unlock before battle 15.
   const t=attack(difficulty,12,text.replace(',',''),{expectedZero:true});
   assert.equal(t.analysis.credit.grade,'FULL');
   assert.equal(t.actualHpLoss,0);
   assert.equal(t.bossStateAfter?.phaseIndex,t.bossStateBefore?.phaseIndex);
  }
 });
 test('0910 D'+difficulty+' · no phantom roles in infinitive, dative or passive repairs',()=>{
  for(const [text,tag,battle] of [
   ['We know that they finished to write books.','GERUND_REQUIRED',42],
   ['They make gifts him.','DATIVE_ORDER',7],
   ['My teacher makes a gift us.','DATIVE_ORDER',7],
   ['We know that he sent the picture them.','DATIVE_ORDER',7],
   ['We know that the students enjoyed to play games.','GERUND_REQUIRED',42]
  ]){
   const r=attack(difficulty,battle,text,{runes:['svoo']});
   assert.deepEqual(r.analysis.issues.map(i=>i.code),[tag],text);
   assert.ok(['MINOR','LOCAL'].includes(r.analysis.credit.grade));
   assert.ok(!r.scoreTimeline.some(e=>['rune.svoo','FRAME.SVOO'].includes(e.sourceId)),text);
   assert.ok(!r.analysis.relativeClauses?.length);
   if(battle===42)assert.equal(r.turnEndReceipt.suppressed,false);
   else assert.notEqual(r.bossStateAfter?.active,false);
  }
  const legitimate=attack(difficulty,42,'They know that she finished her homework to play games.',{selections:{5:'form.she.possessive'}});
  assert.equal(legitimate.analysis.credit.grade,'FULL');
  assert.ok(legitimate.analysis.nonfinitePhrases.some(p=>p.function==='PURPOSE'));
 });
}
undefined
