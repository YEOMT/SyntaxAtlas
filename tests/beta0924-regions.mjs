// Vite only. Render real entry views without mutating a live profile.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {boot,settle} from './helpers/battle024.js';

const before=process.argv.includes('--before');
const out=(process.env.SB_REVIEW_DIR||'.local-validation/beta0924')+'/'+(before?'before':'after');
await mkdir(out,{recursive:true});
const names=[["시작의 초원","Meadow of Beginnings"],["전달의 항구","Harbor of Messages"],["시간의 협곡","Canyon of Time"],["이음의 하늘섬","Sky Isles of Connection"],["소원의 사막","Desert of Wishes"],["거울의 설원","Snowfields of Mirrors"],["잿불 동굴","Ember Caverns"],["고대의 수로도시","Ancient City of Waterways"],["몽환의 대서고","Grand Library of Dreams"],["별의 회랑","Corridor of Stars"],["언어의 근원","The Origin of Language"]];
const sizes=[[390,844],[360,740],[844,390],[820,1180],[1180,820],[1366,768],[1920,1080]];
const browser=await chromium.launch();
const all=[];
try{
 for(const [width,height] of sizes){
  const touch=width<1300;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
  p.setDefaultTimeout(7000);
  await boot(p);
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('DOM.enable');await cdp.send('CSS.enable');
  const fonts=async selector=>{
   const {root}=await cdp.send('DOM.getDocument');
   const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector});
   return (await cdp.send('CSS.getPlatformFontsForNode',{nodeId})).fonts.map(f=>f.postScriptName||f.familyName);
  };
  for(let n=1;n<=11;n++){
   const file=width+'-'+String(n).padStart(2,'0');
   await p.evaluate(async n=>{
    const {renderIntro}=await import('/src/ui/progression.js');
    q.view?.cleanup();q.view=null;q.previous?.();
    const s=q.c.getState();
    s.status='STAGE_INTRO';s.combat=s.entryChoice=s.waterwaysEntryChoice=s.shop=null;
    s.progress={stageId:n===11?'stage.final':'stage.'+String(n).padStart(2,'0'),roundIndex:0,
     battleNumber:[0,1,4,8,13,18,23,28,33,38,43,48][n],contentBoundary:null};
    q.entered=0;
    q.previous=renderIntro(q.root,s,{viewer:q.c.getProfile(),onStart:()=>q.entered++,onLobby(){},onSaves(){},onDictionary(){}});
   },n);
   await p.locator('.scene-backdrop[data-ready=true]').waitFor({state:'attached'});
   await settle(p);
   await p.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))));
   const result=await p.evaluate(()=>{
    const rect=sel=>{
     const node=document.querySelector(sel);
     if(!node)return null;
     const {left,top,right,bottom}=node.getBoundingClientRect(),css=getComputedStyle(node);
     const range=document.createRange();range.selectNodeContents(node);
     const glyphs=range.getBoundingClientRect();
     const visible=left>=-1&&right<=innerWidth+1&&top>=-1&&bottom<=innerHeight+1&&
      glyphs.left>=-1&&glyphs.right<=innerWidth+1&&glyphs.width<=node.clientWidth+1&&css.opacity==='1';
     return {text:node.textContent,px:parseFloat(css.fontSize),color:css.color,top,bottom,visible,
      single:range.getClientRects().length===1};
    };
    return {en:rect('.region-english'),ko:rect('.intro-page h1'),desc:rect('.intro-page>p'),
     nav:rect('.topbar'),button:rect('.intro-footer .primary'),screen:[innerWidth,innerHeight]};
   });
   result.ko.font=await fonts('.intro-page h1');
   if(result.en)result.en.font=await fonts('.region-english');
   await p.screenshot({path:out+'/'+file+'.jpg',quality:86});
   const btn=p.locator('.intro-footer .primary');
   if(touch)await btn.tap();else await btn.click();
   const {ko,en,nav,button,desc}=result;
   const passed=await p.evaluate(()=>q.entered===1)&&ko.visible&&ko.single&&button.visible&&desc.visible&&
    ko.bottom<=desc.top+1&&desc.bottom<button.top&&ko.font.some(f=>/Hahmlet/.test(f))&&
    (before||ko.text===names[n-1][0]&&en?.text===names[n-1][1]&&en.px/ko.px>=.32&&en.px/ko.px<=.40&&en.visible&&en.single&&en.top>=nav.bottom&&en.bottom<=ko.top+1&&en.font.some(f=>/Cinzel/.test(f))&&
     (n!==11||ko.text==='언어의 근원'&&en.text==='The Origin of Language'));
   if(!passed)console.log(file,JSON.stringify(result));
   all.push({file,passed,...result});
  }
  console.log(width,all.length);
  await p.close();
 }
}finally{
 await writeFile(out+'/views.json',JSON.stringify(all,null,2));
 await browser.close();
}
assert.equal(all.length,77);
if(!before)assert.equal(new Set(all.map(x=>x.en.color)).size,11);
if(!before)assert.equal(all.filter(x=>x.passed).length,77);
