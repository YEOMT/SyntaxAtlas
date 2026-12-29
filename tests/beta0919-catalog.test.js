import test from 'node:test';
import assert from 'node:assert/strict';
import {registry,registryForVersion} from '../src/data/language/index.js';
import {permanentWordCounts} from '../src/ui/models.js';
import {start} from './helpers/starter096.js';

test('0.9.19 inventory uses each run’s entire physical vocabulary, never a fixed launch list',()=>{
 const latest=start('traveler',{difficulty:1,seed:'catalog19'}).getState();
 const definitions=registryForVersion(latest).cards;
 const delta=definitions.filter(d=>!registry.cardById[d.id]);
 assert.ok(delta.length>0);
 for(const run of [{version:'0.9.0'},{version:'0.14.0'},latest]){
  const {cards}=registryForVersion(run);
  const cardInstances={},activeCardIds=[],expected=new Map();
  for(const {id,lexemeId} of cards){
   const instanceId='permanent.'+id;
   activeCardIds.push(instanceId);
   cardInstances[instanceId]={instanceId,cardDefId:id,polishLevel:0};
   if(lexemeId)expected.set(lexemeId,(expected.get(lexemeId)??0)+1);
  }
  const unique=cards.find(c=>c.lexemeId&&(c.id==='card.like'||c.secondaryLexemeIds?.length))??cards.find(c=>c.lexemeId);
  cardInstances.second={instanceId:'second',cardDefId:unique.id,polishLevel:2};
  cardInstances.frost={...cardInstances.second,instanceId:'frost',temporary:{source:'support'}};
  activeCardIds.push('second','second');
  expected.set(unique.lexemeId,expected.get(unique.lexemeId)+1);
  const combat={drawIds:['frost'],sentenceSlots:[{cardInstanceId:'second',selection:{formId:'form.like.past'}}]};
  assert.deepEqual(permanentWordCounts({...run,cardInstances,activeCardIds,combat}),expected);
  assert.deepEqual(permanentWordCounts({...run,activeCardIds:[],cardInstances,combat}),new Map());
 }
});
