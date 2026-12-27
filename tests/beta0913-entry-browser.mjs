// Evidence for entry announcements and region-dependent UI colours. Local profiles only.
// The command stream is the traveler1.json produced by beta099-journey (school-7).
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {start,send,resume} from './helpers/starter096.js';
import {RunController} from '../src/game/runController.js';
import {previewEntry} from '../src/game/entryPreview.js';

const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle');
const output='.local-validation/beta0913/entry';
const old=process.argv.includes('--before');
const out=output+(old?'/before':'/after');
const version=old?'before':'after';
const fixtures=output+'/checkpoints.json';
await mkdir(out,{recursive:true});
async function capture(){
  const file=process.env.SB_ENTRY_TRIP||'.local-validation/beta0912/flow/new/traveler1.json';
  const {seed,difficulty,deck,commands}=JSON.parse(await readFile(file,'utf8'));
  const c=start(deck,{difficulty,seed});
  const previous=commands.find(cmd=>cmd.type==='FINISH_PRESENTATION').attackId.split(':')[0];
  const stream=JSON.parse(JSON.stringify(commands).replaceAll(previous,c.getState().runId));
  const shops=[],entries=[],later=[],receipts=[];
  for(const cmd of stream){
    const {type}=cmd;
    if(type==='ENTER_STAGE')entries.push({state:c.getState()});
    send(c,type,cmd);
    if(type==='ENTER_STAGE'){
      const {state}=entries.at(-1),after=c.getState(),preview=previewEntry(state);
      const gained=after.activeCardIds.slice(state.activeCardIds.length).map(id=>after.cardInstances[id].cardDefId);
      assert.deepEqual(gained,preview.cardDefIds);
      entries.at(-1).gained=gained;
    }
    if(!['NEXT_STAGE','CHOOSE_REWARD','SKIP_REWARD','FINISH_PRESENTATION'].includes(type))continue;
    const state=c.getState();
    if(state.status==='BETWEEN_BATTLES'&&[4,48,49].includes(state.progress.battleNumber))later.push(state);
    if(state.status!=='SHOP')continue;
    shops.push(state);
    // Exercise a real optional purchase on a fork of the save. Do not change the journey.
    const fork=new RunController({profile:structuredClone(c.getProfile())});
    send(fork,'RESUME_RUN',{state:structuredClone(state)});
    const id=state.activeCardIds.find(id=>state.cardInstances[id].cardDefId==='card.be'&&!state.cardInstances[id].polishLevel);
    if(!id||state.economy.gold<state.shop.services.POLISH.price)continue;
    const transaction={type:'SHOP_SERVICE',serviceKind:'POLISH',targetCardInstanceId:id,
      expectedRevision:state.revision,commandId:'entry-colour-'+state.revision,shopId:state.shop.shopId};
    const result=send(fork,transaction.type,transaction);
    receipts.push({before:state,after:fork.getState(),transaction,result});
  }
  assert.equal(c.getState().progress.contentBoundary,'FINAL50_CLEAR');
  assert.equal(entries.length,10);
  assert.equal(later.length,3);
  assert.deepEqual(shops.map(s=>s.progress.battleNumber-1),[3,12,22,32,42,47]);
  const harbor=start('traveler',{seed:'review-28'});
  const review=await readFile(new URL('fixtures/beta0912-review-28.json',import.meta.url),'utf8');
  for(const event of JSON.parse(review.replaceAll('__RUN__',harbor.getState().runId)))send(harbor,event.type,event);
  const original=harbor.getState();
  const act=(type,args)=>send(harbor,type,{shopId:original.shop.shopId,expectedRevision:harbor.getState().revision,commandId:'entry-'+harbor.getState().revision,...args});
  act('SHOP_SERVICE',{serviceKind:'REMOVE',targetCardInstanceId:original.activeCardIds.find(id=>original.cardInstances[id].cardDefId==='card.make'),confirmRemoval:true});
  resume(harbor);
  const removed=harbor.getState();
  act('LEAVE_SHOP');
  const intro=harbor.getState();
  send(harbor,'ENTER_STAGE');
  assert.equal(harbor.getState().activeCardIds.length,29);
  await writeFile(fixtures,JSON.stringify({shops,entries,later,receipts,removed,intro,original}));
  console.log({seed,shops:shops.length,entries:entries.map(e=>e.gained),later:later.length,receipts:receipts.length});
}
if(process.argv.includes('--capture')){
  await capture();
  process.exit(0);
}

const {shops,entries,later,receipts,removed,intro,original}=JSON.parse(await readFile(fixtures,'utf8'));
const port=5403,host='127.0.0.1';
const site='http://'+host+':'+port+'/';
const server=await createServer({root:resolve(old?'../beta0913-base':'.'),base:'/',logLevel:'error',server:{host,port,strictPort:true,watch:null,hmr:false}});
await server.listen();
const browser=await chromium.launch();
const issues=[],counts=[],samples=[],identities=[],polish=[];
let p;
async function page(width,height){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<960,hasTouch:width<960});
  await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  page.on('pageerror',e=>issues.push(e.message));
  await page.goto(site,{timeout:180000});
  await page.locator('#start-run').waitFor({timeout:60000});
  await page.evaluate(async()=>{
    const {renderShop}=await import('/src/ui/shop.js');
    const {renderBetween}=await import('/src/ui/progression.js');
    const {showTransactionFeedback}=await import('/src/ui/transactionFeedback.js');
    const {wordCard}=await import('/src/ui/cards.js');
    const {cardModel}=await import('/src/ui/models.js');
    const {runeArt}=await import('/src/ui/runeArt.js');
    const {runeForVersion}=await import('/src/data/runes.js');
    const root=document.getElementById('app');
    const noop=()=>{};
    let dispose,clear;
    window.paint=(state)=>{
      clear?.();dispose?.();
      const source=JSON.stringify(state),shop=state.status==='SHOP',first=state.status==='STAGE_INTRO';
      const actions={onSaves:noop,onDictionary:noop,onLobby:noop};
      dispose=shop?renderShop(root,state,{...actions,command:noop,onRecords:noop}):
        renderBetween(root,state,{...actions,first,onBack:first&&noop,onSettings:first&&noop,onNext:noop,encounterIndex:first?0:state.progress.roundIndex+1});
      if(JSON.stringify(state)!==source)throw Error('Render modified state');
      const text=root.querySelector(shop?'.shop-counts':'.preparation-resources').innerText;
      return {theme:document.body.dataset.stageTheme,text,focus:getComputedStyle(document.body).getPropertyValue('--scene-focus')};
    };
    window.receipt=({before,after,transaction,result})=>{
      window.paint(after);
      clear=showTransactionFeedback(root,before,after,result,transaction,{effectsOff:true});
    };
    window.inspectMaterial=(state)=>{
      const parent=document.createElement('div');
      parent.style.cssText='position:fixed;visibility:hidden;pointer-events:none';
      document.body.append(parent);
      for(const [key,level] of [['make',1],['help',2],['operation.recycle',1],['than',0]]){
        const instance={instanceId:key,cardDefId:'card.'+key,polishLevel:level,temporary:key==='than'};
        const model=cardModel(instance,null,state,state.wordPolishPolicy);
        parent.append(wordCard(model,{readonly:true}));
      }
      parent.append(runeArt(runeForVersion('rune.svoo',state)));
      const result=[...parent.children].map(n=>{
        const css=getComputedStyle(n);
        return {type:n.className,face:css.backgroundImage,base:css.backgroundColor,
          band:css.getPropertyValue('--pos'),rune:css.getPropertyValue('--rune-color'),
          parts:[...n.querySelectorAll('.card-pos-band>span')].map(b=>getComputedStyle(b).backgroundColor),
          print:[...n.querySelectorAll('.polish-spark,.card-rarity-label,.card-type-badge')].map(el=>[el.textContent,getComputedStyle(el).color]),
          icon:n.querySelector('img')?.src,
          // An image has no printed text. Sample its actual filter and gem identity,
          // not the region's unused inherited foreground on the wrapper.
          filter:getComputedStyle(n.querySelector('img')??n).filter,
          ink:n.matches('.word-card')?getComputedStyle(n.querySelector('.card-word,.operation-name')).color:null};
      });
      parent.remove();
      return result;
    };
  });
  return page;
}

// Contrast comes from the composited pixels under each text run. Hide the
// glyphs only while sampling, leaving layout, lighting and backdrops intact.
function lum(channels){
  return channels.reduce((sum,v,i)=>{
    const c=v/255;
    return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },0);
}
function ratio(c,b){
  const a=lum(c),d=lum(b);
  return (Math.max(a,d)+.05)/(Math.min(a,d)+.05);
}
async function contrast(selector,id,state){
  const box=await p.locator(selector).first().evaluate(node=>{
    const css=getComputedStyle(node);
    const ctx=document.createElement('canvas').getContext('2d');
    const rgb=colour=>{
      ctx.fillStyle=colour;ctx.fillRect(0,0,1,1);
      return [...ctx.getImageData(0,0,1,1).data.slice(0,3)];
    };
    const focus=getComputedStyle(document.body).getPropertyValue('--scene-focus');
    const r=node.getBoundingClientRect();
    const text=[];
    const it=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    while(it.nextNode()){
      const part=it.currentNode;
      if(!part.textContent.trim()||part.parentElement.closest('.word-card,.run-badge'))continue;
      const range=document.createRange();range.selectNodeContents(part);
      for(const rect of range.getClientRects())if(rect.width&&rect.height)
        text.push({rect:rect.toJSON(),color:rgb(getComputedStyle(part.parentElement).color)});
    }
    return {bounds:r.toJSON(),text,border:rgb(css.borderTopColor),outline:rgb(css.outlineColor),
      themeFocus:rgb(focus),offset:parseFloat(css.outlineOffset),focus:node.matches(':focus-visible'),
      borderStyle:css.borderTopStyle,button:node.matches('button'),opacity:css.opacity,active:node.matches(':active')};
  });
  const {bounds:r}=box;
  const clip={x:Math.max(0,Math.floor(r.x)-6),y:Math.max(0,Math.floor(r.y)-6),
    width:Math.ceil(r.width)+12,height:Math.ceil(r.height)+12};
  const image=PNG.sync.read(await p.screenshot({clip,style:selector+','+selector+' *{-webkit-text-fill-color:transparent!important;text-shadow:none!important}'}));
  const pixel=(x,y)=>{
    const offset=(Math.floor(y-clip.y)*image.width+Math.floor(x-clip.x))*4;
    return [...image.data.subarray(offset,offset+3)];
  };
  const readings=[];
  for(const {rect,color} of box.text){
    for(const x of [.1,.3,.5,.7,.9])for(const y of [.25,.5,.75]){
      const value=ratio(color,pixel(rect.left+x*rect.width,rect.top+y*rect.height));
      readings.push(value);
    }
  }
  const row={id,state,body:Math.min(...readings)};
  if(box.button){
    const bg=pixel(r.x+r.width*.5,Math.floor(r.y)-1);
    row.edge=ratio(box.border,bg);
    if(row.edge<3)console.log({id,state,css:box.border,outer:box.outline,y:r.y,bg,pixels:[-3,-2,-1,0,1].map(d=>pixel(r.x+r.width*.5,r.y+d))});
    if(state==='key'){
      row.outline=ratio(box.outline,bg);
      assert.ok(box.focus);
      if(!old)assert.deepEqual(box.outline,box.themeFocus);
    }
    if(state==='down')assert.ok(box.active);
    if(state==='disabled')assert.equal(box.borderStyle,'dashed');
    assert.equal(box.opacity,'1');
  }
  for(const key of ['body','edge','outline']){
    if(!(key in row))continue;
    const minimum=key==='body'?4.5:3;
    if(!Number.isFinite(row[key])||row[key]<minimum)issues.push([id,state,key,row[key]]);
    row[key]=+row[key].toFixed(2);
  }
  samples.push(row);
}
async function controls(selector,id){
  const button=p.locator(selector);
  await p.mouse.move(1,1);
  await button.scrollIntoViewIfNeeded();
  await p.waitForTimeout(170);
  await contrast(selector,id,'normal');
  await button.hover();await p.waitForTimeout(170);
  await contrast(selector,id,'hover');
  await p.mouse.down();await p.waitForTimeout(170);
  await contrast(selector,id,'down');
  await p.mouse.move(1,1);await p.mouse.up();
  await button.focus();await p.keyboard.press('Shift+Tab');await p.keyboard.press('Tab');
  await p.waitForTimeout(170);
  await contrast(selector,id,'key');
  // The preparation button normally has no disabled state. Check its real
  // stylesheet without issuing a command or mutating controller state.
  await button.evaluate(el=>el.disabled=true);
  await p.waitForTimeout(170);await contrast(selector,id,'disabled');
  await button.evaluate(el=>el.disabled=false);
}
async function observe(s){
  const rendered=await p.evaluate(state=>window.paint(state),s);
  const stage=s.progress.stageId;
  const shop=s.status==='SHOP',next=s.status==='BETWEEN_BATTLES';
  const preview=previewEntry(s),n=s.activeCardIds.length;
  const added=next?0:preview.cardDefIds.length;
  const choice=!next&&preview.choices.length?(stage==='stage.04'?'연결어 선택':'관계사 선택'):null;
  const expected=shop?{'stage.02':'stage.01','stage.04':'stage.03','stage.06':'stage.05','stage.08':'stage.07','stage.10':'stage.09','stage.final':'stage.10'}[stage]:stage;
  assert.equal(rendered.theme,expected);
  const {text}=rendered;
  const hints=[...text.matchAll(/입장 시 \+(\d+)장/g)].map(m=>+m[1]);
  const options=text.match(/연결어 선택|관계사 선택/g)??[];
  assert.ok(text.includes('덱 '+n+'장'));
  if(!old){
    assert.deepEqual(hints,added?[added]:[]);
    assert.deepEqual(options,choice?[choice]:[]);
  }
  counts.push({stage,status:s.status,battle:s.progress.battleNumber,deck:n,added,choice,...rendered});
  if(shop)await p.locator('.scene-backdrop[data-ready=true]').waitFor({state:'attached'});
  else for(const name of ['preparation-scene','monster-preview-image'])await p.locator('.'+name+'[data-ready=true]').waitFor();
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.querySelectorAll('#app img'),n=>n.decode()));});
  await p.waitForTimeout(100);
  return rendered;
}
async function image(name){
  await p.screenshot({path:out+'/'+name+'.jpg',type:'jpeg',quality:88});
}

try{
  p=await page(1366,768);
  for(const shop of shops){
    const view=await observe(shop),id='shop-'+view.theme.slice(6);
    const demo=await p.evaluate(s=>window.inspectMaterial(s),shop);
    if(identities.length)assert.deepEqual(demo,identities[0]);
    identities.push(demo);
    if(['shop-01','shop-03','shop-09'].includes(id))await image(id);
    if(!old){
      await contrast('.shop-counts',id,'resources');
      await controls('#leave-shop',id);
      await contrast('.shop-service[data-service-kind=POLISH] p',id,'description');
    }
    const prep=entries.find(entry=>entry.state.progress.stageId===shop.progress.stageId);
    const screen=await observe(prep.state);
    const arrival=await p.evaluate(s=>window.inspectMaterial(s),prep.state);
    assert.deepEqual(arrival,identities[0]);
    identities.push(arrival);
    const name='prep-'+screen.theme.slice(6);
    if(['prep-02','prep-04','prep-10'].includes(name))await image(name);
    if(!old){
      await contrast('.preparation-resources',name,'resources');
      await controls('#first-battle-start',name);
    }
  }
  assert.equal(shops.length,6);
  assert.equal(identities.length,12);
  const [single,split,operation,ice,gem]=identities[0];
  assert.equal(single.print.some(([label])=>label.trim()==='✦'),true);
  assert.equal(split.parts.length,2);
  assert.match(operation.type,/operation-card/);
  assert.equal(ice.print.some(([label])=>label==='빙정'),true);
  assert.ok(gem.icon&&gem.rune);
  if(!old){
    const before=JSON.parse(await readFile(output+'/before/entries.json','utf8'));
    assert.deepEqual(JSON.parse(JSON.stringify(identities[0])),before.materials);
  }
  console.log('shops and arrivals',counts.length,'contrast checks',samples.length,'below target',issues);
  await p.setViewportSize({width:1920,height:1080});
  for(const receipt of receipts){
    await p.evaluate(r=>window.receipt(r),receipt);
    const note=p.locator('.polish-success');
    await note.waitFor();
    await p.locator('.scene-backdrop[data-ready=true]').waitFor({state:'attached'});
    await p.evaluate(async()=>Promise.all(Array.from(document.querySelectorAll('#app img'),n=>n.decode())));
    await p.waitForTimeout(120);
    const detail=await note.evaluate(n=>{
      const css=getComputedStyle(n);
      return {theme:document.body.dataset.stageTheme,text:n.innerText,border:css.borderColor,
        background:css.backgroundImage,shadow:css.boxShadow,filter:css.filter,
        printed:n.querySelector('.word-card')?.className};
    });
    if(!old){
      assert.equal(detail.filter,'none');
      await contrast('.polish-success','polish-'+detail.theme,'confirmation');
    }
    if([0,1].includes(polish.length))await image('polish-'+polish.length);
    polish.push(detail);
  }
  await p.close();
  p=await page(390,844);
  const departure=start('traveler',{seed:'review-28'});
  send(departure,'RESUME_RUN',{state:original});
  send(departure,'LEAVE_SHOP',{shopId:original.shop.shopId,commandId:'no-purchase',expectedRevision:original.revision});
  await observe(departure.getState());
  await image('for');
  for(const state of [original,removed,intro]){
    await observe(state);
    await image(state===original?'harbor':state===removed?'removed':'arrival');
  }
  for(const entry of entries){
    if(shops.some(s=>entry.state.progress.stageId===s.progress.stageId))continue;
    await observe(entry.state);
  }
  for(const state of later)await observe(state);
  const sky=shops[1];
  for(const [width,height] of [[320,568],[568,320],[768,1024]]){
    await p.setViewportSize({width,height});
    await observe(sky);
    await image('choice-'+width);
    assert.equal(await p.locator('.shop-heading').evaluate(n=>n.scrollWidth>n.clientWidth+1),false);
  }
  await p.close();
  console.log({version,offers:counts.length,checks:samples.length,receipts:polish.length,issues});
  if(!old)assert.deepEqual(issues,[]);
}finally{
  await writeFile(out+'/entries.json',JSON.stringify({version,chromium:browser.version(),counts,samples,materials:identities[0],polish,issues},null,2)+'\n');
  await browser.close();
  await server.close();
}
