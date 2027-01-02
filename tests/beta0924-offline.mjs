// Adapter for the 0.9.22 full-build.mjs A/B checker (--adapter).
// Only seed a tutorial-completed profile. All progress comes from game buttons.
import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {newProfile,STORE_NAME} from '../src/services/localStore.js';

const profile={...newProfile('푸른물결7'),guidedTutorialCompletedVersion:'0.2.1'};
let saved;
async function records(p,create=false){
 return p.evaluate(async ({dbName,profile,create})=>{
  const read=req=>new Promise((resolve,reject)=>{
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  const db=await read(indexedDB.open(dbName));
  try{
   const tx=db.transaction(['profiles','slots'],create?'readwrite':'readonly');
   const players=tx.objectStore('profiles');
   if(create)return await read(players.add(profile));
   const [player,recent]=await Promise.all([read(players.get(profile.playerId)),
    read(tx.objectStore('slots').get('recent:v1:'+JSON.stringify(profile.playerId)))]);
   return {player,recent};
  }finally{db.close();}
 },{dbName:STORE_NAME,profile,create});
}
const close=async p=>{await p.keyboard.press('Escape');await p.getByTestId('offline-status').waitFor({state:'detached'});};

export async function download(p){
 assert.equal(new URL(p.url()).hostname,'127.0.0.1');
 await p.getByTestId('offline-download').tap();
 await expect(p.getByTestId('offline-status')).toHaveAttribute('data-state','ready',{timeout:480000});
 await close(p);
 await records(p,true);
 await p.reload();
 await p.locator('select[aria-label="로컬 프로필 선택"]').selectOption(profile.playerId);
 await p.locator('#start-run').tap();
 await p.locator('#start-battle').waitFor();
 await expect(p.locator('.region-english')).toHaveCount(0);
 await p.locator('#start-battle').tap();await p.locator('#first-battle-start').tap();
 await p.locator('.prepare-button').waitFor();
 await expect.poll(async()=>!!(await records(p)).recent?.run?.combat,{timeout:30000}).toBe(true);
 saved=await records(p);
 await p.goto(new URL('./#lobby',p.url()).href,{waitUntil:'domcontentloaded'});
 await p.reload();
 await p.locator('#continue-run').waitFor({timeout:45000});
 await p.getByTestId('offline-open').tap();
 console.log('PASS A: old-version profile and active battle checkpoint');
}

export async function apply(p){
 const id=await p.getByTestId('offline-status').getAttribute('data-next-build');
 await p.getByTestId('offline-apply').tap();
 await expect(p.locator('html')).toHaveAttribute('data-build-id',id,{timeout:90000});
 await p.locator('#continue-run').waitFor({timeout:45000});
 assert.deepEqual(await records(p),saved);
 await p.context().setOffline(true);
 try{
  await p.reload();
  await p.locator('#continue-run').tap({timeout:40000});
  await p.locator('.prepare-button').waitFor({timeout:40000});
  assert.deepEqual((await records(p)).recent.run,saved.recent.run);
  console.log('PASS B: profile + checkpoint intact, continued old battle offline');
  await p.goto(new URL('./#lobby',p.url()).href,{waitUntil:'domcontentloaded'});
  await p.reload();
  await p.locator('.new-profile').tap({timeout:40000});
  await p.locator('#player-name').fill('새벽물결7');
  await p.locator('#start-run').tap({timeout:20000});
  await expect(p.locator('.region-english')).toHaveText('Meadow of Beginnings',{timeout:20000});
  await p.evaluate(()=>document.fonts.ready);
  assert(await p.evaluate(()=>document.fonts.check('650 12px Cinzel')));
  console.log('PASS B: new region title and bundled font offline');
  await p.goto(new URL('./#lobby',p.url()).href,{waitUntil:'domcontentloaded'});
  await p.reload();
  // full-build's next step expects a visible new-run button. A traveler
  // with an active save defaults to Continue, so use the actual "+" menu.
  await p.locator('.new-profile').tap({timeout:30000});
  await p.locator('#player-name').waitFor({timeout:20000});
  await p.locator('#start-run').waitFor({timeout:20000});
  console.log('PASS B: returned to new traveler from active save');
 }finally{await p.context().setOffline(false);}
}
