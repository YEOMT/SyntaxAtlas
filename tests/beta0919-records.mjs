// Real mouse/touch on assigned expedition snapshots. No remote registration, profile writes or battle bypass.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const [states,out='.local-validation/beta0919/records']=process.argv.slice(2);
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
mkdirSync(out,{recursive:true});
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch(),base=server.resolvedUrls.local[0],errors=[];
const fixture=readFileSync(resolve(states,'BATTLE-17.json'),'utf8');
try{
 for(const touch of [true,false]){
  const p=await browser.newPage({hasTouch:touch,isMobile:touch});
  p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base,{timeout:180000});
  await p.locator('#start-run').waitFor({timeout:180000});
  await p.evaluate(mountCombatQA);
  await p.evaluate(async raw=>{
    const {state,profile}=JSON.parse(raw);
    const {RunController}=await import('/src/game/runController.js');
    const {renderCombat}=await import('/src/ui/combat.js');
    const {openRecords,openDeck,openDictionary}=await import('/src/ui/overlays.js');
    const {openHallOfFame}=await import('/src/ui/hallOfFame.js');
    const {attack}=await import('/tests/helpers/attack098.js');
    q.actions=[];
    q.start=()=>{
      q.c=new RunController({profile:structuredClone(profile)});
      const command=cmd=>{
        const res=q.c.dispatch(cmd);
        if(!res.ok)throw Error(JSON.stringify(res));
        q.actions.push(cmd.type);
        const old=q.view;
        q.view=renderCombat(q.root,q.c.getState(),{command,canUndo:q.c.canUndoEdit,previous:old,openOverlay:id=>openDeck(q.c.getState(),id)});
        return res;
      };
      command({type:'RESUME_RUN',state:structuredClone(state)});
    };
    q.catalog=()=>openRecords(profile,state,{initialTab:'runes'});
    q.read=()=>{
      const {controller:c}=attack(1,42,'He needs friend.',{returnController:true});
      q.current=()=>JSON.stringify([c.getState(),c.getProfile(),localStorage]);
      q.frozen=q.current();
      openRecords(c.getProfile(),c.getState(),{initialTab:'recent'});
    };
    q.hall=status=>{
      q.reads=0;
      openHallOfFame({
        persistent:true,getStatus:async()=>({state:status}),
        deviceSummary:async()=>({runs:[],clears:[],best:null}),
        listTop:async()=>{
          q.reads++;
          if(q.reads===1)throw Error('offline simulation');
          const entries=Array.from({length:q.reads===2?50:0},(_,i)=>({owner:'qa'+i,rank:i+1,alias:'별빛여우-'+(1000+i),difficulty:i%2+1,starterDeckId:'traveler',bestDamage:2300-i,clearedBattles:50}));
          return {entries,key:'qa49'};
        }
      },{profile});
    };
    q.dictionary=()=>openDictionary({...state,vocabulary:{encounteredLexemeIds:['lex.like.verb']}});
    q.pile=kind=>openDeck(state,kind);
  },fixture);
  p.setDefaultTimeout(9000);
  const L=s=>p.locator(s),act=loc=>touch?loc.tap():loc.click(),press=s=>act(L(s).first());
  const close=async()=>{await p.keyboard.press('Escape');await L('dialog[open]').waitFor({state:'hidden'});};
  const size=async(w,h)=>{await p.setViewportSize({width:w,height:h});await p.waitForFunction(w=>Math.abs(visualViewport.width-w)<2,w);await p.waitForTimeout(200);};
  const shot=key=>p.screenshot({path:resolve(out,key+'.jpg'),quality:85});
  const length=()=>p.evaluate(()=>q.c.getState().combat.sentenceSlots.length);
  for(const [width,height] of touch?[[390,844],[768,1024],[667,375],[1024,768],[320,568]]:[[1440,900]]){
   await size(width,height);
   console.log('screen',width);
   await p.evaluate(()=>q.start());await p.waitForTimeout(250);
   const hand='.hand-section .word-card:visible .card-body';
   await press(hand);await press(hand);
   assert.equal(await length(),2);
   const boxes=await p.evaluate(()=>['#clear-sentence','#undo-edit'].map(s=>{
    const n=document.querySelector(s),r=n.getBoundingClientRect();
    return {x:r.x,y:r.y,w:r.width,h:r.height,clear:[r.left+3,r.right-3].every(x=>[r.y+3,r.bottom-3].every(y=>n.contains(document.elementFromPoint(x,y))))};
   }));
   console.log('buttons',boxes);
   if(height>width){
    const [a,b]=boxes;
    assert.ok(boxes.every(b=>b.h>=32&&b.w>=32&&b.clear)&&b.x>a.x+a.w);
    await p.touchscreen.tap((a.x+a.w+b.x)/2,a.y+12);
    assert.equal(await length(),2);
    await p.touchscreen.tap(b.x+3,b.y+b.h-3);
    assert.equal(await length(),1);
    await press(hand);
    await p.touchscreen.tap(a.x+a.w-3,a.y+3);
   }else await press('#clear-sentence');
   assert.equal(await length(),0);
   await press('#undo-edit');
   assert.equal(await length(),2);
   const state=()=>p.evaluate(()=>JSON.stringify([q.c.getState().combat,q.c.getState().runes]));
   const before=await state();
   await press('.hand-section .word-card:visible .card-select');
   await press('.hand-section .word-card:visible .card-select');
   assert.equal(await state(),before);
   await press('.rune-slot .rune-info');
   await L('dialog.rune-reader[open]').waitFor();
   await close();assert.equal(await state(),before);
   await p.evaluate(()=>q.pile('draw'));assert.match(await L('dialog[open]').innerText(),/단어순/);
   await close();assert.equal(await state(),before);
   const order=()=>p.evaluate(()=>q.c.getState().runes.orderedInstanceIds);
   const [first,second,...rest]=await order();
   await press('.rune-slot .rune-info');
   assert.match(await L('.reader-order').innerText(),/1\/4/);
   assert.match(await L('.reader-next').innerText(),/다음 레벨|최고 레벨/);
   assert.ok((await L('.reader-effect').innerText()).trim().length);
   await press('.rune-backward');
   assert.deepEqual(await order(),[second,first,...rest]);
   assert.match(await L('.reader-order').innerText(),/2\/4/);
   await press('.rune-forward');
   assert.deepEqual(await order(),[first,second,...rest]);
   await close();
   await p.evaluate(()=>q.read());
   await press('.attack-receipt > summary');
   const recent=L('.attack-receipt').first();
   const txt=await recent.innerText();
   assert.equal(txt.match(/실제 피해/g)?.length,1,txt);
   assert.match(txt,/80% 인정/);assert.match(txt,/3,000 → 2,914 · 턴 종료 회복 \+86 → 3,000/);
   for(const selector of ['.credit-original','.credit-cause','.practice-actions button']){
    assert.ok(await recent.locator(selector).first().evaluate(el=>{
     const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),selector);
   }
   await press('.review-details summary');await L('.timeline-table').first().waitFor();
   await close();
   await p.evaluate(()=>q.catalog());
   await L('.catalog-search input:visible').first().fill('월장석');
   assert.equal(await L('.rune-catalog-entry:visible').count(),1);
   await L('.catalog-search input:visible').first().clear();
   await press('.catalog-search input[type=checkbox]:visible');
   assert.equal(await L('.rune-catalog-entry:visible').count(),4);
   await press('#records-grammar');
   assert.equal(await L('.grammar-entry:visible').count(),40);
   await press('.records-grammar .catalog-search input[type=checkbox]');
   assert.ok(await L('.grammar-entry:visible').count()>0);
   await close();
   await p.evaluate(()=>q.hall('UNCONFIGURED'));
   await p.getByText('원정을 마치면 이 기기에 기록이 남아요.').waitFor();
   await press('#hall-public');
   assert.equal(await L('.hall-board-select').count(),0);
   await close();
   await p.evaluate(()=>q.hall('LOCAL_ONLY'));
   await press('.hall-summary button');
   await L('.hall-list [role=row]').last().waitFor();
   await L('.hall-list [role=row]').last().scrollIntoViewIfNeeded();
   assert.equal(await L('.hall-list [role=row]').count(),51);
   const picker=L('.hall-board-select');
   assert.equal(await picker.count(),0);
   assert.equal(await L('.hall-own').count(),1);
   assert.match(await L('.hall-own').innerText(),/별빛여우-1049/);
   if(width===390)await shot('hall');
   await press('.hall-summary button');
   await L('.hall-empty').waitFor();
   await press('#hall-device');
   await p.getByText('원정을 마치면 이 기기에 기록이 남아요.').waitFor();
   await close();
   console.log(width,'PASS deck, rune, UI-34–36, 51–57');
  }
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
