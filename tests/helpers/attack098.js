import {gradingRegistry,makeToken} from '../../src/data/language/index.js';
import {snapshotFromText} from '../../src/engine/grammar/index.js';
import {RunController} from '../../src/game/runController.js';
import {newProfile} from '../../src/services/localStore.js';
import {GUIDED_VERSION} from '../../src/game/guidedTutorial.js';

function check(condition,message){
 if(!condition)throw Error(message);
}

// Assigned battle fixture. Supply one physical copy at a time, leaving
// form selection, punctuation, scoring, enemy HP and settlement to the game.
export function attack(difficulty,battleNumber,text,{
 registry=gradingRegistry,seed='grammar-policy-097',prefix='fixture',returnController=false,expectedZero=false,selections={},runes=[],cardChoices={},inspectEdit
}={}){
 const c=new RunController({profile:{...newProfile('Grammar QA'),guidedTutorialCompletedVersion:GUIDED_VERSION,
  firstRuneIntroSeen:true,storyClearCount:1,difficulty2Unlocked:true,finalClearIds:['qa.final']}});
 function send(type,options={}){
  const result=c.dispatch({type,...options});
  check(result.ok,text+' '+type+' '+result.message);
  return result;
 }
 send('NEW_RUN',{config:{seed,difficulty,qaFixture:true,vocabularyMode:'FREE'}});
 const state=c.getState();
 check(state.config.difficulty===difficulty,'Difficulty mismatch');
 if(battleNumber!==1){
 state.progress={battleNumber,stageId:({3:'stage.01',7:'stage.02',12:'stage.03',17:'stage.04',22:'stage.05',27:'stage.06',32:'stage.07',37:'stage.08',42:'stage.09',47:'stage.10'})[battleNumber],
  roundIndex:battleNumber===3?2:battleNumber===7?3:4,contentBoundary:null};
 state.eligibility.runOwnUnlocks=['pack.corridor','pack.clauseLink','pack.svoo','pack.comparison'];
 }
 // #47 records its card baseline at battle start, before the first hand.
 const {orderedTokens:input,punctuation}=snapshotFromText(text,{registry,prefix});
 const orderedTokens=input.map((t,i)=>{
  if(!selections[i])return t;
  check(registry.formById[selections[i]]?.surface===t.surface,'Alternate form must keep its spelling');
  // Distinct physical cards may share a spelling (e.g. a comparative).
  if(cardChoices[i])return makeToken(t.cardInstanceId,cardChoices[i],selections[i],i,registry,true);
  return {...t,selectionId:selections[i]};
 });
 for(const {cardInstanceId,cardDefId} of orderedTokens){
  state.cardInstances[cardInstanceId]={instanceId:cardInstanceId,cardDefId,polishLevel:0,specialEffectId:null};
  state.activeCardIds.push(cardInstanceId);
 }
 if(runes.length){
  check(runes.length<=state.runes.slotLimit,'Fixture exceeds equipped limit');
  state.runes.orderedInstanceIds=runes;
  state.runes.instances=Object.fromEntries(runes.map(instanceId=>[instanceId,{instanceId,runeId:'rune.'+instanceId,level:3}]));
 }
 c._beginBattle(state);
 c._state=state;
 state.combat.drawIds.push(...state.combat.handIds.splice(0));
 for(const {cardInstanceId:cardId,selectionId:formId} of orderedTokens){
  const {drawIds,handIds}=c._state.combat,at=drawIds.indexOf(cardId);
  check(at!==-1,'Missing physical card '+cardId);
  handIds.push(...drawIds.splice(at,1));
  send('ADD_CARD',{cardId});
  send('SET_FORM',{cardId,formId});
 }
 if(punctuation.length)send('SET_COMMA',{afterCardInstanceId:orderedTokens[punctuation[0].gapIndex-1].cardInstanceId});
 if(inspectEdit)inspectEdit(c);
 const r=send('SUBMIT').resolution;
 const slots=tokens=>tokens.map(t=>[t.cardInstanceId,t.selectionId]);
 check(JSON.stringify(slots(r.sentenceSnapshot.orderedTokens))===JSON.stringify(slots(orderedTokens)),'Submitted cards or forms changed');
 check(JSON.stringify(r.sentenceSnapshot.punctuation)===JSON.stringify(punctuation),'Submitted punctuation changed');
 check(expectedZero?r.finalPower===0:r.finalPower>0,text+' unexpected power '+r.finalPower);
 check(c.dispatch({type:'SUBMIT'}).ok===false,'Duplicate submission accepted');
 send('FINISH_PRESENTATION',{attackId:r.attackId});
 check(c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok===false,'Duplicate finalization accepted');
 return returnController?{resolution:r,controller:c}:r;
}
