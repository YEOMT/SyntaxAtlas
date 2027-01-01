import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {sceneVariants,sceneBackgroundPath,sceneAssetUrl} from '../src/services/sceneAssets.js';
import {qualityPasses} from '../tools/sceneImageBuild.js';

test('scene delivery keeps all 132 distinct artist paths and only changes physical URLs',()=>{
  const variants=sceneVariants();
  assert.equal(variants.size,132);
  assert.equal(new Set(variants.values()).size,132);
  assert.equal([...variants.keys()].filter(p=>p.includes('/monsters/')).length,103);
  for(const [src,url] of variants){
    assert.equal(url,src.slice(0,-4)+'.webp');
    assert.ok(sceneAssetUrl(src).endsWith(url));
  }
  for(const file of ['10__idle','11__idle','12_0_idle','12_1_idle','12_2_idle','12_3_idle','12_hit']){
    assert.ok(variants.has('assets/stages/stage-03/monsters/'+file+'.png'));
  }
  for(const stage of [10,11])assert.ok(variants.has('assets/stages/stage-'+stage+'/monsters/48_hit.png'));
  const final=sceneBackgroundPath('stage.final','combat','boss.final.deep');
  assert.equal(final,'assets/stages/stage-11/49_combat.png');
  assert.equal(sceneVariants([final]).has(final),false);
  assert.equal(sceneAssetUrl(null),null);
  for(const file of ['assets/qr.png','assets/ending/bgm.mp3','assets/stages/stage-11/49_bgm.mp3']){
    assert.ok(sceneAssetUrl(file).endsWith(file));
  }
});

test('new stage art matches all 24 supplied SHA-256 hashes, original public URLs remain intact',()=>{
  const rows=readFileSync('art/stages.csv','utf8').trim().split(/\r?\n/).slice(1);
  const backgrounds=[...sceneVariants().keys()].filter(p=>p.startsWith('assets/stages/')&&!p.includes('/monsters/'));
  const remaining=new Set(backgrounds);
  assert.equal(rows.length,24);
  for(const row of rows){
    const [,,,,,,length,path,hash]=JSON.parse('['+row+']');
    assert.ok(remaining.delete(path.slice('public/'.length)),path);
    const source=readFileSync(path.replace('public/assets/','art/'));
    assert.equal(source.length,+length);
    assert.equal(createHash('sha256').update(source).digest('hex'),hash,path);
    assert.ok(readFileSync(path).length>0);
  }
  assert.equal(remaining.size,0);
});

test('WebP acceptance ignores transparent RGB but rejects changed alpha, silhouette, resolution or colour',()=>{
  const frame=(r,g,b,a=255)=>({info:{width:2,height:1},data:Buffer.from([r,g,b,a,0,0,0,0])});
  const base=frame(50,80,100);
  const almost=frame(51,80,100);
  almost.data[4]=245;
  assert.ok(qualityPasses(base,almost));
  assert.ok(!qualityPasses(base,frame(50,80,100,254)));
  assert.ok(!qualityPasses(base,frame(250,80,100)));
  assert.ok(!qualityPasses(base,{...base,info:{width:1,height:2}}));
  assert.ok(!qualityPasses(frame(0,0,0,0),frame(0,0,0,0)));
});
