// Keep the complete warm-up and measured rows, not just aggregate frame times.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const [dir='.local-validation/beta0912',out='docs/beta0912',sha='working-tree']=process.argv.slice(2);
const data=name=>readFileSync(dir+'/'+name+'/battle.jsonl','utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s));
const before=data('before-fx'),after=data(process.env.SB_CANDIDATE??'after-fx');
// A watchdog abort invalidates the entire nine-trial group, including its warmups.
// Keep the interrupted group in the evidence directory when supplying a full rerun.
if(process.argv[5]){
 const retry=data(process.argv[5]);
 const unfinished=after.findIndex(r=>r.status!=='FINISHED');
 assert.ok(unfinished>=0&&unfinished===after.length-1);
 const interrupted=after.splice(unfinished-(unfinished%9));
 assert.ok(retry.some(r=>r.scene===interrupted[0].scene&&r.speed===interrupted[0].speed&&r.round===1));
 mkdirSync(out,{recursive:true});
 writeFileSync(out+'/overload.jsonl',interrupted.map(r=>JSON.stringify(r)).join('\n')+'\n');
 after.push(...retry);
}
for(const rows of [before,after])assert.equal(rows.length,162);
const label={harbor:'항구 5장',long:'24장 장문',partial:'부분 인정',zero:'0점',ice:'빙결핵 보호',boss:'보스 격파'};
const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
const percentile=(a,p=.5)=>a.length?[...a].sort((a,b)=>a-b)[Math.ceil(a.length*p)-1]:null;
const round=n=>n==null?null:Math.round(n*10)/10;
const csv=['빌드,커밋,기기,화면,이벤트,배속,회차,유형,제출기준_ms,계산완료_ms,첫가산_ms,완성_ms,룬이벤트_ms,명중_ms,HP확정_ms,재입력_ms,보상진입_ms,첫상호작용_ms,AV차이_ms,임계프레임수,증거'];
const summary=[],raw=[];
function collect(rows,version){
 const all=[],bySpeed={},tasks=[];
 for(const row of rows){
  const {scene,speed,events,sounds,round:run}=row;
  assert.equal(row.status,'FINISHED');assert.equal(row.residual+row.voices,0);
  const rune=events.filter(e=>e.phase==='RUNES');
  const lead=sounds.flatMap(s=>{
   const event=events[s.index],frame=s.id==='full_lock'?(event?.lockFrame??event?.frame):event?.frame;
   return frame!=null&&s.target!=null?[round(Math.abs(frame-s.target))]:[];
  });
  if(run>2){all.push(...lead);(bySpeed[speed]??=[]).push(...lead);tasks.push(...row.tasks.map(t=>t[1]));}
  const id=[version,scene,speed,run].join('/');
  csv.push([version,version==='기준'?'791ee357':sha,'Chromium 134 · Windows','1366×768',label[scene],speed,run,run<=2?'예열':'측정',0,row.calc,
     events.find(e=>e.phase==='CARD_BASE')?.at,events.find(e=>e.source==='COMPLETE_SENTENCE')?.at,
     rune.map(e=>e.at).join('|'),row.impact,row.hp,row.ready,row.reward,row.interactive,lead.join('|'),row.tasks.length,id].map(quote).join(','));
  raw.push(JSON.stringify({id,...row}));
 }
 console.log(version,'n',rows.length,'timed audio',all.length,'med/p95',percentile(all),percentile(all,.95),'tasks',tasks.length,'max',Math.max(0,...tasks));
 for(const [speed,a] of Object.entries(bySpeed))console.log(speed,a.length,percentile(a),percentile(a,.95));
}
collect(before,'기준');collect(after,'후보');
for(const scene of Object.keys(label))for(const speed of [1,1.5,2]){
 const groups=[before,after].map(rows=>rows.filter(r=>r.scene===scene&&r.speed===speed));
 if(groups.some(g=>g.length!==9))continue;
 const [a,b]=groups.map(g=>g.slice(2).map(r=>r.ready));
 // Runs have independent UUIDs. Keep battle number and physical frost copy.
 const eventOrder=r=>r.events.map(e=>[e.phase,e.source?.replace(/^frost\.run\.[0-9a-f-]{36}\./,'frost.run.'),e.after]);
 const ids=r=>[r.grade,r.power,r.loss,r.over,r.prevent,r.broken,r.kill,r.plan,eventOrder(r)];
 for(let k=0;k<9;k++)assert.deepEqual(ids(groups[0][k]),ids(groups[1][k]));
 const d=round(percentile(b)-percentile(a)),pass=d<=Math.max(100,percentile(a)*.05);
 summary.push([label[scene],speed,round(percentile(a)),round(Math.max(...a)),round(percentile(b)),round(Math.max(...b)),d,pass?'PASS':'REVIEW']);
}
console.table(summary);
if(summary.length!==18)throw Error('Incomplete sampling: '+summary.length);
mkdirSync(out,{recursive:true});
writeFileSync(out+'/measurements.csv','\uFEFF'+csv.join('\n')+'\n');
writeFileSync(out+'/attacks.jsonl',raw.join('\n')+'\n');
writeFileSync(out+'/timing.md','# 제출부터 정산까지 걸린 시간 (ms)\n\nWindows Chromium 134, 1366×768. 각 9회에서 첫 두 회는 예열, 나머지 7회는 실측이다. 원시값에는 예열도 포함했다.\n\n|장면|배속|기존 중앙|기존 최대|후보 중앙|후보 최대|중앙 차이|목표|\n|--|--:|--:|--:|--:|--:|--:|--|\n'+summary.map(row=>'|'+row.join('|')+'|').join('\n')+'\n');
