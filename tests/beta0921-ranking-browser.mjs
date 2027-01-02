import {chromium,expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const out=resolve(process.argv[2]??'.local-validation/beta0921/hall');
mkdirSync(out,{recursive:true});
const server=await createServer({base:'/',server:{host:'127.0.0.1',port:0},logLevel:'error'});
await server.listen();
const base=server.resolvedUrls.local[0];
const browser=await chromium.launch({timeout:180000});
const errors=[];
try{
 for(const [width,height] of [[1920,1080],[360,800],[1366,768],[1024,768],[768,1024],[844,390],[390,844],[320,568]]){
  const touch=width<1200;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  p.setDefaultTimeout(45000);
  p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  const tap=locator=>touch?locator.tap():locator.click();
  const l=s=>p.locator(s);
  await p.route('**/*',route=>{
   const req=new URL(route.request().url());
   if(req.origin!==new URL(base).origin)return route.abort();
   if(req.pathname.endsWith('/src/services/unifiedTransport.js'))
    return route.fulfill({contentType:'text/javascript',body:`
     export function createUnifiedTransport(){return {configured:true,
      identity:async({rowKey,alias})=>({rowKey,alias,uid:'UID_PRIVATE'}),
      listTop:async({subject})=>{
       if(window.network==='slow')return new Promise(()=>{});
       if(window.network==='fail')throw Error('network error');
       const entries=Array.from({length:window.network==='empty'?0:50},(_,i)=>({
        owner:i===49?subject.rowKey:'public-'+i,alias:i===49?subject.alias:'별빛여우-'+(1000+i),rank:i+1,
        ...(i===0?{nickname:'문장을만드는푸른하늘나비'}:i===1?{nickname:'BlueSky7'}:{}),
        starterDeckId:i===0?null:i%2?'traveler':'editor',clearedBattles:50-i,
        difficulty:i===0?null:i%2+1,bestDamage:i===3?Number.MAX_SAFE_INTEGER:3000+i
       }));
       return {entries,own:entries.at(-1)??null};
      }
     }}
    `});
   return route.continue();
  });
  await p.goto(base+'#lobby',{waitUntil:'domcontentloaded',timeout:150000});
  await l('#start-run').waitFor();
  await expect(l('#share-best,#share-notice')).toHaveCount(0);
  const settings=l('.lobby-settings');
  if(await settings.isVisible())await tap(settings);
  else {await tap(l('.lobby-menu'));await tap(p.getByRole('button',{name:'설정',exact:true}).last());}
  const toggle=p.getByTestId('ranking-auto');
  await expect(toggle).toBeChecked({timeout:20000});
  await tap(toggle);await expect(toggle).not.toBeChecked();
  await tap(toggle);await expect(toggle).toBeChecked();
  await p.screenshot({path:out+'/settings-'+width+'.jpg'});
  await p.keyboard.press('Escape');
  if(!touch){
   await l('#open-hall-of-fame').focus();await p.keyboard.press('Enter');
  }else await tap(l('#open-hall-of-fame'));
  const last=l('.hall-entry.hall-own');
  await last.waitFor();
  await expect(l('.hall-entry')).toHaveCount(50);
  await expect(l('.hall-entry').first()).toContainText('문장을만드는푸른하늘나비');
  await expect(l('.hall-entry').nth(1)).toContainText('BlueSky7');
  await expect(l('.hall-entry').nth(2)).toContainText('별빛여우-1002');
  await expect(l('.hall-board-select')).toHaveCount(0);
  const check=await l('.hall-list').evaluate(list=>{
   const overlap=[],bounds=list.getBoundingClientRect();
   for(const row of list.querySelectorAll('.hall-row')){
    const cells=[...row.children].map(c=>c.getBoundingClientRect());
    for(const [i,a] of cells.entries()){
     if(a.left<bounds.left-1||a.right>bounds.right+1)overlap.push([i,'width']);
     for(const b of cells.slice(i+1))
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)overlap.push([i,'collision']);
    }
   }
   return [overlap.length,list.scrollWidth-list.clientWidth,list.textContent.includes('UID_PRIVATE')];
  });
  await p.screenshot({path:out+'/hall-'+width+'.jpg'});
  console.log(width,height,check);
  assert.deepEqual(check,[0,0,false]);
  await last.scrollIntoViewIfNeeded();
  await p.context().setOffline(true);
  await tap(l('.hall-summary button').first());
  await expect(l('.hall-own-position')).toContainText('저장된 목록');
  await p.context().setOffline(false);
  for(const [mode,selector] of [['fail','.hall-connection'],['empty','.hall-empty'],['slow','.hall-own-position']]){
   await p.evaluate(m=>{window.network=m;},mode);await tap(l('.hall-summary button').first());
   await expect(l(selector)).toContainText(({fail:'못했습니다',empty:'아직',slow:'읽는 중'})[mode]);
  }
  if(touch)await p.setViewportSize({width:height,height:width});
  await tap(l('#hall-device'));
  await expect(l('#hall-device-panel,.hall-device-list').first()).toBeVisible();
  await p.goBack();
  await l('.hall-dialog').waitFor({state:'hidden'});
  await expect(l('#start-run')).toBeVisible();
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
