// Local-only assigned encounters F1–F5, with real controller submission and
// settlement. Screenshots are deliberately separate from the timing gate.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const out=process.env.SB_FX_DIR??'.local-validation/beta0910/engine/fx';
const legacy=process.argv.includes('--before');
const url=process.env.SB_BASE_URL??'http://127.0.0.1:'+(legacy?5269:5270)+'/';
assert.equal(new URL(url).hostname,'127.0.0.1');
await mkdir(out,{recursive:true});
const cases=[
 [1,38,'I know where you live.','clauseLink',449,1366,768],
 [2,38,'I run very fast and you work very hard.','adverbs clauseLink sv longSentence',6988,390,844,{9:'hard.adverb.base'}],
 [3,46,'She is very honest and really healthy and he is really honest and very healthy and they are really honest and very healthy.','roseQuartz adverbs clauseLink longSentence',9934,768,1024],
 [4,46,'Seeing you, I have read the good book that was written by her.','roseQuartz moonstone pinkDiamond',31029,844,390,{2:'you.object',5:'read.pp',13:'she.object'}],
 [5,46,'Seeing you, I have read the good book that was written by her.','roseQuartz moonstone pinkDiamond unrealPresent',108601,1920,1080,{2:'you.object',5:'read.pp',13:'she.object'}]
];

async function setup({test,speed,staticMode,live}){
 const [id,battle,text,gear,,,,forced={}]=test;
 const {RunController}=await import('/src/game/runController.js');
 const {newProfile}=await import('/src/services/localStore.js');
 const {GUIDED_VERSION}=await import('/src/game/guidedTutorial.js');
 const {registryForVersion,formsForCard}=await import('/src/data/language/index.js');
 const profile={...newProfile('FX'),guidedTutorialCompletedVersion:GUIDED_VERSION,firstRuneIntroSeen:true,
   difficulty2Unlocked:true,storyClearCount:1,finalClearIds:['qa.final']};
 const c=q.c=new RunController({profile});
 const send=(type,params={})=>q.f.checked(c,{type,...params});
 send('NEW_RUN',{config:{difficulty:2,seed:'syntax-atlas-qa-099',vocabularyMode:'FREE',starterDeckId:'traveler'}});
 const s=c.getState(),registry=registryForVersion(s);
 s.progress={stageId:battle===38?'stage.09':'stage.10',roundIndex:battle===38?0:3,battleNumber:battle,contentBoundary:null};
 s.runes.orderedInstanceIds=gear.split(' ');s.runes.slotLimit=4;
 s.runes.instances=Object.fromEntries(s.runes.orderedInstanceIds.map(instanceId=>[instanceId,{instanceId,runeId:'rune.'+instanceId,level:3}]));
 const forms=registry.cards.filter(card=>card.runtimeReady&&card.lexemeId).flatMap(card=>
  formsForCard(card.id,{registry}).map(f=>({...f,cardDefId:card.id})));
 const words=text.toLowerCase().replace(/\.$/,'').split(' ');
 const slots=words.map((word,i)=>{
  const f=forms.find(form=>form.surface.toLowerCase()===word.replace(/,$/,'')&&(!forced[i+1]||form.id==='form.'+forced[i+1]));
  if(!f)throw Error(word);
  const instanceId='probe.F'+id+'.'+i;
  s.cardInstances[instanceId]={instanceId,cardDefId:f.cardDefId,polishLevel:0,specialEffectId:null};
  s.activeCardIds.push(instanceId);
  return {cardInstanceId:instanceId,selection:f.id};
 });
 c._beginBattle(s);c._state=s;
 q.f.assignPiles(c,{sentence:slots});
 const comma=words.findIndex(w=>w.endsWith(','));
 if(comma>=0)send('SET_COMMA',{afterCardInstanceId:slots[comma].cardInstanceId});
 q.audio.configure({muted:staticMode,bgmVolume:0,volume:1});
 const analyzer=q.audio.context.createAnalyser(),samples=new Float32Array(512);
 q.audio.sfx.connect(analyzer);
 q.command=async cmd=>{
  const before=c.getState(),receipt=q.f.checked(c,cmd).resolution;
  const result={scores:[],cues:[],hits:0,errors:[],peak:0,flights:0};
  const committed=JSON.stringify(c.getState());
  if(c.dispatch({type:'SUBMIT'}).ok)throw Error('Second submit');
  q.show(true,before);q.view.beginPresentation();
  const audio=new Proxy(q.audio,{get(target,key){
   if(key==='playScoreCue'||key==='playBreakthrough'||key==='playChargeEcho')return (...args)=>{
    const played=target[key](...args);
    result.cues.push([key,key==='playScoreCue'?args[0].eventId:key==='playBreakthrough'?args[0]:'echo',played]);
    return played;
   };
   return typeof target[key]==='function'?target[key].bind(target):target[key];
  }});
  const a=q.p.createDOMPresentation(q.view.element,{audio});
  const find=s=>document.querySelector(s),label=()=>find('.score-overlay-label');
  const wrapper=(key,fn)=>{
   const original=a[key];
   a[key]=(...args)=>{const value=original(...args);fn(...args);return value;};
  };
  let frame,current,rate=speed;
  const sample=()=>{
   analyzer.getFloatTimeDomainData(samples);
   for(const value of samples)result.peak=Math.max(result.peak,Math.abs(value));
   if(current&&find('.score-overlay-number')?.textContent===String(current.after))current.visible=true;
   frame=requestAnimationFrame(sample);
  };
  sample();
  a.onError=e=>result.errors.push(e.message);
  wrapper('flyRune',()=>result.flights++);
  wrapper('onScore',(e,{cue})=>{
   if(!cue.actualDurationMs)return;
   const node=label(),box=node.getBoundingClientRect();
   current={type:e.phase,id:e.eventId,after:e.after,kind:cue.cueKind,beat:cue.actualDurationMs,
    delta:find('.score-overlay-delta').textContent,text:node.textContent,
    fits:box.top>=0&&box.bottom<=innerHeight+1&&box.left>=-1&&box.right<=innerWidth+1,
    shrinks:find('.score-overlay-number').getAnimations().some(a=>a.effect.getKeyframes().some(f=>/scale\(0?\.9[34]\)/.test(f.transform)))};
   result.scores.push(current);
   if(id===1&&e.phase==='RESISTANCE'||id===2&&e.sourceId==='rune.adverbs'&&e.runeOrdinal===2)window.captureFrame();
   if(live&&e.runeOrdinal===1)rate=1.5;
   if(live&&e.runeOrdinal===3)rate=2;
  });
  wrapper('charge',()=>{
   const glyph=find('.combat-impact-sigil');
   result.charge={text:label().textContent,glyph:!!glyph,animated:!!glyph?.getAnimations().length,
    pieces:document.querySelectorAll('.combat-impact-fracture').length,
    hp:find('[data-presentation=hp]').textContent};
   if(id===5&&!staticMode)window.captureFrame();
  });
  wrapper('impact',()=>{result.hits++;result.damage=label().textContent;});
  const shown=await q.p.playAttack(receipt,a,{speed,reducedMotion:staticMode,readSpeed:()=>rate});
  cancelAnimationFrame(frame);q.audio.sfx.disconnect(analyzer);
  result.stable=committed===JSON.stringify(c.getState());
  send('FINISH_PRESENTATION',{attackId:receipt.attackId});
  result.once=!c.dispatch({type:'FINISH_PRESENTATION',attackId:receipt.attackId}).ok&&c.getState().stats.attacks===1;
  q.show();
  q.result={...result,outcome:shown.status,plan:shown.plannedDuration,power:receipt.finalPower,
   hpBefore:receipt.enemyHpBefore,loss:receipt.actualHpLoss,
   residual:document.querySelectorAll('.score-overlay,.combat-impact-stage,.rune-fx-node').length};
 };
 q.show();await q.view.imagesReady;await document.fonts.ready;
}

const browser=await chromium.launch(),errors=[],results=[];
try{
 for(const test of [...cases,...legacy?[]:[cases[4],cases[1]]]){
  const [id,,,,power,w,h]=test,touch=w<=1024;
  const live=results.length===6,staticMode=results.length===5;
  const name='F'+id+(staticMode?'-reduced-muted':live?'-speed':'');
  const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  let capture;
  await page.exposeFunction('captureFrame',()=>{capture??=page.screenshot({path:out+'/'+name+'.png'});});
  await page.goto(url+'?debug=1#lobby');
  const press=l=>touch?l.tap():l.click();
  await press(page.locator('#player-name'));
  await page.evaluate(mountCombatQA);
  await page.evaluate(setup,{test,speed:live||id===1||id===2||id===5?1:2,staticMode,live});
  await press(page.locator('#attack-submit'));
  await page.waitForFunction(()=>q.result,null,{timeout:30000});
  await capture;
  const r=await page.evaluate(()=>q.result);
  results.push({name,...r});
  console.log(name,r.outcome,r.plan,r.power,r.loss,r.hits,r.peak,r.errors);
  await writeFile(out+'/'+name+'.json',JSON.stringify(r,null,2));
  assert.deepEqual(errors,[]);assert.deepEqual(r.errors,[]);
  assert.deepEqual([r.outcome,r.power,r.hits,r.once,r.stable,r.residual],['FINISHED',power,1,true,true,0]);
  assert.equal(parseInt(r.charge.hp),r.hpBefore);
  assert.equal(r.peak>0,!staticMode);
  assert.ok(r.scores.every(s=>s.visible&&s.fits),JSON.stringify(r.scores.filter(s=>!s.visible||!s.fits)));
  assert.deepEqual(r.cues.filter(([k])=>k==='playScoreCue').map(([,key])=>key),
   r.scores.filter(s=>s.kind!=='NEUTRAL'&&s.kind!=='PIERCE').map(s=>s.id));
  assert.ok(r.cues.every(([, ,played])=>played===!staticMode));
  if(id===1){
   const e=r.scores.find(s=>s.type==='RESISTANCE');
   assert.deepEqual([e.kind,e.after,e.beat,e.shrinks],[legacy?'LOSS':'PIERCE',449,480,legacy]);
   if(!legacy)assert.deepEqual([e.text,e.delta],['남은 저항 20%','−113']);
   assert.equal(r.charge.text,'저항 관통! 40% → 20%');
   assert.equal(r.charge.pieces,2);
   assert.deepEqual(r.cues.filter(([k])=>k==='playBreakthrough'),[['playBreakthrough','PIERCE',true]]);
  }
  const runes=r.scores.filter(s=>s.type==='RUNES');
  assert.equal(r.flights,runes.length);
  if(id===2){
   assert.deepEqual(runes.slice(0,4).map(s=>s.beat),legacy?[320,360,360,360]:live?[320,173,147,100]:[320,260,220,200]);
   if(!legacy)assert.deepEqual([runes[1].text,runes[1].delta],['비취 2/4 · fast','+80']);
  }
  if(id===3)assert.equal(r.plan,legacy?7981:7261);
  if(id>=4)assert.equal(r.loss,3800);
  const high=id===5&&!legacy;
  assert.equal(r.charge.glyph,high);assert.equal(r.charge.animated,high&&!staticMode);
  assert.equal(r.cues.filter(([k])=>k==='playChargeEcho').length,high?1:0);
  await page.close();
 }
}finally{await browser.close();}
