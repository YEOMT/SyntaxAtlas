// Designated paid and free offers on a short phone. Observe the production
// effects bus after trusted taps, not a second context or a scheduled sound.
import {createServer} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const out='.local-validation/beta0915/picker';
await mkdir(out,{recursive:true});
const server=await createServer({
 base:'/',server:{host:'127.0.0.1',port:0,watch:null,hmr:false},
 optimizeDeps:{noDiscovery:true,include:[]}
});
await server.listen();
const url=server.resolvedUrls.local[0],browser=await chromium.launch(),rows=[];
try{
 const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true});
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.goto(url,{timeout:120000});
 await page.locator('#start-run').waitFor();
 await page.evaluate(async()=>{
  const {audio}=await import('/src/services/audio.js');
  const {shop099}=await import('/tests/helpers/shop099.js');
  const {renderShop}=await import('/src/ui/shop.js');
  const {renderReward,renderBetween}=await import('/src/ui/progression.js');
  const {showTransactionFeedback}=await import('/src/ui/transactionFeedback.js');
  const {RunController}=await import('/src/game/runController.js');
  const {newProfile}=await import('/src/services/localStore.js');
  const root=document.querySelector('#app');
  window.qaAudio=audio;
  let stop,fx;
  const play=audio.playPolish.bind(audio);
  audio.playPolish=opts=>{
   stats.audio++;
   stats.state=audio.context.state;
   stats.started=play(opts);
   return stats.started;
  };
  window.listen=()=>{
   const analyser=audio.context.createAnalyser();
   analyser.fftSize=32768;
   audio.sfx.connect(analyser);
   const samples=new Float32Array(analyser.fftSize);
   let frame;
   function measure(){
    analyser.getFloatTimeDomainData(samples);
    stats.peak=Math.max(stats.peak,...samples);
    frame=requestAnimationFrame(measure);
   }
   measure();
   window.finish=()=>{
    cancelAnimationFrame(frame);
    audio.sfx.disconnect(analyser);
    return {...stats,notes:document.querySelectorAll('.polish-success').length};
   };
  };
  window.prepare=({id,level,paid})=>{
   stop?.();fx?.();window.stats={audio:0,peak:0,commands:0};
   const c=paid?shop099():new RunController({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1'}});
   if(!paid){
    c.dispatch({type:'NEW_RUN',config:{seed:'packet0'}});
    c.dispatch({type:'START_BATTLE'});
    const s=c.getState();
    s.progress={stageId:'stage.02',roundIndex:0,battleNumber:4,contentBoundary:null};
    s.combat=null;c._beginBattle(s);s.combat.enemyState.hp=0;c._settleVictory(s);c._state=s;
   }
   const target=c._state.activeCardIds[0];
   Object.assign(c._state.cardInstances[target],{cardDefId:'card.operation.'+id,polishLevel:level});
   const before=c.getState();
   function command(cmd){
    stats.commands++;
    const result=c.dispatch(cmd),after=c.getState();
    if(!result.ok)throw Error(result.message);
    stop();
    stop=paid?renderShop(root,after,{onSaves(){}}):renderBetween(root,after,{viewer:c.getProfile()});
    // A replayed receipt must not play or display the success a second time.
    fx=showTransactionFeedback(root,before,after,result,cmd,{audio});
    showTransactionFeedback(root,before,after,result,cmd,{audio});
    stats.cost=before.economy.gold-after.economy.gold;
    stats.level=after.cardInstances[target].polishLevel;
    return result;
   }
   stop=(paid?renderShop:renderReward)(root,before,{command,settings:{effectsOff:true},onSaves(){}});
  };
 });
 for(const opts of [{id:'exchange',level:1,paid:true},{id:'prepositionSearch',level:0,paid:false}]){
  await page.evaluate(o=>prepare(o),opts);
  await page.locator((opts.paid?'':'dialog[open] ')+'[data-service-kind=POLISH] button').first().tap();
  await page.locator('dialog[open] [data-target-id]').first().tap();
  const layout=await page.evaluate(()=>{
   const q=s=>document.querySelector('dialog[open] '+s);
   return {
    list:q('.service-list').clientHeight,card:q('.service-tile').offsetHeight,
    summary:q('.service-selection').textContent,footer:q('.dialog-footer').getBoundingClientRect().bottom,
    overflow:q('.service-list').scrollWidth-q('.service-list').clientWidth
   };
  });
  await page.waitForFunction(()=>qaAudio.context?.state==='running'&&qaAudio.context.currentTime>.1);
  await page.evaluate(()=>listen());
  await page.screenshot({path:out+'/'+opts.id+'.png'});
  await page.locator('#confirm-card-service').tap();
  await page.waitForFunction(()=>stats.peak>0,null,{timeout:2500});
  const row={...opts,...layout,...await page.evaluate(()=>finish())};
  rows.push(row);
  console.log(row);
  assert.equal(row.level,opts.level+1);
  assert.ok(row.summary.includes('연마 +'+opts.level+' → +'+row.level));
  assert.match(row.summary,opts.paid?/다시 뽑아 재사용.*8골드/:/최대 2장.*최대 3장.*무료/);
  await page.waitForTimeout(800);
 }
 await writeFile(out+'/recheck.json',JSON.stringify(rows,null,2));
 for(const r of rows){
  assert.equal(r.cost,r.paid?8:0);
  assert.deepEqual([r.commands,r.notes,r.audio],[1,1,1]);
  assert.ok(r.started&&r.peak>0&&r.state==='running');
  assert.ok(r.overflow===0&&r.list>=r.card&&r.footer<=320);
 }
}finally{
 await browser.close();
 await server.close();
}
