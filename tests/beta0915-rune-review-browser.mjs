// Assigned cards and enemies only. Open real record disclosures with click or touch.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const folder='.local-validation/beta0915/runes';
await mkdir(folder,{recursive:true});
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const base=server.resolvedUrls.local[0],errors=[];
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME});
 for(const [width,height,touch] of [[1366,768,false],[390,844,true]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base,{timeout:180000});
  await page.locator('#start-run').waitFor({timeout:90000});
  await page.evaluate(async()=>{
   const {attack}=await import('/tests/helpers/attack098.js');
   const {openRecentAttack}=await import('/src/ui/overlays.js');
   const {resolveAttack}=await import('/src/engine/stage.js');
   const {getEncounter}=await import('/src/data/stages.js');
   const {controller,resolution}=attack(1,37,'I like reading a book.',{
    runes:['progressive','gerund','pinkDiamond'],returnController:true});
   const run=controller.getState();
   const enemy=getEncounter('stage.final',1,'0.14.0');
   Object.assign(enemy.bossMechanic,{sealedRuneInstanceId:'gerund',activeTask:{type:'TENSE',target:'PRESENT_PERFECT'},
    orderedSealTargets:[resolution.equippedRuneSnapshot[1]],completedRuneSeals:0,appliedAttackIds:[]});
   const deep=resolveAttack({...resolution,attackId:'deep.review',policyVersion:'0.14.0',cards:resolution.cardScoringSnapshot,
    equippedRunes:resolution.equippedRuneSnapshot,enemy});
   run.stats.history.push(deep);
   run.runes.instances.progressive.level=1;
   run.runes.orderedInstanceIds=['gerund'];
   await document.fonts.ready;
   openRecentAttack(run,controller.getProfile(),{trackBack:true});
  });
  const press=l=>touch?l.tap():l.click();
  const records=page.locator('dialog[open] details.dictionary-entry');
  await press(records.first().locator('summary').first());
  const review=records.first().locator('.rune-review');
  assert.equal(await review.locator('section').first().isVisible(),false);
  await press(review.locator('summary'));
  const result=await review.innerText();
  assert.match(result,/석영 룬 Lv.3/);
  assert.match(result,/3번 reading/);
  assert.match(result,/다른 종류/);
  assert.doesNotMatch(result,/자수정|배우면 발동/);
  assert.ok(await review.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await review.evaluate(el=>el.scrollIntoView({block:'end'}));
  assert.ok(await review.evaluate(el=>[...el.querySelectorAll('b')].every(b=>b.getClientRects().length===1)));
  await page.screenshot({path:folder+'/'+width+'-review.png'});
  await press(records.first().locator('summary').first());
  await press(records.nth(1).locator('summary').first());
  const sealed=records.nth(1).locator('.rune-review');
  await press(sealed.locator('summary'));
  assert.match(await sealed.innerText(),/자수정 룬 Lv.3[^]*봉인/);
  console.log(width,height,'review and Deep seal PASS');
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 await browser?.close();
 await server.close();
}
