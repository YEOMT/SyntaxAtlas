// Local assigned battle state, real browser input and Controller edits only.
// SB_BASE_URL can point at the previous build for an observational --audit.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {boot,settle} from './helpers/battle024.js';
const audit=process.argv.includes('--audit');
const out=process.env.SB_INPUT_OUT??'.local-validation/beta0910/input';
await mkdir(out,{recursive:true});
const screens=[[390,844],[844,390],[360,800],[768,1024],[1024,768],[1366,768],[1920,1080]];
const browser=await chromium.launch();
const errors=[];
try{
 for(const [width,height] of screens){
  if(process.env.SB_WIDTHS&&!process.env.SB_WIDTHS.split(',').includes(String(width)))continue;
  const touch=width<=1024;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  p.setDefaultTimeout(10000);p.setDefaultNavigationTimeout(90000);
  p.on('pageerror',e=>errors.push([width,e.message]));
  await p.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  try{
   await boot(p);
   const cdp=await p.context().newCDPSession(p);
   const finger=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:1}]});
   const press=async(x,y)=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
   const move=(x,y)=>touch?finger('touchMove',x,y):p.mouse.move(x,y);
   const drag=async(a,b,wait=0,finish=true)=>{
    if(touch)await finger('touchStart',...a);else{await p.mouse.move(...a);await p.mouse.down();}
    await move((a[0]+b[0])/2,(a[1]+b[1])/2);
    await move(...b);
    if(wait)await p.waitForTimeout(wait);
    if(finish)await drop();
   };
   const drop=()=>touch?finger('touchEnd'):p.mouse.up();
   const shot=key=>p.screenshot({path:out+'/'+width+'-'+key+'.png'});
   await p.evaluate(async()=>{
    const {renderCombat}=await import('/src/ui/combat.js');
    const {RunController}=await import('/src/game/runController.js');
    const {newProfile}=await import('/src/services/localStore.js');
    const {GUIDED_VERSION}=await import('/src/game/guidedTutorial.js');
    q.reset=()=>{
     q.view?.cleanup();
     q.c=new RunController({profile:{...newProfile('Input QA'),guidedTutorialCompletedVersion:GUIDED_VERSION,firstRuneIntroSeen:true}});
     q.f.checked(q.c,{type:'NEW_RUN',config:{seed:'atlas.099.qa',difficulty:1}});
     q.f.checked(q.c,{type:'START_BATTLE'});q.commands=[];
    };
    q.show=()=>{
     q.view=renderCombat(q.root,q.c.getState(),{
      previous:q.view,canUndo:q.c.canUndoEdit,handSelection:id=>q.c.getHandSelection(id),
      command:cmd=>{q.commands.push(cmd.type);const result=q.f.checked(q.c,cmd);q.show();return result;},
      openOverlay:()=>{}
     });
    };
    q.spot=(sel,i=0,fx=.5,fy=.5)=>{
     const n=document.querySelectorAll(sel)[i];
     if(!n)throw Error('missing '+sel+' '+i);
     const r=n.getBoundingClientRect(),x=r.left+fx*r.width,y=r.top+fy*r.height;
     if(!n.contains(document.elementFromPoint(x,y)))throw Error('covered '+sel+' '+i+' '+[x,y]);
     return [x,y];
    };
    q.hand='.hand-cards>.word-card:not([hidden]) .card-body';
    q.board='.combat-sentence .word-card .card-body';
    q.setup=(board=2,count=6,stage=2)=>{
     q.assign({board,count,stage,round:stage===4?2:1});
     const s=q.c.getState().combat;q.f.assignPiles(q.c,{hand:s.handIds,sentence:s.sentenceSlots});
     q.show();
    };
    q.setup();
   });
   await settle(p);
   const ops=()=>p.evaluate(()=>q.commands);
   const board=i=>p.evaluate(i=>q.spot(q.board,i),i);
   const hand=i=>p.evaluate(i=>q.spot(q.hand,i),i);
   const setup=async(...args)=>{await p.evaluate(a=>q.setup(...a),args);await settle(p);};
   const check=async expected=>assert.deepEqual(await ops(),expected);
   const click=async selector=>press(...await p.evaluate(sel=>q.spot(sel),selector));
   await p.waitForFunction(()=>document.querySelector('.monster-image[data-ready=true]')&&q.art()?.height>1);
   await shot('battle');
   const misses=[];
   for(let round=0;round<20;round++){
    const [start,end]=await p.evaluate(()=>{
     q.commands=[];
     const a=q.spot(q.board);
     const options=Array.from(document.querySelectorAll(q.hand),(_,i)=>q.spot(q.hand,i));
     return [a,options.sort((p,n)=>Math.abs(p[0]-a[0])-Math.abs(n[0]-a[0]))[0]];
    });
    await drag(start,end);
    const next=await p.evaluate(()=>q.spot(q.hand,1));
    await press(...next);
    const result=await p.evaluate(()=>[q.commands,q.c.getState().combat.sentenceSlots.length]);
    if(result[0].join()!=='RETURN_CARD,ADD_CARD'||result[1]!==2){
     misses.push({round,result});await setup(2);
    }
   }
   console.log(JSON.stringify({width,height,touch,fastPairPass:20-misses.length,misses}));
   if(audit)continue;
   assert.deepEqual(misses,[]);
   await extra({width,height,touch,p,assert,drag,move,drop,press,setup,click,check,ops,board,hand,shot,finger});
   console.log(width,height,'additional checks PASS');
  }catch(e){console.error(width,e);errors.push([width,e.message]);await shotError(p,width);}
  finally{await p.close();}
 }
}finally{await browser.close();}
assert.deepEqual(errors,[]);
async function shotError(p,width){await p.screenshot({path:out+'/'+width+'-error.png'}).catch(()=>{});}
async function extra({width,height,touch,p,assert,drag,move,drop,press,setup,click,check,ops,board,hand,shot,finger}){
 const clean=async()=>assert.equal(await p.locator('.drag-source,.drag-ghost,.swap-confirm,.swap-progress,.drop-before,.drop-after,.drop-replace').count(),0);
 // The first new tap after inserting at any boundary must still be delivered.
 for(const index of [0,1,2]){
  await setup(2);
  const before=await p.evaluate(()=>{
   const c=q.c.getState().combat;
   return {hand:c.handIds.slice(0,2),board:c.sentenceSlots.map(s=>s.cardInstanceId)};
  });
  const edge=await p.evaluate(i=>q.spot(q.board,Math.min(i,1),i===2 ? .82 : .18),index);
  await drag(await hand(0),edge);
  await press(...await hand(0));
  await check(['ADD_CARD','ADD_CARD']);
  const expected=before.board.slice();
  expected.splice(index,0,before.hand[0]);
  expected.push(before.hand[1]);
  assert.deepEqual(await p.evaluate(()=>q.c.getState().combat.sentenceSlots.map(s=>s.cardInstanceId)),expected);
  await clean();
 }
 console.log(width,height,'insert then tap 3/3');
 const held=async(from,to)=>{
  await drag(from,to,touch?520:400,false);
  await p.locator('.swap-confirm').waitFor();
  assert.equal(await p.locator('.drop-replace').count(),2);
  if(width===390||width===1366)await shot('swap');
  await drop();
  await check(['SWAP_CARDS']);await clean();
 };
 await setup(2);await held(await board(0),await hand(1));
 const beforeUndo=await p.evaluate(()=>q.c.getState().combat.handIds);
 await click('#undo-edit');
 await check(['SWAP_CARDS','UNDO']);
 assert.notDeepEqual(await p.evaluate(()=>q.c.getState().combat.handIds),beforeUndo);
 await setup(2);
 await drag(await hand(0),await board(1));
 await check(['ADD_CARD']);
 await p.keyboard.press('Control+z');
 await check(['ADD_CARD','UNDO']);
 await setup(0);await click(qHand());
 await check(['ADD_CARD']);
 await click('#clear-sentence');await click('#undo-edit');
 await check(['ADD_CARD','CLEAR_SENTENCE','UNDO']);
 await setup(6);
 await drag(await hand(0),await board(0),touch?500:400,false);
 await p.locator('.swap-confirm').waitFor();
 await move(...await board(1));await drop();
 await check(['ADD_CARD']);await clean();
 await setup(12);
 const origin=await board(0);
 await drag(origin,[origin[0]+18,origin[1]],0,false);
 await move(...origin);
 if(touch)await finger('touchCancel');else await drop();
 await check([]);await clean();
 // Use the middle of a visible row for capacity tests, away from the
 // outer scroll bands (which intentionally move a long board).
 const middleCard=()=>p.evaluate(()=>{
  const area=document.querySelector('.combat-sentence').getBoundingClientRect();
  const nodes=[...document.querySelectorAll(q.board)];
  const centers=nodes.map(node=>{const r=node.getBoundingClientRect();return Math.abs(r.y+r.height/2-area.y-area.height/2);});
  return q.spot(q.board,centers.indexOf(Math.min(...centers)));
 });
 await setup(23);await drag(await hand(0),await middleCard());
 await check(['ADD_CARD']);
 await setup(24);
 await drag(await hand(0),await middleCard());
 await check([]);
 const middle=await middleCard();
 await held(await hand(0),middle);
 if(touch&&width<height){
  await setup(24);
  const range=await p.locator('.combat-sentence').evaluate(el=>el.scrollHeight-el.clientHeight);
  if(range>0){
   const a=await board(6);
   await drag(a,[a[0],a[1]-range-50]);
   await check([]);
   assert.ok(await p.locator('.combat-sentence').evaluate(el=>el.scrollTop>0));
   await clean();
  }
 }
 await setup(2,6,4);
 await click('.comma-tool');
 await p.locator('.comma-tool[aria-pressed=true]').waitFor();
 await click(qBoard());
 await check(['SET_COMMA']);await click('#undo-edit');
 await check(['SET_COMMA','UNDO']);
 assert.equal(await p.locator('.comma-marker').count(),0);
 await setup(2);
 await click('.rune-info');await p.locator('.rune-reader').waitFor();
 await click('.rune-backward');
 assert.equal(await p.evaluate(()=>q.c.getState().runes.orderedInstanceIds[1]),'qa.discards');
 await p.keyboard.press('Escape');
 await p.locator('.rune-reader').waitFor({state:'detached'});
 await clean();
}
function qHand(){return '.hand-cards>.word-card:not([hidden]) .card-body';}
function qBoard(){return '.combat-sentence .word-card .card-body';}
