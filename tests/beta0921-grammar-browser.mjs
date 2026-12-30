// Run with a local Vite instance and assigned physical cards. Exercise the
// real record and detached practice UI without posting scores or saves.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {attack} from './helpers/attack098.js';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const out=process.argv[2]??'.local-validation/beta0921/practice';
mkdirSync(out,{recursive:true});
const cases=[
 ['Run.',0,'run.pp','run.present'],
 ['Come home.',0,'come.pp','come.present'],
 ['Become a teacher.',0,'become.pp','become.present'],
 ['Read the book.',0,'read.pp','read.present'],
 ['Read the book.',0,'read.past','read.present'],
 ['Read a story.',0,'read.pp','read.present'],
 ['Become my friend.',0,'become.pp','become.present'],
 ['If she had seen me, she would have smiled.',8,'smile.past','smile.pp'],
 ['What I have to do is help you.'],
 ['What I want to do is to read a story.'],
 ['The child came home smiling.'],
 ['I came home very happy.']
].map(([text,index,from,to])=>{
 const {controller,resolution}=attack(1,index===0?1:47,text,{returnController:true,
  selections:from?{[index]:'form.'+from}:{}});
 assert.equal(resolution.analysis.credit.grade,from?'MINOR':'FULL',text);
 if(from)assert.equal(resolution.analysis.issues[0].expectedFormId,'form.'+to);
 return {text,index,from,to,state:controller.getState(),profile:controller.getProfile()};
});

process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen();
const base=server.resolvedUrls.local[0],browser=await chromium.launch(),errors=[];
try{
 for(const [width,height] of [[390,844],[667,375],[768,1024],[1024,768],[1440,900]]){
  const touch=width!==1440;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base,{timeout:180000});
  await p.locator('#start-run').waitFor({timeout:120000});
  await p.evaluate(mountCombatQA);
  await p.evaluate(async()=>{q.review=(await import('/src/ui/overlays.js')).openRecentAttack;await document.fonts.ready;});
  p.setDefaultTimeout(12000);
  const press=l=>touch?l.tap():l.click();
  const button=name=>p.locator('dialog[open]').getByRole('button',{name,exact:true});
  const board=p.locator('.practice-board'),feedback=p.locator('.practice-feedback');
  for(const [i,row] of cases.entries()){
   const {from,to,index}=row;
   await p.evaluate(({state,profile})=>{
    q.intact=()=>JSON.stringify([state,profile,localStorage]);q.before=q.intact();
    q.review(state,profile);
   },row);
   await press(p.locator('dialog[open] .dictionary-entry summary').first());
   await press(button('고쳐보기'));
   await press(button('문장 확인'));
   const good=/좋아요! 문장이 완성됐어요|지금 기준에서는 맞는 문장이에요/;
   if(from){
    const initial=await feedback.innerText();
    assert.match(initial,index===0?/원형/:/과거분사/);
    const card=board.locator('.word-card').nth(index);
    assert.equal(await card.getAttribute('data-form'),'form.'+from);
    if(width===390&&i===3)await p.screenshot({path:out+'/selected.jpg',quality:88});
    await press(card.locator('.form-button'));
    await press(p.locator('.practice-tools button[data-form-id="form.'+to+'"]'));
    assert.equal(await card.getAttribute('data-form'),'form.'+to);
    await press(button('문장 확인'));
    assert.match(await feedback.innerText(),good);
    if(width===390&&i===3)await p.screenshot({path:out+'/corrected.jpg',quality:88});
    await press(button('되돌리기'));
    assert.equal(await card.getAttribute('data-form'),'form.'+from);
    await press(button('문장 확인'));
    assert.equal(await feedback.innerText(),initial);
   }else{
    assert.match(await feedback.innerText(),good);
    assert.doesNotMatch(await feedback.innerText(),/helping|at을/);
    if(i===8&&width===1440||i===10&&width===667)
     await p.screenshot({path:out+'/'+width+'-complete.jpg',quality:88});
   }
   await p.keyboard.press('Escape');await board.waitFor({state:'detached'});
   await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'detached'});
   assert.equal(await p.evaluate(()=>q.intact()===q.before),true);
   console.log(width,height,row.text,from??'FULL');
  }
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
