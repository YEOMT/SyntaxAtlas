import {assetUrl} from './assets.js';

// Signed onset offsets in milliseconds from the supplied stereo masters.
export const leadMs=Object.freeze({
  pack_fan:0, deal_1:75, face_1:75, deal_2:75, face_2:75,
  deal_3:75, face_3:75, rare_glint:0, inspect:40, take_card:75,
  deck_land:0, word_1:75, word_2:75, word_3:75, word_4:75.021,
  word_5:75, full_lock:90, frame_land:80, topaz:160.021, diamond:160,
  target:160, veil_crack:20, compress:160, strike:0, overkill:-2.625,
  dissolve:0, rune_offer_1:90, rune_offer_2:90, rune_offer_3:90, rune_shimmer:-0.792,
  rune_focus:75, upgrade_draw:80, upgrade_lock:0, uncommon:0, gold:0,
  shop_buy:0, partial:0, shield:0, light:0, heavy:0,
  crystal:0, core_remain:0, grant:0, equip:0, max_wave:0,
  wind:0, petals:0, crescent:0, prism:0, split:0,
});
const files=Object.fromEntries(Object.keys(leadMs).map(id=>[id,'assets/sfx/beta0912/'+id+'.wav']));
const cacheLimit=36;

// Use the same slots for the canvas and the sound. Sort by buffer start,
// not the audible beat: several samples include 75–90ms of pre-roll.
export function rewardPlan(choices,speed=1){
  const runes=choices.every(c=>c.kind==='RUNE'),gap=runes?93:78;
  const last=grade=>choices.findLastIndex(c=>c.kind==='CARD'&&c.rarity===grade);
  const rare=last('RARE'),accent=rare>=0?rare:last('UNCOMMON');
  const cues=[];
  const add=(id,ms,fallback)=>{
    const delayMs=ms/speed;
    const lengthMs=id.startsWith('deal_')?Math.min(delayMs,leadMs[id])+70:undefined;
    cues.push({id,delayMs,lengthMs,fallback});
  };
  if(!runes)add('pack_fan',0,'card');
  for(const [i,choice] of choices.entries()){
    if(choice.kind==='RUNE')add('rune_offer_'+(i+1),i*gap,'rune');
    else{
      add('deal_'+(i+1),i*gap);
      add('face_'+(i+1),i*gap+264,'card');
      if(i===accent)add(rare>=0?'rare_glint':'uncommon',i*gap+315);
    }
  }
  if(runes)add('rune_shimmer',(choices.length-1)*gap+245);
  const start=c=>Math.max(0,c.delayMs-leadMs[c.id]);
  cues.sort((a,b)=>start(a)-start(b));
  return {runes,gap,cues,finishAt:(choices.length-1)*gap+(runes?292:325)};
}

const rank=id=>/^(full_lock|upgrade_lock|strike|heavy|light|shield)$/.test(id)?5:
 /^(topaz|diamond|crystal|veil_crack|core_remain|equip|take_card|shop_buy|target)$/.test(id)?4:
 /^(word_|face_|deal_|rune_offer_|compress|frame_land|partial|grant|gold|deck_land)/.test(id)?3:1;

// A scene can warm samples, never queue user actions while loading. All voices
// share the game's existing SFX bus. A miss is reported synchronously.
export class CueBank {
  buffers=new Map();
  pending=new Map();
  voices=new Set();
  constructor(manager){this.manager=manager;}

  prepare(ids){
    const {context,volume,muted}=this.manager;
    if(!context?.decodeAudioData||!volume||muted||typeof window==='undefined')return;
    return Promise.all([...new Set(ids)].map(id=>{
      if(!Object.hasOwn(files,id))return;
      const cached=this.buffers.get(id);
      if(cached){this.buffers.delete(id);this.buffers.set(id,cached);return;}
      if(this.pending.has(id))return this.pending.get(id);
      const task=Promise.resolve().then(async()=>{
        const response=await this.manager.fetchAudio(assetUrl(id,files));
        if(!response.ok)return;
        const buffer=await context.decodeAudioData(await response.arrayBuffer());
        if(context!==this.manager.context||context.state==='closed')return;
        this.buffers.set(id,buffer);
        if(this.buffers.size>cacheLimit)this.buffers.delete(this.buffers.keys().next().value);
      }).catch(()=>{}).finally(()=>{if(this.pending.get(id)===task)this.pending.delete(id);});
      this.pending.set(id,task);
      return task;
    }));
  }

  cancel(owner){
    for(const v of this.voices)if(owner===undefined||v.owner===owner)v.stop();
  }

  // A long tone can cross several non-overlapping reservations.
  peakDuring(start,end){
    let peak=0;
    for(const v of this.voices){
      if(v.end<=start||v.start>=end)continue;
      const at=Math.max(start,v.start);
      let count=0;
      for(const w of this.voices)if(w.start<=at&&w.end>at)count++;
      peak=Math.max(peak,count);
    }
    return peak;
  }

  play(id,{owner,key,priority=rank(id),gain=.44,rate=1,delayMs=0,lengthMs,baseTime}={}){
    const {context:ctx,sfx,volume,muted,voices,maxVoices}=this.manager;
    if(!ctx||ctx.state!=='running'||!sfx||muted||!volume||globalThis.document?.hidden)return false;
    const buffer=this.buffers.get(id);
    if(!buffer)return false;
    const now=ctx.currentTime;
    const anchor=(baseTime??now)+Math.max(0,delayMs)/1000;
    const onset=anchor-leadMs[id]/1000/rate;
    const start=Math.max(now,onset),offset=(start-onset)*rate;
    const duration=Math.min((buffer.duration-offset)/rate,(lengthMs??Infinity)/1000);
    if(!(duration>.003))return false;
    const peak=this.peakDuring(start,start+duration);
    if(peak>=6||peak+voices.size>=maxVoices){
      // A reveal is one batch. It must never evict an existing sound.
      if(baseTime!=null)return false;
      const active=[...this.voices].filter(v=>v.end>start&&v.start<start+duration);
      const victim=active.sort((a,b)=>a.priority-b.priority||a.anchor-b.anchor)[0];
      if(victim&&victim.priority<=priority)victim.stop();
      else if(peak<6&&voices.size&&priority>=3)this.manager.stopVoice(voices.values().next().value);
      else return false;
      if(this.peakDuring(start,start+duration)>=Math.min(6,maxVoices-voices.size))return false;
    }
    let node,amp;
    const end=start+duration;
    const voice={owner,key,id,anchor,start,end,priority,stop:()=>{
      this.voices.delete(voice);
      if(node)node.onended=null;
      try{node.stop();}catch{}
      node?.disconnect();amp?.disconnect();
    }};
    try{
      node=ctx.createBufferSource();amp=ctx.createGain();
      node.buffer=buffer;node.playbackRate.value=rate;
      amp.gain.setValueAtTime(0,start);
      amp.gain.linearRampToValueAtTime(gain,start+.0015);
      amp.gain.setValueAtTime(gain,Math.max(start+.0015,end-.036));
      amp.gain.linearRampToValueAtTime(0,end);
      node.connect(amp);amp.connect(sfx);
      node.onended=voice.stop;
      this.voices.add(voice);
      node.start(start,offset);node.stop(end);
      return true;
    }catch{voice.stop();return false;}
  }
}

export const runeSound=id=>({'rune.svoo':'topaz','rune.longSentence':'diamond'})[id];
export const runeTexture=id=>({'rune.adverbs':'wind','rune.roseQuartz':'petals','rune.moonstone':'crescent','rune.pinkDiamond':'prism'})[id];
export function battleSounds(state){
  const sounds=['word_1','word_2','word_3','word_4','word_5','full_lock','frame_land','partial','target','compress','light','heavy','strike','overkill','dissolve','deal_1','deal_2','shield'];
  if(state.combat?.enemyState?.bossMechanic)sounds.push('veil_crack');
  if(state.combat?.enemyState?.bossMechanic?.id==='FROST_CRYSTAL_LOCK')sounds.push('crystal','core_remain');
  for(const {runeId} of Object.values(state.runes?.instances??{})){
    const sound=runeSound(runeId)??runeTexture(runeId);
    if(sound)sounds.push(sound);
  }
  return sounds;
}
