// Only draw order is assigned. No obstacle/card is inserted; EXCHANGE is the game command.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir=process.argv[2];
const read=s=>JSON.parse(readFileSync(dir+'/traveler1'+s+'.json','utf8'));
const start=read('-submit-27-6'),run=read('');
const i=run.results.findIndex(r=>r.n===27&&r.killed);
const pos=run.commands.flatMap((c,k)=>c.type==='SUBMIT'?[k]:[])[i];
const commands=JSON.parse(JSON.stringify(run.commands.slice(pos,pos+5)).replaceAll(run.commands[pos+1].attackId.split(':')[0],start.state.runId));
const server=await createServer({base:'/',logLevel:'error',server:{port:5399,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5399/',{timeout:120000});
 await p.locator('#player-name').click({timeout:75000});
 await p.evaluate(async ({start,commands})=>{
  const {RunController}=await import('/src/game/runController.js');
  const {renderCombat}=await import('/src/ui/combat.js');
  const {AudioManager,audio:ambient}=await import('/src/services/audio.js');
  const {captureCardMovement,presentCardMovement}=await import('/src/ui/cardMovement.js');
  const c=new RunController({profile:start.profile}),root=document.querySelector('#app');
  const send=cmd=>{const r=c.dispatch(cmd);if(!r.ok)throw Error(cmd.type+' '+r.message);return r};
  send({type:'RESUME_RUN',state:start.state});
  for(const cmd of commands)send(cmd);
  const base=c.getState(),b=base.combat;
  if(base.progress.battleNumber!==28||b.temporaryCardIds.length!==2)throw Error('Wrong encounter');
  ambient.configure({muted:true});
  const audio=new AudioManager(),calls=[];
  if(!await audio.unlock())throw Error('audio locked');
  await audio.prepareBattle(base);
  const cue=audio.cue.bind(audio);
  audio.cue=(id,o)=>{const ok=cue(id,o);calls.push([id,o.rate,ok]);return ok;};
  let view;
  window.setup=async (dust,cancel)=>{
   view?.cleanup();
   const s=structuredClone(base);
   const ids=s.combat.drawIds;
   const k=ids.findIndex(id=>b.temporaryCardIds.includes(id)===dust);
   if(k<0)throw Error('Missing real draw');
   ids.unshift(ids.splice(k,1)[0]);
   send({type:'RESUME_RUN',state:s});
   calls.length=0;
   window.done=null;
   view=renderCombat(root,c.getState(),{command:cmd=>window.done=go(cmd)});
   await view.imagesReady;
   await document.fonts.ready;
   async function go(cmd){
    const before=captureCardMovement(root);
    const r=send(cmd),after=c.getState();
    view.cleanup();
    view=renderCombat(root,after,{locked:true});
    const ac=new AbortController();
    const layers=[],original=Element.prototype.animate;
    Element.prototype.animate=function(frames,options){
     if(this.classList.contains('transfer-copy'))layers.push([this.parentElement.dataset.phase,this.dataset.cardKind??'back',frames[1].transform]);
     return original.call(this,frames,options);
    };
    try{
     const movement=presentCardMovement(root,r.cardMovement,before,{audio,signal:ac.signal});
     if(cancel)ac.abort();
     const result=await movement;
     if(JSON.stringify(after)!==JSON.stringify(c.getState())||after.combat.enemyState.hp!==b.enemyState.hp||after.stats.attacks!==base.stats.attacks)throw Error('combat mutated');
     return {status:result.status,layers,calls,
      residual:document.querySelectorAll('.transfer-copy,.transfer-awaiting,.card-transfer-layer,.combat-impact-stage').length,
      voices:audio.samples.voices.size,exchange:b.exchangesRemaining-after.combat.exchangesRemaining};
    }finally{Element.prototype.animate=original}
   }
  };
 },{start,commands});
 for(const [dust,cancel] of [[false,false],[true,false],[true,true]]){
  await p.evaluate(([d,c])=>setup(d,c),[dust,cancel]);
  await p.locator('.hand-cards .word-card:not(.obstacle-card) .card-select:visible').first().click();
  await p.locator('#discard-selected').click();
  const data=await p.evaluate(()=>window.done);
  console.log(JSON.stringify({dust,cancel,...data}));
  assert.deepEqual(errors,[]);
  assert.equal(data.status,cancel?'INTERRUPTED':'FINISHED');
  assert.deepEqual([data.residual,data.voices,data.exchange],[0,0,1]);
  assert.deepEqual(data.layers.map(x=>x[0]),cancel?['DISCARD']:['DISCARD','DRAW']);
  assert.deepEqual(data.calls.map(x=>x[0]),cancel?['deal_2']:['deal_2',dust?'shield':'deal_1']);
  assert.ok(data.calls.every(x=>x[2]));
  if(dust&&!cancel)assert.equal(data.layers[1][1],'OBSTACLE');
 }
}finally{await browser.close();await server.close()}
