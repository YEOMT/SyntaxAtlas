// Usage: node tests/beta0922-production-art.mjs dist OUT webp
// Use the same flow with the 0.9.21 production directory and "png".
import {chromium, expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {RUNE_ART} from '../src/ui/runeArtManifest.js';

const [dir, dest, format] = process.argv.slice(2);
assert.ok(dir && dest && ['webp','png'].includes(format));
await mkdir(dest,{recursive:true});
const port=4263, base='http://127.0.0.1:'+port+'/SyntaxAtlas/';
const server=spawn(process.execPath,['tools/static-server.mjs',dir,String(port),'/SyntaxAtlas/'],
 {windowsHide:true,stdio:['ignore','pipe','pipe']});
let browser;
try {
 await new Promise((resolve,reject)=>{
  server.stdout.once('data',resolve);
  server.once('error',reject);
  server.once('exit',code=>reject(Error('Server exited '+code)));
 });
 browser=await chromium.launch();
 for(const [width,height] of [[1280,720],[390,844],[844,390]]){
  const mobile=width<1000;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
   serviceWorkers:'block',locale:'ko-KR',deviceScaleFactor:1});
  const path=dest+'/'+width;
  const data={browser:browser.version(),viewport:[width,height],fetched:[],errors:[],paint:{}};
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  page.on('response',r=>{
   if(r.url().startsWith(base+'assets/')&&/\.(png|webp)$/.test(r.url()))
    data.fetched.push([r.url().slice(base.length),r.status(),r.headers()['content-type']]);
  });
  page.on('pageerror',e=>data.errors.push(e.message));
  const l=s=>page.locator(s);
  const act=async target=>mobile?target.tap():target.click();
  const capture=async (name,scene)=>{
   await page.evaluate(()=>document.fonts.ready);
   const asset='assets/stages/stage-01/'+scene+'.'+format;
   await page.waitForFunction(file=>[...document.querySelectorAll('*')].some(node=>
    getComputedStyle(node).backgroundImage.includes(file)&&node.getBoundingClientRect().height>0),asset);
   await expect.poll(()=>data.fetched.some(([file])=>file===asset)).toBe(true);
   data.paint[name]=asset;
   await page.screenshot({path:path+'-'+name+'.jpg',quality:91,animations:'disabled'});
  };
  await page.goto(base+'#lobby');
  await l('#start-run').waitFor();
  data.buildId=await page.locator('html').getAttribute('data-build-id');
  if(!mobile){
   const art=Object.values(RUNE_ART);
   assert.equal(art.length,27);
   for(const {file} of art){
    const response=await page.request.get(base+file);
    assert.equal(response.status(),200);
    assert.deepEqual(await response.body(),await readFile('public/'+file));
    const size=await page.evaluate(async url=>{
     const img=new Image();img.src=url;await img.decode();return [img.naturalWidth,img.naturalHeight];
    },base+file);
    assert.deepEqual(size,[120,120]);
   }
   data.runeIcons=art.length;
  }
  await l('#player-name').fill('QA');
  await act(l('details.seed-details summary'));
  await l('#run-seed').fill('school-7');
  await act(l('#start-run'));
  await l('#start-battle').waitFor();
  await capture('entry','entry');
  await act(l('#start-battle'));
  await l('.hand-section').waitFor();
  await l('.monster-image[data-ready=true]').first().waitFor({state:'attached'});
  await act(l('#guided-confirm'));
  const subject=l('.hand-cards .word-card').filter({has:l('.card-word').filter({hasText:/^I$/})});
  await expect(subject).toHaveCount(1);
  await act(subject.locator('.card-body'));
  await expect(l('.combat-sentence .card-word')).toHaveText('I');
  await act(l('.guided-menu'));
  await act(l('#guided-skip'));
  await act(page.getByRole('button',{name:'건너뛰기',exact:true}));
  await l('.guided-menu').first().waitFor({state:'hidden'});
  await l('.monster-image[data-ready=true]').first().waitFor({state:'attached'});
  await capture('play','combat');
  for(const asset of ['assets/lobby/background','assets/stages/stage-01/entry','assets/stages/stage-01/combat',
    'assets/stages/stage-01/monsters/01_idle','assets/stages/stage-01/monsters/01_hit']){
   const files=data.fetched.filter(([file])=>file.startsWith(asset+'.'));
   assert.ok(files.length,asset);
   assert.ok(files.every(([file,status,type])=>file===asset+'.'+format && status===200 && type==='image/'+format),asset);
  }
  assert.deepEqual(data.errors,[]);
  await writeFile(path+'.json',JSON.stringify(data,null,2)+'\n');
  await page.close();
  console.log(format,width,data.buildId,'PASS');
 }
} finally {
 await browser?.close();
 server.kill();
}
