// Assigned G19 board, real pointer actions, versioned controller and score presentation.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
import {attack} from './helpers/attack098.js';

const out=process.argv[2]??'.local-validation/beta0920/browser';
mkdirSync(out,{recursive:true});
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const runes=['roseQuartz','gerund','svoc'];
let board;
const original=attack(1,1,'I find reading books useful.',{runes,inspectEdit:c=>{board=c.getState();}});
assert.equal(original.postRuneScore,3034);
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],browser=await chromium.launch(),errors=[];
try{
 for(const [width,height] of [[390,844],[667,375],[768,1024],[1024,768],[1440,900]]){
  const touch=width<1200;
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base,{timeout:120000});
  await p.locator('#start-run').waitFor({timeout:90000});
  await p.evaluate(mountCombatQA);
  await p.evaluate(async state=>{
   q.c._state=state;q.show();
   await document.fonts.ready;
   q.openRunes=(await import('/src/ui/runes.js')).openEquippedRunes;
  },board);
  p.setDefaultTimeout(12000);
  const loc=s=>p.locator(s).first(),press=s=>touch?loc(s).tap():loc(s).click();
  const dialog='dialog[open].rune-reader';
  const shot=name=>p.screenshot({path:out+'/'+width+'-'+name+'.jpg',quality:86});
  await press('.rune-title-action:visible');
  await loc(dialog).waitFor();
  assert.equal(await p.locator('.equipped-row').count(),3);
  const help=loc('.reader-help');
  await help.scrollIntoViewIfNeeded();
  await shot('list');
  assert.match(await help.innerText(),/더하기 룬을 앞에/);
  for(const [key,clicks] of [['roseQuartz',2],['gerund',1]]){
   await press('.equipped-row[data-instance="'+key+'"]');
   await loc('.reader-order').waitFor();
   assert.match(await loc(dialog).innerText(),/뒤의 배율/);
   if(clicks===2)await shot('detail');
   for(let i=0;i<clicks;i++)await press('.rune-backward');
   await press('.rune-back');
  }
  await press(dialog+' footer .quiet');
  await loc(dialog).waitFor({state:'detached'});
  const order=await p.evaluate(()=>q.c.getState().runes.orderedInstanceIds);
  assert.deepEqual(order,[...runes].reverse());
  await press('#attack-submit');
  await p.waitForFunction(()=>q.resolution&&!q.presenting,null,{timeout:45000});
  const metrics=await p.evaluate(()=>{
   const r=q.resolution;
   return {runes:r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),
    score:r.postRuneScore,events:q.events.map(e=>e.id),expected:r.scoreTimeline.map(e=>e.eventId),
    attacks:q.c.getState().stats.attacks};
  });
  assert.deepEqual(metrics.runes,order.map(r=>'rune.'+r));
  assert.equal(metrics.score,2611);assert.equal(metrics.attacks,1);
  assert.deepEqual(metrics.events,metrics.expected);
  await p.evaluate(()=>q.openRunes(q.c.getState(),{readonly:true}));
  assert.doesNotMatch(await loc(dialog).innerText(),/더하기|바꿀 수|이동하세요/);
  console.log(width,height,metrics.score,metrics.events.length);
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
