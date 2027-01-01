// Run after build. Chromium snapshots of source (left) and delivery (right).
// No resampling for the detail pairs. No image editor or network required.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
import {sceneVariants} from '../src/services/sceneAssets.js';

const [dist,out]=process.argv.slice(2);
if(!out)throw Error('node tests/beta0922-image-visual.mjs DIST OUTPUT');
mkdirSync(out,{recursive:true});
const variants=sceneVariants();
const stages=[...variants.keys()].filter(p=>p.startsWith('assets/stages/')&&!p.includes('/monsters/'));
const reference=file=>stages.includes(file)?resolve('art',file.slice('assets/'.length)):resolve('public',file);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1100,height:840},deviceScaleFactor:1});
  const server=await createServer({server:{host:'127.0.0.1',port:0}});
  try{
    await server.listen();
    const url=server.resolvedUrls.local[0]+'qa-images';
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<title>Development art</title>'}));
    await page.goto(url);
    const paths=await page.evaluate(async files=>{
      const {sceneAssetUrl}=await import('/src/services/sceneAssets.js');
      return files.map(file=>new URL(sceneAssetUrl(file),location.href).href);
    },stages);
    for(const [i,url] of paths.entries()){
      assert.ok(url.endsWith(stages[i]),url);
      const r=await page.request.get(url);
      assert.equal(r.status(),200);
      assert.equal(hash(await r.body()),hash(readFileSync(reference(stages[i]))),url);
    }
    console.log('Vite source originals',paths.length);
  }finally{await server.close();}
  const paths=new Map();
  const pair=(file,previous=false)=>{
    const left=previous?resolve('public',file):reference(file);
    const right=dist==='source'?reference(file):resolve(dist,variants.get(file));
    return [left,right].map(path=>{
      const url='https://compare.invalid/'+paths.size;
      paths.set(url,path);
      return url;
    });
  };
  // Detach from the closed dev server before rendering the local-only pairs.
  await page.goto('about:blank');
  await page.route('https://compare.invalid/**',route=>{
    const file=paths.get(route.request().url());
    return route.fulfill({path:file,contentType:file.endsWith('.webp')?'image/webp':'image/png'});
  });
  const shot=async(name,body,columns)=>{
    await page.setContent('<style>body {margin:12px;background:#141c29;color:#fff;font:13px system-ui;display:grid;gap:10px;grid-template-columns:repeat('+columns+',max-content)} section{display:grid;grid-template-columns:1fr 1fr;gap:2px} header{grid-column:span 2;text-align:center} div{overflow:hidden} img{display:block}</style>'+body);
    await page.evaluate(()=>Promise.all([...document.images].map(async img=>{
      try{await img.decode();}catch{throw Error('Could not decode '+img.src);}
    })));
    await page.screenshot({path:resolve(out,name+'.png'),fullPage:true});
  };
  const summary=(file,prev=false)=>'<section><header>'+file.slice('assets/stages/'.length)+' · '+(prev?'0.9.21':'PNG')+' / WebP</header>'+pair(file,prev).map(src=>'<img width="172" src="'+src+'">').join('')+'</section>';
  if(dist!=='source')await shot('stage-updates',stages.map(p=>summary(p,true)).join(''),3);
  const samples=[
    ['shop/background',720,350],['stages/stage-04/entry',340,130],['stages/stage-11/50_combat',980,210],
    ['stages/stage-01/monsters/01_idle',500,620],['stages/stage-03/monsters/12_hit',560,400],
    ['stages/stage-04/monsters/17_idle',420,300],['stages/stage-08/monsters/35_hit',740,780],
    ['stages/stage-10/monsters/48_hit',280,620],['stages/stage-11/monsters/50_idle',500,340]
  ];
  if(dist==='source'){
    await shot('overview',samples.map(([path])=>summary('assets/'+path+'.png')).join(''),3);
  }else{
    const html=samples.flatMap(([path,x,y])=>(
      path.includes('monsters/')?['#111827','#eeeedd']:['#111827']
    ).map(bg=>'<section><header>'+path.split('/').pop()+' ('+x+','+y+') · PNG / WebP</header>'+
      pair('assets/'+path+'.png').map(src=>'<div style="width:174px;height:156px;background:'+bg+'"><img style="margin:-'+y+'px 0 0 -'+x+'px" src="'+src+'"></div>').join('')+'</section>')).join('');
    await shot('scene-details',html,3);
  }
}finally{await browser.close();}
