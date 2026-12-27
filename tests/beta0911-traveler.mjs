// Play the recorded D1 inputs without a pre-unlocked deck profile. A new
// traveler must earn stage 2 and difficulty 2 via real, settled victories.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const [checkout,out]=process.argv.slice(2);
const load=file=>import(pathToFileURL(resolve(checkout,file)));
const {RunController}=await load('src/game/runController.js');
const {GUIDED_VERSION}=await load('src/game/guidedTutorial.js');
const {newProfile}=await load('src/services/localStore.js');
const {canSelectDifficulty}=await load('src/game/difficulty.js');
const {unlockedStarterDeckIds}=await load('src/game/starterUnlocks.js');
const {send}=await load('tests/helpers/starter096.js');
const c=new RunController({profile:{...newProfile('Test'),firstRuneIntroSeen:true,guidedTutorialCompletedVersion:GUIDED_VERSION}});
const {commands,results,deck,seed}=JSON.parse(readFileSync(resolve(out,'reference/traveler1/school-7/traveler1.json'),'utf8'));
const config={starterDeckId:deck,seed,vocabularyMode:'BEGINNER',difficulty:1};
assert.deepEqual(unlockedStarterDeckIds(c.getProfile()),['traveler']);
assert.equal(canSelectDifficulty(c.getProfile(),2),false);
send(c,'NEW_RUN',{config});
// Pure award boundaries. Deliberately separate from the command replay below.
// A synthetic evidence row is never submitted or committed to a controller.
const {starterAwards,permanentCount,grantStarterDecks,acknowledgeStarterDecks,pendingStarterDeckIds}=await load('src/game/starterUnlocks.js');
const {BLACK_DUST}=await load('src/data/obstacles.js');
function boundaries(c){
 const owner=c.getProfile(),sample=c.getState();
 const add=(id,cardDefId,temporary=false)=>{
  sample.cardInstances[id]={instanceId:id,cardDefId,temporary};
  sample.activeCardIds.push(id);
 };
 for(let i=0;i<11;i++)add('extra.'+i,'card.book');
 add('dust',BLACK_DUST.id);
 add('frost','card.as',true);
 assert.equal(permanentCount(sample),39);
 const r={runId:sample.runId,attackId:sample.runId+':battle.1:attack.1',accepted:true,status:'VALID',
  wordEvidence:{ids:sample.activeCardIds.slice(0,11)},finalPower:1999,actualHpLoss:1};
 const grants=(p=owner)=>starterAwards(p,sample,[{type:'ATTACK',resolution:r}]);
 assert.deepEqual(grants(),[]);
 r.wordEvidence.ids.push(sample.activeCardIds[11]);
 assert.deepEqual(grants().map(x=>x.id),['editor']);
 r.finalPower=2000;
 assert.deepEqual(grants().map(x=>x.id),['editor','storyteller']);
 add('permanent.operation','card.operation.retrieve');
 assert.equal(permanentCount(sample),40);
 assert.deepEqual(grants().map(x=>x.id),['editor','storyteller','collector']);
 const granted=grantStarterDecks(owner,grants());
 assert.deepEqual(grants(JSON.parse(JSON.stringify(granted))),[]);
 const seen=acknowledgeStarterDecks(granted,['editor','storyteller','collector']);
 assert.deepEqual(pendingStarterDeckIds(grantStarterDecks(seen,grants())),[]);
 sample.practice=true;
 assert.deepEqual(grants(),[]);
 assert.equal(c.getState().activeCardIds.length,28);
 assert.deepEqual(c.getProfile(),owner);
 console.log('synthetic boundaries OK');
}
boundaries(c);
const prefix=commands.find(cmd=>cmd.type==='FINISH_PRESENTATION').attackId.split(':')[0];
const stream=JSON.parse(JSON.stringify(commands).replaceAll(prefix,c.getState().runId));
const hasHerald=()=>unlockedStarterDeckIds(c.getProfile()).includes('herald');
let attacks=0;
for(const {type,...payload} of stream){
 const before=c.getState(),n=before.progress.battleNumber;
 const win=type==='FINISH_PRESENTATION'&&before.combat.enemyState.hp===0;
 assert.equal(hasHerald(),n>7||before.milestoneIds.includes('STAGE2_CLEAR'));
 assert.equal(canSelectDifficulty(c.getProfile(),2),false);
 const r=send(c,type,payload);
 if(type==='SUBMIT'){
  assert.equal(r.resolution.finalPower,results[attacks++].power);
 }
 if(win&&(n===7||n===50)){
  if(n===7)assert.ok(hasHerald());
  if(n===50)assert.ok(canSelectDifficulty(c.getProfile(),2));
  const p=c.getProfile();
  assert.equal(c.dispatch({type,...payload}).ok,false);
  assert.deepEqual(c.getProfile(),p);
  console.log(n,hasHerald(),canSelectDifficulty(p,2),p.storyClearCount);
 }
}
const profile=c.getProfile();
assert.equal(c.getState().status,'CONTENT_COMPLETE');
assert.equal(attacks,results.length);
assert.equal(profile.stage2CompletedRunIds.length,1);
assert.equal(profile.storyClearCount,1);
assert.equal(profile.finalClearIds.length,1);
assert.ok(profile.finalClearIds[0].endsWith(':FINAL50_CLEAR'));
assert.equal(unlockedStarterDeckIds(profile).filter(id=>id==='herald').length,1);
const restarted=new RunController({profile:JSON.parse(JSON.stringify(profile))});
send(restarted,'NEW_RUN',{config:{...config,difficulty:2}});
assert.equal(restarted.getState().config.difficulty,2);
assert.equal(restarted.getProfile().storyClearCount,1);
assert.deepEqual(restarted.getProfile().starterDeckUnlocks,profile.starterDeckUnlocks);
console.log('settled',attacks,'attacks in 50 battles. D2 after reload OK');
