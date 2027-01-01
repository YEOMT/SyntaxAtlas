/** Run against local Vite only. Assigned board, real pointer events and controller. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {base,boot,scene,settle} from './helpers/battle024.js';

assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname));
const browser=await chromium.launch();
const errors=[];
try{
  const p=await browser.newPage({viewport:{width:568,height:320},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'});
  await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  p.on('pageerror',e=>errors.push(e.message));
  await boot(p);
  const client=await p.context().newCDPSession(p);
  const finger=(type,point)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{x:point[0],y:point[1],id:1}]:[]});
  const setup=async()=>{
    await p.evaluate(()=>{
      q.assign({stage:2,round:1,board:23,count:6});
      const s=q.c.getState().combat;
      q.f.assignPiles(q.c,{hand:s.handIds,sentence:s.sentenceSlots});
      q.commands=[];
      q.command=cmd=>{q.commands.push(cmd.type);const r=q.f.checked(q.c,cmd);q.show();return r;};
      q.show();
    });
    await settle(p);
    return p.evaluate(()=>{
      const center=n=>{const r=n.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];};
      const zone=document.querySelector('.combat-sentence'),r=zone.getBoundingClientRect();
      const hand=center(document.querySelector('.hand-cards>.word-card:not([hidden]) .card-body'));
      const end=center(zone.querySelector('.word-card .card-body'));
      return {hand,end,mid:hand.map((n,i)=>(n+end[i])/2),edge:[r.left+30,r.bottom-4]};
    });
  };
  const preview=()=>p.evaluate(()=>{
    const z=document.querySelector('.combat-sentence');
    const slot=z.querySelector('.drop-before,.drop-after');
    return {scroll:z.scrollTop,index:slot?[...z.querySelectorAll('.word-card')].indexOf(slot)+Number(slot.classList.contains('drop-after')):null};
  });
  const outcome=()=>p.evaluate(()=>{
    const s=q.c.getState().combat;
    return {cards:s.sentenceSlots.map(slot=>slot.cardInstanceId),hand:s.handIds,commands:q.commands,
      residue:document.querySelectorAll('.drag-ghost,.drag-source,.drop-before,.drop-after,.drop-replace,.drop-zone-active').length};
  });
  const expected=i=>{
    const cards=Array.from({length:23},(_,j)=>'board.'+j);
    cards.splice(i,0,'hand.0');
    return {cards,hand:['hand.1','hand.2','hand.3','hand.4','hand.5'],commands:['ADD_CARD'],residue:0};
  };
  const runs=[];
  for(let i=0;i<24;i++){
    const {hand,mid,end}=await setup();
    await finger('touchStart',hand);
    await finger('touchMove',mid);
    await finger('touchMove',end);
    const mark=await preview();
    await finger('touchEnd');
    const result=await outcome();
    runs.push({i,...mark,commands:result.commands,inserted:result.cards.indexOf('hand.0')});
    if(result.commands.length===1)assert.deepEqual(result,expected(mark.index));
  }
  console.log('direct drops',runs.length,'missing',runs.filter(r=>!r.commands.length).length,
    'duplicate',runs.filter(r=>r.commands.length>1).length,'misplaced',runs.filter(r=>r.inserted>=0&&r.inserted!==1).length);
  assert.deepEqual(runs.filter(r=>r.commands.length!==1||r.inserted!==1||r.index!==1),[]);

  const {hand,edge}=await setup();
  await finger('touchStart',hand);
  await finger('touchMove',edge);
  await p.waitForFunction(()=>document.querySelector('.combat-sentence').scrollTop>0);
  // Let the board reach the end, then leave the edge and insert on the last row.
  await p.waitForFunction(()=>{const z=document.querySelector('.combat-sentence');return z.scrollHeight-z.scrollTop-z.clientHeight<=1;});
  const last=await p.evaluate(()=>{
    const r=[...document.querySelectorAll('.combat-sentence .word-card .card-body')].at(-1).getBoundingClientRect();
    return [r.right-4,r.y+r.height/2];
  });
  await finger('touchMove',last);
  const mark=await preview();
  await finger('touchEnd');
  console.log('bottom edge dwell',mark);
  assert.equal(mark.index,23);
  assert.deepEqual(await outcome(),expected(23));

  for(const cancel of [true,false]){
    const {hand,mid,end}=await setup();
    await finger('touchStart',hand);
    await finger('touchMove',mid);
    if(cancel)await finger('touchCancel');
    else{
      await finger('touchMove',end);
      const button=await p.locator('.combat-sentence .form-button').first().boundingBox();
      await finger('touchMove',[button.x+button.width/2,button.y+button.height/2]);
      await finger('touchEnd');
    }
    await p.waitForTimeout(210);
    const result=await outcome();
    assert.deepEqual(result.commands,[]);
    assert.equal(result.residue,0);
    assert.equal((await preview()).scroll,0);
  }
  await p.locator('.combat-sentence .form-button').first().tap();
  await p.locator('dialog[open]').waitFor();
  assert.equal(await p.locator('dialog[open]').count(),1);
  assert.deepEqual((await outcome()).commands,[]);
  console.log('cancel, release on button, next direct form tap OK');
  await p.locator('dialog[open]').evaluate(d=>d.close());
  // Test the wrapped rate itself. Checking only the button misses the
  // inherited empty portrait grid row, especially at 77px of usable height.
  for(const [height,arena,space] of [[311,77,'minimal'],[312,78,'compact'],[399,111,'compact'],[400,112,'regular']]){
    await p.setViewportSize({width:844,height});
    await settle(p);
    await scene(p,{stage:9,round:0,board:3});
    const metrics=await p.evaluate(()=>{
      const area=document.querySelector('.enemy-area');
      const panel=area.querySelector('.enemy-info').getBoundingClientRect();
      const visible=selector=>{
        const n=area.querySelector(selector),r=n.getBoundingClientRect();
        return r.width>0&&r.height>0&&r.top>=panel.top&&r.bottom<=panel.bottom
          &&r.left>=panel.left&&r.right<=panel.right
          &&(!n.matches('button')||n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
      };
      const selectors=['.enemy-hp','.hp-track','.normal-resistance','.region-bonus-rate','.target-grammar'];
      return [area.getBoundingClientRect().height,area.dataset.guideSpace,selectors.filter(s=>!visible(s))];
    });
    assert.deepEqual(metrics,[arena,space,[]]);
  }
  assert.deepEqual(errors,[]);
  console.log('landscape 9-1 resistance, rate, HP and action at 77/78/111/112px OK');
}finally{await browser.close();}
