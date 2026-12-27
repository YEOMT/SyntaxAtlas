import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as bank from '../src/services/cueBank.js';
import {AudioManager} from '../src/services/audio.js';

const durations=Object.fromEntries(Object.keys(bank.leadMs).map(id=>{
  const wav=readFileSync(new URL('../public/assets/sfx/beta0912/'+id+'.wav',import.meta.url));
  return [id,wav.readUInt32LE(wav.indexOf('data')+4)/wav.readUInt32LE(28)];
}));
function bus(){
  const audio=new AudioManager(),noop=()=>{};
  const param={setValueAtTime:noop,linearRampToValueAtTime:noop,exponentialRampToValueAtTime:noop};
  const source=()=>({playbackRate:{},frequency:param,connect:noop,disconnect:noop,start:noop,stop:noop});
  audio.sfx={gain:{}};
  audio.context={state:'running',currentTime:1,createBufferSource:source,createOscillator:source,
    createGain:()=>({gain:param,connect:noop,disconnect:noop})};
  for(const [id,duration] of Object.entries(durations))audio.samples.buffers.set(id,{duration});
  return audio;
}

function *permutations(count){
  if(count===0){yield '';return;}
  for(const prefix of permutations(count-1))for(const suffix of 'CHURS')yield prefix+suffix;
}
function offer(code){
  return [...code].map(x=>({kind:x==='R'?'RUNE':x==='S'?'SERVICE':'CARD',
    rarity:x==='U'?'UNCOMMON':x==='C'?'COMMON':'RARE'}));
}
test('0913 reveal slots, signed leads, last highest card and sample overlap for 465 plans',()=>{
  const audio=bus();
  for(const speed of [1,1.5,2])for(const count of [1,2,3])for(const code of permutations(count)){
    const {gap,cues}=bank.rewardPlan(offer(code),speed);
    const runes=/^R+$/.test(code),accent=code.includes('H')?'H':'U';
    assert.equal(gap,runes?93:78);
    const expected=[];
    if(!runes)expected.push(['pack_fan',0]);
    for(const [i,kind] of [...code].entries()){
      if(kind==='R')expected.push(['rune_offer_'+(i+1),i*gap]);
      else expected.push(['deal_'+(i+1),i*gap],['face_'+(i+1),i*gap+264]);
    }
    if(code.includes(accent))expected.push([accent==='H'?'rare_glint':'uncommon',78*code.lastIndexOf(accent)+315]);
    if(runes)expected.push(['rune_shimmer',93*(count-1)+245]);
    const start=([id,ms])=>Math.max(0,ms/speed-bank.leadMs[id]);
    expected.sort((a,b)=>start(a)-start(b));
    assert.deepEqual(cues.map(c=>[c.id,c.delayMs]),expected.map(([id,ms])=>[id,ms/speed]),code);
    const baseTime=audio.context.currentTime;
    for(const cue of cues){
      assert.equal(audio.cue(cue.id,{...cue,baseTime,owner:code}),true,code);
      audio.context.currentTime+=.00001;
    }
    const active=[...audio.samples.voices];
    assert.equal(active.length,expected.length,code);
    for(const {id,anchor,start,end} of active){
      assert.ok(Math.abs(anchor-baseTime-expected.find(c=>c[0]===id)[1]/speed/1000)<1e-9,id);
      assert.ok(active.filter(v=>v.start<=start&&v.end>start).length<=6,code);
      if(!id.startsWith('deal_'))assert.ok(Math.abs(end-anchor+bank.leadMs[id]/1000-durations[id])<1e-9,id);
    }
    audio.cancelCues(code);
    assert.equal(audio.samples.voices.size,0);
  }
});

test('0913 scheduled samples and synthesised cues share eight slots in both directions',()=>{
  const audio=bus();
  for(let i=0;i<6;i++)assert.equal(audio.cue('pack_fan'),true);
  for(let i=0;i<12;i++)audio.play('card');
  audio.playRune();
  audio.playAttackTones([{frequency:440,duration:.09,gain:.03,delay:0,endRatio:1}]);
  assert.equal(audio.samples.voices.size,6);
  assert.equal(audio.voices.size,2);
  audio.stopAll();
  for(let i=0;i<8;i++)assert.equal(audio.play('operation'),true);
  assert.equal(audio.cue('pack_fan',{baseTime:1,owner:'reward'}),false);
  assert.equal(audio.voices.size,8);
  audio.stopAll();
});

test('0913 reveal fallback belongs to its scope, including scheduled notes and mute',()=>{
  const audio=bus();
  audio.samples.buffers.clear();
  const opts={baseTime:1,owner:'reveal',fallback:'card',delayMs:264};
  assert.equal(audio.cue('face_1',opts),true);
  assert.equal([...audio.voices][0].start,1.264);
  assert.equal(audio.play('operation'),true);
  audio.cancelCues('reveal');
  assert.equal(audio.voices.size,1);
  audio.configure({volume:0});
  assert.equal(audio.voices.size,0);
  assert.equal(audio.cue('face_1',opts),false);
  audio.configure({volume:.45});
  assert.equal(audio.voices.size,0);
});
