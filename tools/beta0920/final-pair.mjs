// The S4 branches can both lose at #48. Independently replay the fixed
// final three battles with / without the last purchase, recording first drift.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {start,send} from '../../tests/helpers/starter096.js';
import {RunController} from '../../src/game/runController.js';
import assert from 'node:assert/strict';
const [root,out]=process.argv.slice(2);
const rows=[];
for(const difficulty of [1,2]){
  const main=start('traveler',{seed:'school-7',difficulty});
  const tape=JSON.parse(readFileSync(join(root,'school-7-'+difficulty+'.json'),'utf8').replaceAll('__RUN__',main.getState().runId));
  const entry=tape.findIndex(c=>c.type==='SHOP_SERVICE'&&c.shopId.endsWith('.stage.final'));
  assert.ok(entry>0&&tape[entry].serviceKind==='POLISH'&&tape[entry+1].type==='LEAVE_SHOP');
  for(const cmd of tape.slice(0,entry))send(main,cmd.type,cmd);
  const snapshot=main.getState();
  assert.equal(snapshot.status,'SHOP');
  for(const buy of [true,false]){
    const c=new RunController({profile:main.getProfile()});
    send(c,'RESUME_RUN',{state:structuredClone(snapshot)});
    let sum=0,damage=0,hit=0;
    for(const [i,original] of tape.entries()){
      if(i<entry+Number(!buy))continue;
      // Fresh optimistic concurrency metadata is required after skipping a
      // purchase. Card / shop / operation / attack identifiers stay intact.
      const cmd={...original};
      if(!buy&&cmd.expectedRevision!==undefined)cmd.expectedRevision=c.getState().revision;
      const r=c.dispatch(cmd);
      if(!r.ok){
        console.log('first different command',difficulty,buy,i,cmd.type,r.message);
        rows.push([difficulty,buy?'buy':'pass',c.getState().progress.battleNumber,hit,sum,damage,c.getState().economy.gold,'STOP',i]);
        break;
      }
      if(cmd.type!=='SUBMIT')continue;
      const a=r.resolution;
      hit++;sum+=a.finalPower;damage+=a.actualHpLoss;
      if(a.killed){
        const s=c.getState();
        rows.push([difficulty,buy?'buy':'pass',s.progress.battleNumber,hit,sum,damage,s.economy.gold,'WIN','']);
        sum=damage=hit=0;
      }
    }
  }
}
writeFileSync(join(out,'journeys-final-pair.csv'),'difficulty,branch,battle,attacks,power,damage,goldAtSubmit,end,firstRejectedCommandZeroBased\n'+rows.map(x=>x.join(',')).join('\n')+'\n');
console.table(rows);
assert.ok(rows.filter(r=>r[1]==='buy'&&r[7]==='WIN').length===6);
