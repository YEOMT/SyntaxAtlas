// Supply the states directory produced by the 0.9.19 command replay (--all).
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const [fixtures,out='.local-validation/beta0919/battle',mode]=process.argv.slice(2);
const important=[1,3,17,27,37,42,47,48,49,50];
const sizes=[[390,844],[768,1024],[667,375],[1024,768],[1440,900],[320,568],[844,390],[1366,768]];
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],browser=await chromium.launch(),errors=[],rows=[];
mkdirSync(out,{recursive:true});
try{
 const pages=new Map();
 for(const [i,[width,height]] of sizes.entries()){
  const touch=width<1200;
  const p=pages.get(touch)??await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
  if(!pages.has(touch)){
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base,{timeout:180000});await p.locator('#start-run').waitFor({timeout:120000});
   await p.evaluate(async()=>{
    const {mountCombatQA}=await import('/tests/helpers/combat-ui-browser.js');await mountCombatQA();
    q.attack=(await import('/tests/helpers/attack098.js')).attack;
    q.open=(await import('/src/ui/overlays.js')).openRecentAttack;
    q.measure=selector=>{
     const node=q.root.querySelector(selector),r=node.getBoundingClientRect();
     return [r.x,r.y,r.width,r.height].map(Math.round);
    };
   });
   pages.set(touch,p);
  }else await p.setViewportSize({width,height});
  await p.waitForFunction(w=>Math.abs(visualViewport.width-w)<2,width);
  await p.waitForTimeout(120);
  const press=l=>touch?l.tap():l.click();
  const shot=part=>p.screenshot({path:resolve(out,width+'-'+part+'.jpg'),quality:85});
  const ns=i>=5||mode==='quick'?[17]:mode==='actions'?important:Array.from({length:50},(_,j)=>j+1);
  for(const n of ns){
   const state=readFileSync(resolve(fixtures,'BATTLE-'+n+'.json'),'utf8');
   const row=await p.evaluate(async txt=>{
    const {state}=JSON.parse(txt);q.show(false,state);
    await document.fonts.ready;
    await Promise.allSettled([...q.root.querySelectorAll('img')].map(i=>i.decode()));
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
    const actions=['.prepare-button','#attack-submit','#discard-selected'];
    const regions=['.game-header','.enemy-area','.rune-panel','.sentence-area','.hand-section','.word-card','.board-heading','.combat-sentence','.portrait-info-band',...actions];
    const failed=actions.filter((s,i)=>{
     const b=q.root.querySelector(s),r=b.getBoundingClientRect();
     return !r.width||!r.height||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||b.disabled!==(i===1||i===2&&!state.combat.exchangesRemaining);
    });
    return {failed,boxes:regions.map(q.measure)};
   },state);
   rows.push({width,n,...row});
   if(n===17)await shot('combat');
   if(important.includes(n)&&mode!=='quick'){
    const guide=p.locator('.battle-guide-actions .boss-guide-button');
    assert.equal(await guide.count(),[1,3,50].includes(n)?0:1,'guide availability '+n);
    for(const target of [p.locator('.battle-guide-actions .target-grammar'),guide]){
     if(!await target.count())continue;
     await press(target);
     const dialog=p.locator('dialog[open]');
     await dialog.waitFor();
     assert.ok((await dialog.innerText()).length>10);
     await press(dialog.locator('.dialog-header button').first());
     await dialog.waitFor({state:'detached'});
    }
   }
  }
  console.log(width,ns.length,rows.filter(r=>r.width===width&&r.failed.length).length,JSON.stringify(rows.at(-1).boxes));
  if([390,667,1440].includes(width)){
   await p.evaluate(()=>{
    const {controller}=q.attack(1,42,'He needs friend.',{returnController:true});
    q.open(controller.getState(),controller.getProfile());
   });
   const dialog=p.locator('dialog[open]');
   await press(dialog.locator('.dictionary-entry summary').first());
   await p.waitForTimeout(200);
   await shot('credit');
   await press(dialog.getByRole('button',{name:'고쳐보기',exact:true}).first());
   await p.waitForTimeout(200);await shot('practice');
   await p.keyboard.press('Escape');await p.keyboard.press('Escape');
   await dialog.waitFor({state:'detached',timeout:4000});
  }
 }
 writeFileSync(resolve(out,'boxes.json'),JSON.stringify({rows,errors}));
 assert.deepEqual(errors,[]);assert.deepEqual(rows.filter(r=>r.failed.length),[]);
}finally{await browser.close();await server.close();}
