// Replay controller commands from an actual stage checkpoint. Output stays
// local and is used as pre-submit input to the two browser builds.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {send} from './helpers/starter096.js';
const [root,mode='all']=process.argv.slice(2);
const path=id=>resolve(root,'traveler1'+id+'.json');
const json=id=>JSON.parse(readFileSync(path(id),'utf8'));
const {commands,results}=json('');
const baseId=commands.find(cmd=>cmd.type==='FINISH_PRESENTATION').attackId.split(':')[0];
for(const [from,numbers] of [[47,[47,48,49,50]],[42,[42]],[37,[37]],[17,[17,22,27]],[12,[12]],[7,[7]]]){
  if(mode==='final'&&from!==47)break;
  const {profile,state}=json('-'+from);
  const run=new RunController({profile});
  send(run,'RESUME_RUN',{state});
  let i=results.findIndex(r=>r.n===from),index=commands.map((cmd,k)=>[cmd.type,k]).filter(([type])=>type==='SUBMIT')[i][1];
  while(index>0&&!['NEXT_BATTLE','ENTER_STAGE','START_BATTLE'].includes(commands[index-1].type))index--;
  const stream=JSON.parse(JSON.stringify(commands.slice(index)).replaceAll(baseId,state.runId));
  for(const cmd of stream){
    if(i===results.length||results[i].n>numbers.at(-1))break;
    const prior=cmd.type==='SUBMIT'?run.getState():null;
    const {resolution:r}=send(run,cmd.type,cmd);
    if(!prior)continue;
    const x=results[i++],n=x.n;
    assert.equal(prior.progress.battleNumber,n);
    assert.deepEqual([r.actualHpLoss,r.finalPower,r.killed],[x.loss,x.power,x.killed]);
    if(!numbers.includes(n))continue;
    const file=path('-submit-'+n+'-'+prior.combat.turnIndex);
    writeFileSync(file,JSON.stringify({state:prior,profile:run.getProfile(),expected:x}));
    console.log(n,prior.combat.turnIndex,r.bossStateBefore?.id,r.finalPower,r.actualHpLoss,r.killed,r.frostCrystalResult?.brokenCrystalCount);
  }
}
