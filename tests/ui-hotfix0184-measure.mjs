// Three-checkout same-state measurement; output is evidence, not a game fixture.
import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const phase=process.argv[2],port=process.argv[3],out=`.local-validation/v0184-hotfix/${phase}`;
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const rows=[],errors=[];
const cases=[[1920,1080],[1440,900],[1280,720],[1366,1024],[1180,820],[1024,768],[1024,600],[932,430],[844,390],[844,310],[667,375],[390,690],[320,480]];
try{for(const [width,height] of cases.filter(([w,h])=>!process.env.HOTFIX_MEASURE_SIZE||process.env.HOTFIX_MEASURE_SIZE===w+'x'+h)){
 const page=await browser.newPage({viewport:{width,height},hasTouch:width<1400,isMobile:width<1000});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${port}/?debug=1#lobby`);await page.locator('#start-run').waitFor();await page.evaluate(mountCombatQA);
 await page.addStyleTag({content:'.monster-art-motion{animation:none!important}'});
 for(const [stageId,roundIndex] of [['stage.01',0],['stage.01',2],['stage.02',0],['stage.02',3],['stage.03',4]]){
  await page.evaluate(({stageId,roundIndex})=>{q.reset();const s=q.c.getState();s.progress.stageId=stageId;s.progress.roundIndex=roundIndex;q.c._beginBattle(s);s.combat.sentenceSlots=s.activeCardIds.slice(0,4).map(cardInstanceId=>({cardInstanceId,selection:null}));s.combat.handIds=s.activeCardIds.slice(4,14);s.combat.drawIds=s.activeCardIds.filter(id=>!s.combat.handIds.includes(id)&&!s.combat.sentenceSlots.some(x=>x.cardInstanceId===id));s.combat.discardIds=[];for(let i=0;i<4;i++)s.cardInstances[s.activeCardIds[i]].polishLevel=i;q.c._state=s;q.show();},{stageId,roundIndex});
  await page.waitForFunction(()=>document.querySelector('.monster-image')?.dataset.ready==='true');await page.waitForTimeout(70);
  const row=await page.evaluate(async()=>{const actual=performance.getEntriesByType('resource').map(x=>x.name).filter(url=>new URL(url).pathname==='/src/ui/monsterArt.js').at(-1),{monsterViewFor}=await import(actual),r=n=>n?.getBoundingClientRect().toJSON(),sel=s=>r(document.querySelector(s)),n=document.querySelector('.enemy-avatar'),state=q.c.getState();return{enemy:state.combat.enemyState.enemyId,kind:state.combat.enemyState.kind,body:monsterViewFor(n).visibleRect(),stage:sel('.enemy-area'),slot:sel('.monster-slot'),left:sel('.enemy-tactics'),right:sel('.enemy-info'),board:sel('.combat-sentence'),guide:sel('.battle-target-guide'),guideChildren:[...document.querySelector('.battle-target-guide').children].map(n=>({text:n.textContent,rect:r(n)})),scale:document.querySelector('.monster-art-motion').style.getPropertyValue('--monster-scale'),bodyTarget:document.querySelector('.monster-art-motion').dataset.bodyTarget,hand:[...document.querySelectorAll('.hand-cards>.word-card:not([hidden])')].map(r),card:sel('.combat-sentence .word-card'),state:JSON.stringify(state)};});
  rows.push({width,height,...row});
  if([[1440,900],[1024,600],[844,390],[844,310],[390,690]].some(([w,h])=>width===w&&height===h)&&stageId==='stage.01'&&[0,2].includes(roundIndex))await page.screenshot({path:`${out}/${width}x${height}-${row.kind}.png`});
 }
 await page.close();console.log('MEASURE',phase,width,height);
}}finally{await fs.writeFile(`${out}/measurements.json`,JSON.stringify({rows,errors},null,2));await browser.close();}
