import test from 'node:test';
import assert from 'node:assert/strict';
import {buildEndingModel,endingPermanentDeck,PARADE_FLIPS,actorCenter,cardCenter,paradePosition,cardParadeLayout,actorBodySize,actorParadeMotion} from '../src/ui/endingModel.js';
import {ENDING_PRESENTATION} from '../src/ui/endingConfig.js';

const state=()=>({version:'0.14.0',vocabularyPolicy:'vocabulary.0.19.0',activeCardIds:[],cardInstances:{},rngState:{draw:123,content:456},config:{displayName:'저장된 여행자'}});
function add(run,id,lemma,polish=0,extra={}){run.activeCardIds.push(id);run.cardInstances[id]={instanceId:id,cardDefId:'card.'+lemma,polishLevel:polish,...extra};}

test('ending readonly model contains exactly 11 stages and ordered 50 original idle actors',()=>{
 const run=state(),before=structuredClone(run),model=buildEndingModel(run);
 assert.equal(model.stages.length,11);assert.equal(model.actors.length,50);assert.equal(new Set(model.actors.map(a=>a.enemyId)).size,50);
 assert.deepEqual(model.actors.map(a=>a.battleNumber),Array.from({length:50},(_,i)=>i+1));
 assert.equal(model.stages.at(-1).id,'stage.final');assert.deepEqual(model.actors.slice(-3).map(a=>a.enemyId),['boss.final.surface','boss.final.deep','boss.final.universal']);
 assert.equal(model.actors.filter(a=>a.flipX).length,21);assert.equal(Object.keys(PARADE_FLIPS).length,50);
 assert.deepEqual(model.actors.filter(a=>a.flipX).map(a=>a.battleNumber),[3,4,7,9,16,18,21,22,23,27,31,34,35,37,39,40,41,42,43,45,46]);
 assert.match(model.actors[9].idle,/10__idle\.png$/);assert.match(model.actors[10].idle,/11__idle\.png$/);assert.match(model.actors[11].idle,/12_3_idle\.png$/);
 for(const actor of model.actors){assert.match(actor.idle,/idle\.png$/);assert.equal(actor.bounds.length,6);assert.ok(actor.name);}
 assert.deepEqual(run,before);assert.ok(Object.isFrozen(model));assert.ok(Object.isFrozen(model.actors));assert.ok(Object.isFrozen(model.actors[0].bounds));
});
test('permanent final deck keeps physical duplicates, primary POS and stable rarity/polish order',()=>{
 const run=state();
 add(run,'operation','operation.supply',1);add(run,'verb-rare','have');add(run,'noun-polished','plan',2);add(run,'noun-first','book');add(run,'noun-second','book');
 add(run,'noun-third','book',1);add(run,'dual','dream');add(run,'verb-common','run');add(run,'verb-uncommon','be');add(run,'adjective','bright');
 add(run,'adverb','soon');add(run,'pronoun','i');add(run,'determiner','a');add(run,'preposition','by');add(run,'connector','and');
 add(run,'frost','have',0,{temporary:{source:'SUPPORT'}});add(run,'dust','obstacle.blackDust');add(run,'unknown','missing.legacy');
 run.cardInstances.retired={instanceId:'retired',cardDefId:'card.book',polishLevel:3};run.activeCardIds.push('missing.instance');
 const before=structuredClone(run),rows=endingPermanentDeck(run);
 assert.equal(rows.length,16);assert.deepEqual(rows.slice(0,3).map(c=>c.id),['noun-first','noun-second','noun-third']);
 assert.equal(rows.find(c=>c.id==='dual').rarity,'UNCOMMON');assert.ok(rows.findIndex(c=>c.id==='dual')<rows.findIndex(c=>c.id==='noun-polished'));
 assert.ok(rows.findIndex(c=>c.id==='noun-third')<rows.findIndex(c=>c.id==='noun-polished'));
 assert.deepEqual(rows.filter(c=>c.category==='VERB').map(c=>c.id),['verb-common','verb-uncommon','verb-rare']);
 assert.equal(rows.at(-1).id,'operation');assert.equal(rows.at(-1).surface,'보급');assert.equal(rows.find(c=>c.id==='dual').surface,'dream');
 assert.ok(rows.find(c=>c.id==='unknown').fallback);assert.ok(rows.every(c=>!['frost','dust','retired','missing.instance'].includes(c.id)));
 assert.deepEqual(run,before);assert.ok(rows.every(Object.isFrozen));
});
test('ending model respects saved vocabulary policy and resolves a primary lemma rather than last chosen usage',()=>{
 const run=state();add(run,'new','dream');add(run,'legacy','look');run.editor={selections:{new:'form.dream.past'}};
 const current=buildEndingModel(run);assert.equal(current.cards.find(c=>c.id==='new').surface,'dream');assert.equal(current.cards.find(c=>c.id==='new').fallback,false);
 const legacy={...run};delete legacy.vocabularyPolicy;assert.equal(buildEndingModel(legacy).cards.find(c=>c.id==='new').fallback,true);
 assert.equal(current.cards.find(c=>c.id==='legacy').fallback,false);
});
test('every actor and final-deck copy fully enters and exits before the next scene, including large decks',()=>{
 for(const count of [0,28,48,49,120]){const run=state();for(let i=0;i<count;i++)add(run,'card-copy-'+i,'book',i%4);const model=buildEndingModel(run),total=model.paradeDuration;
  assert.equal(model.cards.length,count);assert.equal(model.cardRows,count>48?2:1);assert.ok(total>=66000);
  for(const actor of model.actors){const center=actorCenter(actor,total,11),duration=Math.min(6000,total*.16);assert.ok(paradePosition(0,center,duration,390,120).progress<0);assert.ok(paradePosition(total,center,duration,390,120).progress>1);assert.equal(paradePosition(center,center,duration,390,120).x,195);}
  for(let i=0;i<count;i++){const center=cardCenter(i,count,total,model.cardRows),duration=Math.min(10000,total*.3);assert.ok(paradePosition(0,center,duration,390,92).progress<0);assert.ok(paradePosition(total,center,duration,390,92).progress>1);}
 }
});
test('display name, exact message and creator punctuation stay presentation-only',()=>{
 const run=state();run.finale={clearRecord:{displayName:'<긴 이름 & 여행자>'}};
 assert.equal(buildEndingModel(run).playerName,'<긴 이름 & 여행자>');assert.equal(buildEndingModel({...run,finale:null,config:{}}).playerName,'여행자');
 assert.equal(ENDING_PRESENTATION.creatorName,'YeomT.');assert.equal(ENDING_PRESENTATION.teacherName,'대송중 교사 염정현');
 assert.deepEqual(ENDING_PRESENTATION.messageParagraphs,[['수많은 단어 중에서','어떤 말을 고를지는','언제나 당신의 몫이었습니다.'],['앞으로 당신만의 문장으로','당신의 이야기를 써 내려가길.']]);
});
test('readable final-deck copies keep eight-pixel gaps at narrow widths without extending the scene',()=>{
 for(const width of [296,336,366,808,988,1330])for(const count of [13,28,36,48,49,60,120]){
  const rows=count>48?2:1,total=Math.max(66000,Math.ceil(count/rows)*1500+12000),layout=cardParadeLayout(width,rows===2?108:68,count,total,rows);
  const centers=[cardCenter(0,count,total,rows),cardCenter(rows,count,total,rows)],spacing=(width+layout.width)*(centers[1]-centers[0])/layout.travel;
  assert.ok(spacing-layout.width>=8,JSON.stringify({width,count,spacing,layout}));
  assert.equal(layout.width,Math.min(width<600?92:112,Math.max(70,width/6)),'card width is retained');
  assert.ok(rows*layout.height+(rows-1)*layout.rowGap<=(rows===2?108:68));
  if(rows===2)assert.ok(layout.height>=46,'short viewport retains readable two-row card bodies');
  for(let i=0;i<count;i++){const center=cardCenter(i,count,total,rows);assert.ok(paradePosition(0,center,layout.travel,width,layout.width).progress<0);assert.ok(paradePosition(total,center,layout.travel,width,layout.width).progress>1);}
 }
});
test('all fifty moving bodies scale once to 82%, maintain twelve-pixel spacing and keep their static sizes',()=>{
 const model=buildEndingModel(state()),total=model.paradeDuration;
 for(const [width,height]of [[296,400],[336,440],[366,500],[808,140],[988,450],[1330,430],[1884,620]]){
  const motion=[...actorParadeMotion(model.actors,total,11,width,height).values()];
  for(const [i,body]of motion.entries()){
   const original=actorBodySize(model.actors[i],width,height);assert.equal(body.width,original.width);assert.equal(body.height,original.height);
   const actor=model.actors[i],[,,left,top,right,bottom]=actor.bounds;
   const previousUnit=cap=>Math.min(Math.max(20,height*.78)/(bottom-top),cap/(right-left));
   assert.equal(body.unit,previousUnit(Math.max(80,width*(width<600?.48:.28)))*.82);
   assert.equal(actorBodySize(actor,width,height,true).unit,previousUnit(Math.max(1,width/actor.stageCount-8)));
   assert.ok(body.center-body.travel/2>0);assert.ok(body.center+body.travel/2<total);assert.ok(body.travel<=6000);
   if(!i)continue;const previous=motion[i-1];
   for(const offset of [-1000,0,1000]){const time=(previous.center+body.center)/2+offset,a=paradePosition(time,previous.center,previous.travel,width,previous.width),b=paradePosition(time,body.center,body.travel,width,body.width),gap=b.x-body.width/2-a.x-previous.width/2;
    assert.ok(Math.round(gap*1e6)>=12000000,JSON.stringify({width,height,battle:i+1,offset,gap}));
   }
  }
 }
});
