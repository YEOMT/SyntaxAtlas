// Designated combat, not an expedition sample. A different grammatical role
// with the same surface must survive each physical edit and a JSON round trip.
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {attack} from './helpers/attack098.js';
import {send} from './helpers/starter096.js';

for(const difficulty of [1,2]){
 for(const [text,at,lemma,choices,target] of [
  ['We will read books.',2,'read',['present','past','pp'],'present'],
  ['I had finished the book.',2,'finish',['past','pp'],'pp'],
  ['They come home.',1,'come',['present','pp'],'present']
 ]){
  for(const role of choices){
   const formId='form.'+lemma+'.'+role;
   const roundTrip=c=>{
    const state=JSON.parse(JSON.stringify(c.getState()));
    const copy=new RunController({profile:c.getProfile()});
    send(copy,'RESUME_RUN',{state});
    return copy;
   };
   const r=attack(difficulty,1,text,{selections:{[at]:formId},inspectEdit(c){
    const original=c.getState().combat.sentenceSlots;
    const {cardInstanceId:cardId,selection}=original[at];
    assert.equal(selection.formId,formId);
    assert.equal(selection.fixedTense,true);
    send(c,'REORDER_SENTENCE',{cardId,index:0});
    assert.deepEqual(c.getState().combat.sentenceSlots[0],original[at]);
    send(c,'UNDO');
    send(c,'RETURN_CARD',{cardId});
    const saved=roundTrip(c);
    assert.deepEqual(saved.getHandSelection(cardId),selection);
    const before=saved.getState();
    assert.equal(saved.dispatch({type:'EXCHANGE',cardIds:[]}).ok,false);
    assert.deepEqual(saved.getState(),before);
    for(const edit of [saved,c]){
     send(edit,'SWAP_CARDS',{sentenceCardId:original[0].cardInstanceId,handCardId:cardId});
     assert.deepEqual(edit.getState().combat.sentenceSlots[0],original[at]);
     send(edit,'UNDO');
     assert.deepEqual(edit.getHandSelection(cardId),selection);
     send(edit,'ADD_CARD',{cardId,index:at});
     assert.deepEqual(edit.getState().combat.sentenceSlots,original);
    }
    assert.deepEqual(roundTrip(saved).getState().combat.sentenceSlots,original);
   }});
   assert.equal(r.sentenceSnapshot.orderedTokens[at].selectionId,formId);
   assert.equal(r.analysis.credit.grade,role===target?'FULL':'MINOR');
   console.log(difficulty,formId,r.analysis.credit.grade);
  }
 }
}
