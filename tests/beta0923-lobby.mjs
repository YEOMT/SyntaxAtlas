// Public mode with an isolated browser profile. No real account or network connection.
import {chromium,expect} from '@playwright/test';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const base=new URL(process.env.SB_BASE_URL);
assert.equal(base.hostname,'127.0.0.1');
const dir=(process.env.SB_REVIEW_DIR||'.local-validation/beta0923')+'/after';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch(),errors=[];
try{
 for(const [width,height] of [[390,844],[844,390],[768,1024],[1280,720]]){
  const touch=width<1024;
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  const tap=locator=>touch?locator.tap():locator.click();
  p.on('pageerror',error=>errors.push(error.message));
  await p.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==base.origin)return route.abort();
   if(url.pathname.endsWith('/src/services/unifiedTransport.js'))
    return route.fulfill({contentType:'text/javascript',body:`
     export function createUnifiedTransport(){return {configured:true,
      identity:async({rowKey,alias})=>({rowKey,alias,uid:'LOCAL_TEST_ONLY'})
     }}`});
   return route.continue();
  });
  await p.goto(base+'#lobby',{waitUntil:'domcontentloaded'});
  const input=p.locator('#player-name'),start=p.locator('#start-run');
  await expect(input).toBeVisible();
  await expect(p.locator('.profile-name-field')).toContainText('공개 닉네임');
  for(const invalid of ['   ','<html>','숨은\u200b문자','1234567890123']){
   await input.fill(invalid);await tap(start);
   assert.ok(await input.evaluate(n=>!n.validity.valid));
  }
  await input.fill('  은하Blue7  ');
  await input.blur();
  await p.screenshot({path:dir+'/'+width+'-nickname.jpg',quality:85});
  await tap(start);
  await expect.poll(()=>p.evaluate(async()=>{
   const {LocalStore}=await import('/src/services/localStore.js');
   const {registry}=await import('/src/data/language/index.js');
   const db=await new LocalStore({registry}).init();
   try{
    const [profile]=await db.listProfiles(),s=await db.getHallState();
    return [profile?.displayName,s.public21?.profiles?.[JSON.stringify(profile?.playerId)]?.nickname];
   }finally{db.db.close();}
  }),{timeout:15000}).toEqual(['은하Blue7','은하Blue7']);
  console.log('PASS first public nickname, validation and IndexedDB',width,height);
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
