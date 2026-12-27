import test from 'node:test';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {GUIDED_VERSION} from '../src/game/guidedTutorial.js';
import {checked,assignSentence} from './helpers/waterways-state.js';

function start(text){
 const c=new RunController({profile:{...newProfile('Editor'),guidedTutorialCompletedVersion:GUIDED_VERSION,firstRuneIntroSeen:true}});
 checked(c,{type:'NEW_RUN',config:{seed:'editing.0910',difficulty:1}});
 checked(c,{type:'START_BATTLE'});
 const ids=assignSentence(c,text);
 const slots=()=>c.getState().combat.sentenceSlots;
 const send=(type,fields)=>checked(c,{type,...fields});
 return {c,ids,slots,send};
}

for(const [text,at,formId,surface] of [
 ['We were happy.',1,'form.be.were','were'],
 ['He has a book.',1,'form.have.third','has'],
 ['I see her.',2,'form.she.object','her'],
 ['I see her book.',2,'form.she.possessive','her'],
 ['I like games like this.',3,'form.like.preposition','like'],
 ['I like games like this.',1,'form.like.auto','like']
]){
 test('0910 · recall, swap, undo and submit physical '+formId,()=>{
  const {c,ids,slots,send}=start(text);
  const cardId=ids[at],other=ids[0];
  send('SET_FORM',{cardId,formId});
  const selection=slots()[at].selection;
  assert.equal(selection.formId,formId);
  send('RETURN_CARD',{cardId});
  assert.deepEqual(c.getHandSelection(cardId),selection);
  send('SWAP_CARDS',{sentenceCardId:other,handCardId:cardId});
  assert.deepEqual(slots()[0].selection,selection);
  assert.equal(c.getHandSelection(cardId),null);
  send('UNDO');
  assert.deepEqual(c.getHandSelection(cardId),selection);
  send('ADD_CARD',{cardId,index:at});
  send('CLEAR_SENTENCE');
  assert.deepEqual(c.getHandSelection(cardId),selection);
  send('ADD_CARD',{cardId});
  send('UNDO');
  assert.deepEqual(c.getHandSelection(cardId),selection);
  for(const id of ids)send('ADD_CARD',{cardId:id});
  assert.deepEqual(slots()[at].selection,selection);
  const before=c.getState();
  assert.equal(c.dispatch({type:'SUBMIT',displayedCards:[]}).ok,false);
  assert.deepEqual(c.getState(),before);assert.ok(c.canUndoEdit);
  const {resolution}=send('SUBMIT');
  const token=resolution.sentenceSnapshot.orderedTokens[at];
  assert.equal(token.cardInstanceId,cardId);
  assert.equal(token.surface,surface);
  assert.equal(token.selectionId,formId);
  assert.equal(resolution.status,'VALID');
  assert.equal(c.canUndoEdit,false);
 });
}

test('0910 · retained choices follow individual IDs, never a reused copy or next turn',()=>{
 const {c,send,ids:[first,second],slots}=start('Be be.');
 send('SET_FORM',{cardId:first,formId:'form.be.were'});
 send('SET_FORM',{cardId:second,formId:'form.be.was'});
 send('CLEAR_SENTENCE');
 const rng=c.getState().rng;
 assert.equal(c.dispatch({type:'EXCHANGE',cardIds:[first,first]}).ok,false);
 assert.deepEqual(c.getState().rng,rng);
 assert.ok(c.canUndoEdit);
 send('EXCHANGE',{cardIds:[second]});
 assert.equal(c.dispatch({type:'UNDO'}).ok,false);
 assert.equal(c.getHandSelection(second),null);
 assert.equal(c.getHandSelection(first).formId,'form.be.were');
 send('ADD_CARD',{cardId:first});
 assert.equal(slots()[0].selection.formId,'form.be.were');
 send('RETURN_CARD',{cardId:first});
 send('PREPARE');
 assert.equal(c.getHandSelection(first),null);
 assert.equal(c.canUndoEdit,false);
 assert.equal(c.dispatch({type:'UNDO'}).ok,false);
 assert.equal('returnedForms' in c.getState(),false);
});
