// Same-spelling choices in the deployed form menu and in a detached practice
// session. Start with controller receipts, never a fabricated student grade.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {attack} from './helpers/attack098.js';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const out=process.argv[2]??'.local-validation/beta0920/practice';
mkdirSync(out,{recursive:true});
let readBoard;
attack(1,1,'We will read books.',{selections:{2:'form.read.pp'},inspectEdit:c=>{readBoard=c.getState();}});
const cases=[
 ['The book was finished.',3,'finish','past','pp','과거분사'],
 ['We will read books.',2,'read','pp','present','원형'],
 ['They come home.',1,'come','pp','present','원형']
].map(([text,index,lemma,from,to,role])=>{
 const form='form.'+lemma+'.';
 const {controller,resolution}=attack(1,42,text,{returnController:true,selections:{[index]:form+from}});
 assert.equal(resolution.analysis.credit.grade,'MINOR',text);
 assert.equal(resolution.analysis.issues[0].expectedFormId,form+to);
 return {state:controller.getState(),profile:controller.getProfile(),index,lemma,role,from:form+from,to:form+to};
});

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],browser=await chromium.launch(),errors=[];
try{
 for(const touch of [true,false]){
  const p=await browser.newPage({hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base,{timeout:180000});
  await p.locator('#start-run').waitFor({timeout:120000});
  await p.evaluate(mountCombatQA);
  await p.evaluate(async()=>{q.review=(await import('/src/ui/overlays.js')).openRecentAttack;await document.fonts.ready;});
  p.setDefaultTimeout(12000);
  const press=l=>touch?l.tap():l.click();
  const button=name=>p.locator('dialog[open]').getByRole('button',{name,exact:true});
  const board=p.locator('.practice-board');
  for(const [width,height] of touch?[[390,844],[667,375],[768,1024],[1024,768]]:[[1440,900]]){
   await p.setViewportSize({width,height});
   await p.waitForFunction(w=>Math.abs(visualViewport.width-w)<2,width);
   // Battle uses a dialog, whereas review uses inline buttons.
   await p.evaluate(state=>{q.c._state=state;q.show();},readBoard);
   await press(p.locator('.combat-sentence .word-card').nth(2).locator('.form-button'));
   const choice=role=>p.locator('dialog[open] [data-form-id="form.read.'+role+'"]');
   for(const [role,word] of [['present','원형'],['past','과거'],['pp','과거분사']]){
    assert.ok((await choice(role).innerText()).includes(word));
    const name=await choice(role).getAttribute('aria-label');
    assert.ok(name.includes('read')&&name.includes(word));
    assert.equal(await p.getByRole('button',{name,exact:true}).count(),1);
   }
   if(width===390)await p.screenshot({path:out+'/combat-read.jpg',quality:88});
   await press(choice('present'));
   await p.locator('dialog[open]').waitFor({state:'detached'});
   const selection=await p.evaluate(()=>q.c.getState().combat.sentenceSlots[2].selection);
   assert.equal(selection.formId,'form.read.present');
   assert.equal(selection.fixedTense,true);
   for(const row of cases){
    const {from,to,index,role,lemma}=row;
    await p.evaluate(({state,profile})=>{
     q.intact=()=>JSON.stringify([state,profile,localStorage]);q.before=q.intact();
     q.review(state,profile);
    },row);
    await press(p.locator('dialog[open] .dictionary-entry summary').first());
    await press(button('고쳐보기'));
    await press(button('문장 확인'));
    const reason=p.locator('.practice-feedback strong').first();
    assert.ok((await reason.innerText()).includes(role));
    const card=board.locator('.word-card').nth(index);
    assert.equal(await card.getAttribute('data-form'),from);
    if(width===390&&lemma==='finish'){
     await reason.scrollIntoViewIfNeeded();
     await p.screenshot({path:out+'/cause.jpg',quality:88});
    }
    await press(card.locator('.form-button'));
    const form=id=>p.locator('.practice-tools button[data-form-id="'+id+'"]');
    const target=form(to);
    assert.ok((await target.innerText()).includes(role));
    // Practice uses inline buttons, named by their visible word and role.
    assert.equal(await p.locator('.practice-tools').getByRole('button',{name:new RegExp(role)}).getAttribute('data-form-id'),to);
    assert.notEqual(await target.innerText(),await form(from).innerText());
    if(lemma==='read'){
     assert.match(await form('form.read.past').innerText(),/과거$/);
     await p.screenshot({path:out+'/'+width+'-read.jpg',quality:88});
    }
    await press(target);
    assert.equal(await card.getAttribute('data-form'),to);
    await press(button('문장 확인'));
    await p.getByText(/좋아요! 문장이 완성됐어요/).waitFor();
    if(width===390&&lemma==='finish')await p.screenshot({path:out+'/corrected.jpg',quality:88});
    await press(button('되돌리기'));
    assert.equal(await card.getAttribute('data-form'),from);
    await p.keyboard.press('Escape');await board.waitFor({state:'detached'});
    await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'detached'});
    assert.equal(await p.evaluate(()=>q.intact()===q.before),true);
    console.log(width,lemma,role,'MINOR -> FULL -> undo');
   }
  }
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
