// Real reward renderer, assigned presentation choices. The immediate selection
// case uses the controller's unmodified choices and actual command path.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const dir=process.argv[2]??'.local-validation/beta0913/sounds';
await mkdir(dir,{recursive:true});
const url='http://127.0.0.1:5402/';
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:5402,strictPort:true,hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch();
try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await p.exposeFunction('tapWhenReady',(x,y)=>p.touchscreen.tap(x,y));
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url,{timeout:180000});
  await p.locator('#start-run').waitFor({timeout:80000});
  await p.evaluate(async()=>{
    const {RunController}=await import('/src/game/runController.js');
    const {newProfile}=await import('/src/services/localStore.js');
    const {AudioManager}=await import('/src/services/audio.js');
    const {renderReward}=await import('/src/ui/progression.js');
    const {prepareReward,revealOffer}=await import('/src/ui/rewardMotion.js');
    const a=new AudioManager(),root=document.querySelector('#app');
    const q=window.q={a,revealOffer,AudioManager,logs:[],actions:[],loads:0};
    const download=a.fetchAudio;
    a.fetchAudio=(...args)=>{q.loads++;return download(...args);};
    q.download=a.fetchAudio;
    document.addEventListener('pointerdown',()=>q.ready=a.unlock(),{once:true});
    const cue=a.cue.bind(a);
    q.trace=[];
    for(const key of ['pointerover','pointerdown','pointerup','focusin','click']){
      document.addEventListener(key,e=>q.trace.push([key,e.target.className,e.pointerType,performance.now()]),true);
    }
    a.cue=(id,opts={})=>{
      q.trace.push([id,performance.now()]);
      if(q.autoTap&&id==='pack_fan'){
        const {x,y}=q.autoTap;q.autoTap=null;
        q.firstTap=window.tapWhenReady(x,y);
      }
      if(opts.baseTime==null)return cue(id,opts);
      const t=opts.baseTime;
      q.lastAudioBase=t;
      const reason=!a.volume||a.muted?'mute':a.samples.buffers.has(id)?'ready':a.samples.pending.has(id)?'pending':'unavailable';
      let node;
      const ctx=a.context;
      const sample=ctx.createBufferSource,tone=ctx.createOscillator;
      ctx.createBufferSource=()=>node=sample.call(ctx);
      ctx.createOscillator=()=>node=tone.call(ctx);
      const ok=cue(id,opts);
      ctx.createBufferSource=sample;ctx.createOscillator=tone;
      const ms=t2=>Math.round((t2-t)*100000)/100;
      const row={id,buffer:reason,delay:opts.delayMs,requested:ms(ctx.currentTime),accepted:ok};
      q.rows.push(row);
      if(!ok){row.result=reason==='ready'?'budget':reason;return false;}
      const v=[...a.samples.voices].find(v=>v.owner===opts.owner&&v.id===id)??[...a.voices].find(v=>v.oscillator===node);
      row.source=v.id?'wav':'synth';
      row.start=ms(v.start);
      row.end=v.id?ms(v.end):null;
      const disconnect=node.disconnect.bind(node);
      node.disconnect=()=>{
        row.stopped=ms(ctx.currentTime);
        row.result=row.ended?'ended':'cancelled';
        disconnect();
      };
      // Track natural completion through the real game handler, which the
      // cancellation path clears before stopping/disconnecting the source.
      const onended=node.onended;
      node.onended=e=>{row.ended=ms(ctx.currentTime);onended.call(node,e);};
      return true;
    };
    q.warm=async()=>{
      prepareReward(a);
      await Promise.all(a.samples.pending.values());
      q.buffers=new Map(a.samples.buffers);
      return {loads:q.loads,cache:q.buffers.size};
    };
    q.clear=()=>{
      q.cleanup?.();q.cleanup=null;
      for(const d of document.querySelectorAll('dialog[open]'))d.close();
    };
    q.open=(code,speed,options={})=>{
      q.clear();
      q.rows=[];q.logs.push({code,speed,mode:options.mode,rows:q.rows});
      const c=q.c=new RunController({profile:{...newProfile('audio'),guidedTutorialCompletedVersion:'0.2.1'}});
      function check(command){
        const result=c.dispatch(command);
        if(!result.ok)throw Error(result.message);
        return result;
      }
      check({type:'NEW_RUN',config:{seed:'packet119'}});
      check({type:'START_BATTLE'});
      const state=c.getState();
      state.progress={stageId:'stage.02',battleNumber:4,roundIndex:0,contentBoundary:null};
      state.combat=null;c._beginBattle(state);
      state.combat.enemyState.hp=0;c._settleVictory(state);c._state=state;
      const view=c.getState();
      if(code!=='HCU'){
        const [H,C,U]=view.reward.choices;
        const entries={H,C,U,R:{kind:'RUNE',runeId:'rune.longSentence',offeredLevel:1,rarity:'RARE'},
          S:{kind:'SERVICE',rarity:'RARE',serviceKind:'POLISH'}};
        view.reward.choices=[...code].map((k,i)=>({...entries[k],choiceId:'test.'+i}));
      }
      if(options.offerId)view.reward.offerId=options.offerId;
      q.cleanup=renderReward(root,view,{fresh:true,audio:a,settings:{speed,...options},command:cmd=>{
        const res=check(cmd);
        q.actions.push(cmd.type);q.clear();
        a.cue('take_card',{owner:'next'});
        return res;
      }});
      const rect=document.querySelector('.mixed-rewards button').getBoundingClientRect();
      return {x:rect.x+rect.width/2,y:rect.y+rect.height/2,offerId:view.reward.offerId,rows:q.rows};
    };
    q.live=()=>[a.samples.voices.size,a.voices.size,document.querySelectorAll('.reward-ink').length];
    q.cancel=()=>{q.clear();return q.live();};
  });
  await p.touchscreen.tap(6,6);
  assert.ok(await p.evaluate(()=>q.ready));
  const warm=()=>p.evaluate(()=>q.warm());
  const open=(code,speed=1,options={})=>p.evaluate(args=>q.open(...args),[code,speed,options]);
  const clean=async()=>assert.deepEqual(await p.evaluate(()=>q.cancel()),[0,0,0]);
  const late=[];
  for(const speed of [1,2]){
    await p.evaluate(()=>q.a.samples.buffers.clear());
    const cold=await open('HCU',speed,{mode:'cold'});
    assert.equal(cold.rows.filter(r=>r.source==='synth').length,4);
    assert.equal(cold.rows.filter(r=>r.source==='wav').length,0);
    await clean();
    const first=await warm(),again=await warm();
    assert.deepEqual(again,first);
    assert.ok(first.cache<=36);
    const warmRun=await open('HCU',speed,{mode:'warm'});
    assert.ok(warmRun.rows.length===8&&warmRun.rows.every(r=>r.accepted&&r.source==='wav'));
    await p.waitForTimeout(1600);
    const clock=await p.evaluate(()=>({state:q.a.context.state,audioMs:(q.a.context.currentTime-q.lastAudioBase)*1000,ended:q.rows.filter(r=>r.result==='ended').length}));
    console.log('warm',speed,clock);
    const playing=await p.evaluate(()=>q.rows.filter(r=>r.result!=='ended'));
    if(playing.length){
      late.push({speed,clock,playing});
      // Keep wall deadline failures. Also record whether the actual audio
      // clock subsequently reaches the longest buffer without cancellation.
      await p.waitForFunction(()=>q.rows.every(r=>r.result==='ended'),null,{timeout:5000});
    }
    await clean();
    await p.evaluate(()=>q.a.configure({volume:0}));
    const zero=await open('HCU',speed,{mode:'volume zero'});
    assert.equal(zero.rows.filter(r=>r.accepted).length,0);
    await p.evaluate(()=>q.a.configure({volume:.45}));
    await clean();
    // Use the same real button position measured in the previous render.
    // Avoid waiting on the remote protocol for layout and trace retrieval
    // before starting a touch in the short 2x opening interval.
    await p.evaluate(({x,y})=>{q.autoTap={x,y};},zero);
    const {x,y,offerId}=await open('HCU',speed,{mode:'skip'});
    assert.deepEqual([x,y],[zero.x,zero.y]);
    const tap=()=>p.touchscreen.tap(x,y);
    await p.evaluate(()=>q.firstTap);
    console.log('after first tap',await p.evaluate(()=>({
      trace:q.trace.slice(-14),live:[...q.a.samples.voices].map(v=>v.id)
    })));
    assert.equal(await p.evaluate(()=>q.actions.length),speed===1?0:1);
    assert.deepEqual(await p.evaluate(()=>q.live()),[0,0,0]);
    await tap();
    assert.equal(await p.evaluate(()=>q.actions.length),speed===1?1:2);
    assert.deepEqual(await p.evaluate(()=>[...q.a.samples.voices].map(v=>v.owner)),['next']);
    await p.evaluate(()=>q.a.cancelCues('next'));
    const duplicate=await open('HCU',speed,{mode:'duplicate',offerId});
    assert.equal(duplicate.rows.length,0);
    await clean();
  }
  for(const code of ['CCC','RUC','RRR','HHC','SUU','H','S','RSR']){
    const {rows}=await open(code);
    const allRunes=/^R+$/.test(code);
    const expected=allRunes?['rune_shimmer']:['pack_fan'];
    for(const [i,k] of [...code].entries()){
      if(k==='R')expected.push('rune_offer_'+(i+1));
      else expected.push('deal_'+(i+1),'face_'+(i+1));
    }
    const last=code.includes('H')?'H':'U';
    if(code.includes(last)){
      const id=last==='H'?'rare_glint':'uncommon';
      expected.push(id);
      assert.equal(rows.find(row=>row.id===id).delay,code.lastIndexOf(last)*78+315);
    }
    assert.deepEqual(rows.filter(r=>r.source==='wav').map(r=>r.id).sort(),expected.sort());
    await clean();
  }
  for(const mode of ['pagehide','visibilitychange','effectsOff','reducedMotion','competition']){
    if(mode==='competition')await p.evaluate(()=>{for(let i=0;i<8;i++)q.a.play('charge',{startAt:q.a.context.currentTime+.12});});
    const {rows}=await open('HCU',1,{mode,[mode]:true});
    if(mode==='pagehide'||mode==='visibilitychange'){
      await p.evaluate(mode=>(mode==='pagehide'?window:document).dispatchEvent(new Event(mode)),mode);
      assert.deepEqual(await p.evaluate(()=>q.live()),[0,0,0]);
    }
    if(mode==='competition'){
      assert.ok(rows.every(r=>r.result==='budget'));
      assert.deepEqual(await p.evaluate(()=>q.live()),[0,8,1]);
      await p.evaluate(()=>q.a.stopAll());
    }
    if(mode==='effectsOff'||mode==='reducedMotion')assert.deepEqual(rows.map(r=>r.id),['pack_fan']);
    await clean();
  }
  for(const mode of ['decode failure','late load']){
    await p.evaluate(async mode=>{
      const a=q.a;
      a.samples.buffers.delete('pack_fan');
      a.fetchAudio=mode==='decode failure'?()=>Promise.resolve(new Response('invalid')):
        (...args)=>new Promise(r=>{q.release=()=>r(q.download(...args));});
      const pending=a.prepareCues(['pack_fan']);
      if(mode==='decode failure')await pending;
    },mode);
    const {rows}=await open('HCU',1,{mode});
    const pack=rows.find(r=>r.id==='pack_fan');
    assert.equal(pack.source,'synth');
    assert.equal(pack.buffer,mode==='decode failure'?'unavailable':'pending');
    await clean();
    await p.evaluate(async()=>{
      q.a.fetchAudio=q.download;
      q.release?.();await Promise.all(q.a.samples.pending.values());
      await q.a.prepareCues(['pack_fan']);
    });
    assert.deepEqual(await p.evaluate(()=>q.live()),[0,0,0]);
  }
  const logs=await p.evaluate(()=>q.logs);
  await writeFile(dir+'/live.json',JSON.stringify(logs,null,2)+'\n');
  console.log(logs.length,'reward renders',logs.flatMap(l=>l.rows).length,'requests');

  // Silence exactly one real buffer without changing envelope, length or priority.
  // Measure every slot in the stereo game bus, including services and ties.
  const {matrix,listen}=await p.evaluate(async()=>{
    const real=q.buffers;
    const silent=new Map([...real].map(([k,b])=>[k,new AudioBuffer({
      length:b.length,sampleRate:b.sampleRate,numberOfChannels:b.numberOfChannels
    })]));
    async function render(code,speed,skip){
      const ctx=new OfflineAudioContext(2,72000,48000);
      const proxy=new Proxy(ctx,{set:(o,k,v)=>Reflect.set(o,k,v,o),get(o,k){
        if(k==='state')return 'running';
        const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;
      }});
      const audio=new q.AudioManager({contextFactory:()=>proxy});
      if(!await audio.unlock())throw Error('Offline context unavailable');
      audio.configure({volume:.45});
      for(const [key,b] of real)audio.samples.buffers.set(key,key===skip?silent.get(key):b);
      audio.prepareCues=()=>{};
      const choices=[...code].map(k=>({kind:k==='R'?'RUNE':k==='S'?'SERVICE':'CARD',
        rarity:k==='U'?'UNCOMMON':k==='C'?'COMMON':'RARE'}));
      const d=document.createElement('dialog');
      d.innerHTML='<div class="mixed-rewards">'+choices.map(c=>
        '<div class="reward-choice"><div class="'+({RUNE:'rune-art',SERVICE:'service-symbol',CARD:'word-card'})[c.kind]+
        '" style="width:90px;height:80px"></div><button>pick</button></div>').join('')+'</div>';
      document.body.append(d);d.showModal();
      const end=q.revealOffer(d,{offerId:crypto.randomUUID(),choices},{audio,settings:{speed},fresh:true});
      const voices=[...audio.samples.voices];
      const peak=Math.max(...voices.map(v=>voices.filter(w=>w.start<=v.start&&w.end>v.start).length));
      const buf=await ctx.startRendering();
      end();d.close();d.remove();
      return {channels:[buf.getChannelData(0),buf.getChannelData(1)],voices:voices.map(v=>v.id),peak};
    }
    const matrix=[],listen=[];
    for(const code of ['HCC','CHC','CCH','UCC','HC','CH','UC','CCC','RUC','RRR','HHC','SUU','H','S','RSR']){
      for(const speed of [1,1.5,2]){
        const full=await render(code,speed),expected=[];
        const runes=/^R+$/.test(code),gap=runes?93:78;
        if(!runes)expected.push(['pack_fan',0]);
        for(const [i,c] of [...code].entries()){
          if(c==='R')expected.push(['rune_offer_'+(i+1),i*gap]);
          else expected.push(['deal_'+(i+1),i*gap],['face_'+(i+1),i*gap+264]);
        }
        if(runes)expected.push(['rune_shimmer',(code.length-1)*gap+245]);
        const accent=code.includes('H')?'H':'U';
        if(code.includes(accent))expected.push([accent==='H'?'rare_glint':'uncommon',code.lastIndexOf(accent)*78+315]);
        const rms={};
        for(const [id,ms] of expected){
          const part=await render(code,speed,id);
          const lo=Math.max(0,Math.floor(48*(ms/speed-15))),hi=Math.ceil(48*(ms/speed+85));
          rms[id]=full.channels.map((x,ch)=>{
            let sum=0;
            for(let i=lo;i<hi;i++)sum+=(x[i]-part.channels[ch][i])**2;
            return Math.sqrt(sum/(hi-lo));
          });
        }
        const levels=full.channels.map(x=>{
          let peak=0,sum=0;
          for(const v of x){peak=Math.max(peak,Math.abs(v));sum+=v*v;}
          return {peak,rms:Math.sqrt(sum/x.length)};
        });
        matrix.push({code,speed,voices:full.voices,count:full.peak,levels,rms});
        if(['HCC','HC','RUC'].includes(code)&&speed!==1.5){
          const pcm=new Int16Array(144000);
          for(let i=0;i<pcm.length;i++)pcm[i]=Math.round(full.channels[i%2][i>>1]*32767);
          const bytes=new Uint8Array(pcm.buffer);
          let str='';
          for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
          listen.push(btoa(str));
        }
      }
    }
    return {matrix,listen};
  });
  await writeFile(dir+'/levels.json',JSON.stringify(matrix,null,2)+'\n');
  await writeFile(dir+'/listen.s16le',Buffer.concat(listen.map(x=>Buffer.from(x,'base64'))));
  assert.equal(matrix.length,45);
  let slots=0,minimum=Infinity,peak=0,maxVoices=0;
  for(const row of matrix){
    assert.deepEqual(row.voices.sort(),Object.keys(row.rms).sort());
    slots+=row.voices.length;
    minimum=Math.min(minimum,...Object.values(row.rms).flat());
    peak=Math.max(peak,...row.levels.map(l=>l.peak));
    maxVoices=Math.max(maxVoices,row.count);
  }
  console.log({slots,minimum,peak,maxVoices});
  assert.ok(minimum>=1e-5&&peak>0&&peak<1&&maxVoices<=6);
  assert.deepEqual(errors,[]);
  assert.deepEqual(late,[]);
}finally{await browser.close();await server.close();}
