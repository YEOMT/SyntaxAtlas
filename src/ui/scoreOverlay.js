import {createScoreHeat,scoreHeatVisual} from '../engine/scoreHeat.js';
import {scoreFeedback} from '../engine/scoreFeedback.js';
import {buildScoreCrescendoPlan} from '../engine/scoreCrescendo.js';
import {runeFxRoom,runeGlyph} from './runeFX.js';
import {runeFxProfile} from './runeFxProfiles.js';
import {monsterViewFor} from './monsterArt.js';

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
/** Read actual visible geometry. Reserves no layout row and never moves game controls. */
function availableBounds(root,launched=false){
 const doc=root.ownerDocument,win=doc.defaultView,v=win.visualViewport,app=doc.querySelector('#app')?.getBoundingClientRect(),board=root.querySelector('.combat-sentence')?.getBoundingClientRect(),legacy=root.querySelector('[data-presentation="score"]')?.getBoundingClientRect();
 const b=board??legacy;if(!b)return null;
 const left=Math.max(v?.offsetLeft??0,app?.left??0)+6,right=Math.min((v?.offsetLeft??0)+(v?.width??win.innerWidth),app?.right??win.innerWidth)-6,top=Math.max(v?.offsetTop??0,app?.top??0)+4;
 const header=root.querySelector('.game-header')?.getBoundingClientRect(),safeTop=Math.max(top,header?.bottom??top)+4;
 const bottom=(v?.offsetTop??0)+(v?.height??win.innerHeight)-4;
 // Keep the attack's single numeric node. Its flight shares the visible
 // monster anchor (including the current golem phase), not the PNG bounds.
 if(launched){
  const enemy=root.querySelector('[data-presentation="enemy"]');
  const stage=root.querySelector('.enemy-area')?.getBoundingClientRect();
  if(stage?.height&&enemy){
   const point=monsterViewFor(enemy)?.impactPoint();
   const middle=point?.x??stage.left+stage.width/2;
   const x=clamp(middle,left+8,right-8);
   const top=Math.max(stage.top,safeTop)+2,edge=Math.min(bottom,stage.bottom)-2;
   let room=Math.min(x-left,right-x);
   for(const hud of root.querySelectorAll('.enemy-info,.enemy-tactics,.mobile-resources,.boss-veil')){
    const r=hud.getBoundingClientRect();
    if(!r.width||!r.height||r.bottom<=top||r.top>=edge)continue;
    if(r.right<x)room=Math.min(room,x-r.right-3);
    if(r.left>x)room=Math.min(room,r.left-x-3);
   }
   if(room>22&&edge-top>24)return {x,rowTop:b.top,top,bottom:edge,maxWidth:room*1.7,
    contactY:point?.y??(top+edge)/2,labelMax:0};
  }
 }
 // Portrait borrows only the bonus half of the combined bonus/rune strip.
 // Actual rune art and the first card row remain unobscured; no row is added.
 const guide=doc.documentElement?.dataset.portrait==='true'&&root.querySelector('.battle-target-guide')?.getBoundingClientRect();
 if(guide?.height){
  const l=Math.max(left,guide.left),r=Math.min(right,guide.right);
  return {x:(l+r)/2,rowTop:b.top,left:l,right:r,top:Math.max(safeTop,guide.top),bottom:Math.min(bottom,guide.bottom)-1,maxWidth:r-l-12,labelMax:r-l-8,portrait:true};
 }
 // On desktop the tray, not the card count or the monster silhouette,
 // anchors the entire sequence. Leave one line over the board for the caption.
 if(doc.documentElement.dataset.handheld!=='true'){
  const x=clamp(b.left+b.width/2,left+10,right-10);
  const maxWidth=Math.min(b.width-12,2*Math.min(x-left,right-x));
  return {x,y:b.top-34,rowTop:b.top,left,right,top:safeTop,bottom:Math.min(bottom,b.top-4),
    maxWidth,labelMax:Math.min(520,maxWidth)};
 }
 // Keep the handheld landscape corridor between the two HUDs.
 const runes=root.querySelector('.enemy-tactics')?.getBoundingClientRect(),hp=root.querySelector('.enemy-info')?.getBoundingClientRect();
 let centerLeft=Math.max(left,runes?.right??left)+4,centerRight=Math.min(right,hp?.left??right)-4;
 // In landscape the board starts directly below the monster. Prefer the
 // wider side of its painted body, keeping the centre of the face unobscured.
 const view=monsterViewFor(root.querySelector('[data-presentation="enemy"]'));
 const body=view?.visibleRect();
 if(body?.width){
  const mid=body.left+body.width/2;
  const half=Math.min(body.width*.5,Math.max(13,Math.max(mid-centerLeft,centerRight-mid)-108));
  if(mid-centerLeft>=centerRight-mid)centerRight=mid-half;
  else centerLeft=mid+half;
 }
 const x=(centerLeft+centerRight)/2,width=centerRight-centerLeft;
 return {x,rowTop:b.top,left:centerLeft,right:centerRight,top:safeTop,bottom:Math.min(bottom,b.top-2),maxWidth:width,labelMax:Math.min(260,width),landscape:true};
}

function reserveLabel(bounds,label){
 if(bounds.contactY!=null)return {...bounds,y:bounds.bottom,maxHeight:(bounds.bottom-bounds.top)*.82};
 const gap=label?parseFloat(label.ownerDocument.defaultView.getComputedStyle(label).top):3;
 const y=Math.min(bounds.y??Infinity,bounds.bottom-(label?.getBoundingClientRect().height??0)-gap);
 return {...bounds,y,maxHeight:Math.min(bounds.landscape?60:Infinity,y-bounds.top)};
}

export function scoreOverlayGeometry(root){
 const bounds=availableBounds(root);
 if(!bounds)return null;
 const geometry=reserveLabel(bounds,root.ownerDocument.querySelector('.score-overlay-label'));
 const delta=root.ownerDocument.querySelector('.score-overlay-delta[data-below]');
 if(delta){geometry.y-=delta.offsetHeight;geometry.maxHeight-=delta.offsetHeight;}
 return geometry;
}

/** Input-transparent overlay above clipping panels, below native dialogs. */
export function createScoreOverlay(root){
 const doc=root.ownerDocument,win=doc.defaultView,heat=createScoreHeat();let host=null,number=null,label=null,settings={},geometry=null,value=0,observer=null;
 const animations=new Set(),particles=new Set();
 let digitAnimation=null,peakLimit=1,confirmed=false,delta=null,counter=null,fromValue=0;
 let bounds=null,base=0,digits=null,lastCountFrame=-1;
 let lastFit;
 const widths=new Map();
 let measureContext;
 let beatFrame=null;
 const setDigits=next=>{const text=String(next);if(digits.data!==text)digits.data=text;};
 const settleCount=()=>{
  if(!counter)return;
  win.cancelAnimationFrame(counter.frame);counter=null;
  setDigits(value);
 };
 function count(from,duration){
  if(staticMode()||Math.abs(from-value)<3||!duration)return;
  const run={start:win.performance.now()};
  // Start moving on the contact frame itself. A stale RAF timestamp must
  // never put the preceding score back after this first visible step.
  counter=run;setDigits(from+Math.sign(value-from));
  const frame=now=>{
   if(counter!==run)return;
   const t=clamp((win.performance.now()-run.start)/duration,0,1);
   if(t>=1){settleCount();lastCountFrame=now;return;}
   const change=Math.max(1,Math.round(Math.abs(value-from)*(1-(1-t)**3)));
   setDigits(from+Math.sign(value-from)*change);
   run.frame=win.requestAnimationFrame(frame);
  };
  run.frame=win.requestAnimationFrame(frame);
 }
 const stale=cue=>cue?.replaySessionId!=null&&cue.replaySessionId!==settings.replaySessionId;
 const staticMode=()=>settings.effectsOff||settings.reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const stopEffects=()=>{settleCount();for(const a of animations)a.cancel();animations.clear();digitAnimation=null;for(const n of particles)n.remove();particles.clear();};
 const animate=(node,frames,duration,remove=false)=>{
  const cleanup=()=>{if(remove){node.remove();particles.delete(node);}};
  if(!node?.animate||staticMode()||!duration){cleanup();return;}
  let a;
  try{a=node.animate(frames,{duration,easing:remove?'ease-out':'linear'});}catch{cleanup();return;}
  animations.add(a);
  a.finished.catch(()=>{}).finally(()=>{animations.delete(a);if(digitAnimation===a)digitAnimation=null;cleanup();});
  return a;
 };
 // One transform anchored at the bottom, even on a rare rune that crosses several tiers.
 function pulse(cue,burst=false,rune=null,complete=false){
  const kind=cue.cueKind;
  if(kind==='NEUTRAL'||staticMode())return;
  const multiply=kind==='MULTIPLY',loss=kind==='LOSS',bonus=multiply||kind==='ADD';
  const emphasis=(burst&&bonus ? .02 : 0)+(bonus&&rune ? (rune.weight-1)*.02 : 0);
  // Give the number the accent formerly carried by a separate +N.
  const accent=complete ? .06 : kind==='CARD' ? .025 : bonus&&rune ? .02 : 0;
  const peak=Math.min(1.18,peakLimit,cue.pulsePeak+emphasis+accent);
  const duration=cue.actualDurationMs??cue.baseDurationMs/(settings.speed??1);
  const glow=complete&&!cue.lowBudget?' drop-shadow(0 0 4px var(--heat-neon))':rune&&!cue.lowBudget?` drop-shadow(0 0 3px ${rune.color})`:'';
  const progress=bonus&&cue.bonusCount?cue.bonusOrdinal/cue.bonusCount:0;
  const rest={transform:'scale(1)',filter:'brightness(1)',easing:'ease-out'};
  const frames=loss?[rest,{transform:host.dataset.feedback==='defense'?'scale(.94)':'scale(.93)',offset:.45},rest]:[
   rest,{transform:`scale(${multiply ? .96 : bonus ? .98 : 1})`,offset:.14,easing:'ease-out'},
   {transform:`scale(${peak})`,filter:`brightness(${burst?1.35:(multiply?1.2:1.12)+.12*progress})${glow}`,
    ...(rune&&{'--rune-ink':rune.color}),offset:.38,easing:'ease-out'},
   {transform:`scale(${1-.035*progress})`,offset:.76},rest
  ];
  digitAnimation?.cancel();
  digitAnimation=animate(number,frames,duration*(loss||kind==='POWER' ? .5 : .6));
 }
 function fit(){
  if(!host||!geometry)return;
  base||=parseFloat(win.getComputedStyle(host).getPropertyValue('--heat-base'))||46;
  const natural=base*scoreHeatVisual(value).scale;
  const count=Math.max(String(fromValue).length,String(value).length);
  // Width is tabular within a heat tier. A wrapped label can still change the
  // available height, and a negative delta has its own independent layout.
  const key=[natural,count,geometry.maxWidth,geometry.maxHeight].join('|');
  if(!delta.textContent&&lastFit===key)return;
  lastFit=delta.textContent?null:key;
  // Layout dimensions exclude transient WAAPI transforms. Allow for stroke and
  // integer offset rounding. Only shrink the type if the resting text won't fit.
  const room=()=>Math.min((geometry.maxWidth-5)/(number.offsetWidth+.5),(geometry.maxHeight-2)/(number.offsetHeight+.5));
  // Measure the longest integer before starting a count, including the source
  // of a defense reduction. Cinzel can have proportional digits on fallback.
  // Retain a single text node through the whole count. Cache the widest
  // digit at each heat size, also for fallback fonts without tabular figures.
  if(!widths.has(natural)){
   const style=win.getComputedStyle(number);
   const ctx=measureContext??=doc.createElement('canvas').getContext('2d');
   ctx.font=style.fontWeight+' '+natural+'px '+style.fontFamily;
   const tracking=parseFloat(style.letterSpacing)||0;
   widths.set(natural,Math.max(...Array.from('0123456789',n=>ctx.measureText(n).width))+tracking);
  }
  number.style.width=(count*widths.get(natural)/natural+.05)+'em';
  number.style.fontSize=natural+'px';
  const ratio=room();
  if(ratio<1)number.style.fontSize=Math.max(1,natural*ratio*.96)+'px';
  const limit=Math.max(1,Math.min(1.18,room()));
  if(limit<peakLimit)digitAnimation?.cancel();
  peakLimit=limit;
  const halfWidth=number.offsetWidth*limit/2;
  const numberHeight=number.offsetHeight;
  delete delta.dataset.below;
  if(delta.textContent){
   const right=halfWidth+8;
   const beside=right+delta.offsetWidth<=geometry.maxWidth/2;
   if(beside){
    Object.assign(delta.style,{left:right+'px',top:-(numberHeight+delta.offsetHeight)/2+'px',translate:'none'});
   }else{
    delta.dataset.below='true';
    const height=delta.offsetHeight;
    const top=parseFloat(win.getComputedStyle(label).top)+label.offsetHeight;
    Object.assign(delta.style,{left:'0',top:top+'px',translate:'-50% 0'});
    geometry.y-=height;geometry.maxHeight-=height;host.style.top=geometry.y+'px';
    if(room()<1){
     number.style.fontSize=Math.max(1,parseFloat(number.style.fontSize)*room()*.96)+'px';
     peakLimit=1;
    }
   }
  }
  host.style.setProperty('--heat-number-height',number.offsetHeight+'px');host.style.setProperty('--heat-number-width',number.offsetWidth+'px');
 }
 function position(){if(!host)return;if(!root.isConnected){clear();return;}
  const parent=doc.fullscreenElement??doc.body;if(host.parentNode!==parent)parent.append(host);
  bounds??=availableBounds(root,host.dataset.launched==='true');if(!bounds)return;
  label.style.maxWidth=Math.max(1,bounds.labelMax)+'px';
  label.style.removeProperty('font-size');
  delta.style.fontSize='';
  const deltaWidth=delta.textContent?delta.offsetWidth:0;
  if(deltaWidth>bounds.maxWidth)delta.style.fontSize=Math.max(8,parseFloat(win.getComputedStyle(delta).fontSize)*bounds.maxWidth/deltaWidth*.95)+'px';
  geometry=reserveLabel(bounds,label);
  // Keep a wrapped boss explanation from squeezing out the power figure.
  if(bounds.portrait&&geometry.maxHeight<26&&label.offsetHeight>25){
   label.style.fontSize='10px';
   geometry=reserveLabel(bounds,label);
  }
  // Exceptionally long explanations may need an extra line in the portrait strip.
  for(let i=0;i<3&&geometry.maxHeight<16&&label.offsetHeight;i++){
   const size=parseFloat(win.getComputedStyle(label).fontSize);
   label.style.fontSize=(size*.95*Math.sqrt(Math.max(.25,1-(16-geometry.maxHeight)/label.offsetHeight)))+'px';
   geometry=reserveLabel(bounds,label);
  }
  fit();
  const contact=geometry.contactY!=null;
  const y=contact?clamp(geometry.contactY+number.offsetHeight/2,geometry.top+number.offsetHeight*peakLimit,geometry.bottom):geometry.y;
  Object.assign(host.style,{left:geometry.x+'px',top:y+'px'});
  host.dataset.anchor=contact?'contact':geometry.portrait?'portrait-guide':'row-top';
 }
 function invalidate(){lastFit=null;bounds=null;base=0;widths.clear();position();}
 function viewport(){stopEffects();invalidate();}
 function listen(enabled){
  const method=enabled?'addEventListener':'removeEventListener';
  doc[method]('fullscreenchange',viewport);
  doc[method]('atlas:viewport',viewport);
  doc[method]('visibilitychange',hide);
  doc[method]('scroll',invalidate,true);
  win[method]('resize',viewport);
  win.visualViewport?.[method]('resize',viewport);
  win.visualViewport?.[method]('scroll',invalidate);
  doc.fonts?.[method]('loadingdone',invalidate);
 }
 function hide(){if(doc.hidden)stopEffects();}
 function tier(next,from=next){
  settleCount();fromValue=from;value=next;
  const p=scoreHeatVisual(value);
  Object.assign(host.dataset,{value,heat:p.heat,tier:p.tier,flame:p.flame,whiteHot:p.whiteHot});
  host.style.setProperty('--heat-scale',p.scale);host.style.setProperty('--heat-glow',`${4+p.tier}px`);host.style.setProperty('--heat-color',p.color);host.style.setProperty('--heat-neon',p.glow);
  setDigits(value);
 }
 function embers(state){
  if(staticMode()||state.delta<=0||(!state.burst&&state.value<1000))return;
  const room=runeFxRoom(doc),count=Math.min(room,doc.documentElement.dataset.portable==='true'?2:state.tier>=8?5:3),r=number.getBoundingClientRect();
  for(let i=0;i<count;i++){const n=doc.createElement('i');n.className='combo-particle score-heat-ember';n.setAttribute('aria-hidden','true');n.style.pointerEvents='none';n.style.background=scoreHeatVisual(state.value).glow;n.style.left=(r.left+r.width*(i+1)/(count+1))+'px';n.style.top=(r.bottom-4)+'px';(doc.fullscreenElement??doc.body).append(n);particles.add(n);animate(n,[{opacity:.9,transform:'translateY(0) scale(1)'},{opacity:0,transform:`translate(${i%2?6:-6}px,-${12+state.tier*2}px) scale(.2)`}],380/(settings.speed??1),true);}
 }
 function clear(){
  if(beatFrame!=null)win.cancelAnimationFrame(beatFrame);
  lastFit=null;beatFrame=null;lastCountFrame=-1;heat.reset();stopEffects();observer?.disconnect();observer=null;host?.remove();host=number=label=delta=digits=null;geometry=bounds=null;base=0;widths.clear();root.classList.remove('has-score-overlay');listen(false);}
 return {
  get number(){return number;},get label(){return label;},
  pending(time){return beatFrame!==null||counter!==null||time<=lastCountFrame;},
  begin(id,options={}){
   if(host&&host.dataset.attackId===String(id)&&settings.replaySessionId===options.replaySessionId)return;
   clear();heat.begin(options.replaySessionId??id);settings=options;confirmed=false;
   host=doc.createElement('div');host.className='score-overlay';host.setAttribute('aria-hidden','true');host.inert=true;host.dataset.attackId=id;host.dataset.static=String(!!staticMode());host.dataset.bursts='0';host.style.setProperty('--heat-duration',(800/(options.speed??1))+'ms');
   number=doc.createElement('strong');number.className='score-overlay-number';label=doc.createElement('span');label.className='score-overlay-label';host.append(number,label);(doc.fullscreenElement??doc.body).append(host);root.classList.add('has-score-overlay');
   delta=doc.createElement('span');delta.className='score-overlay-delta';host.append(delta);
   digits=doc.createTextNode('0');number.append(digits);
   listen(true);tier(0);position();
   if(win.ResizeObserver){observer=new win.ResizeObserver(invalidate);for(const n of [root,root.querySelector('.combat-sentence'),root.querySelector('.enemy-area'),root.querySelector('.combat-sentence .word-card')])if(n)observer.observe(n);}
  },
  text(name,next){
   if(!host)return;
   if(name==='score'&&Number(next)!==value){tier(Number(next));fit();}
   if(name==='label'&&!confirmed){label.textContent=String(next);label.toggleAttribute('data-hit',/피해|격파/.test(next)&&label.textContent.length<=16);position();}
  },
  score(event,cue=buildScoreCrescendoPlan({scoreTimeline:[event]})[0],detail,onPulse){
   if(!host||confirmed||stale(cue))return;
   const state=heat.apply({eventId:cue.displayEventKey,before:event.before,after:event.after});
   if(state.duplicate)return;
   digitAnimation?.cancel();
   const feedback=scoreFeedback(event);
   host.dataset.feedback=number.dataset.feedback=feedback.kind;
   const resonance=feedback.kind==='rune'?runeFxProfile(event.sourceId,event):null;
   tier(state.value,event.before);
   // Keep real reductions visible, including shield losses. The receipt
   // retains every addition, even when it was folded into a multiplier.
   delta.textContent=state.delta<0&&detail!=null&&!detail.includes(feedback.amount)?feedback.amount:'';
   delta.style.setProperty('--delta-color',resonance?.color??feedback.color);
   if(detail!=null){
    const amount=event.operation==='MULTIPLY'?feedback.amount:'';
    const index=state.delta>0&&event.operation==='MULTIPLY'&&amount?detail.lastIndexOf(amount):-1;
    if(resonance&&amount&&!cue.repeatTotal&&detail.includes(resonance.name)){
     label.replaceChildren(runeGlyph(doc,resonance),resonance.name+' ');
     const factor=doc.createElement('b');factor.textContent=amount;label.append(factor);
    }else if(index<0)label.textContent=detail;
    else{
     const factor=doc.createElement('b');factor.textContent=amount;
     label.replaceChildren(detail.slice(0,index),factor,detail.slice(index+amount.length));
    }
    if(resonance&&!label.querySelector('.rune-glyph'))label.prepend(runeGlyph(doc,resonance));
   }
   position();
   if(!host||cue.cueKind==='NEUTRAL')return;
   // Keep the final integer visible even when a slow paint has consumed
   // the period normally available for the intermediate count.
   const remaining=cue.deadline==null?Infinity:cue.deadline-win.performance.now();
   if(cue.actualDurationMs&&!cue.lowBudget&&remaining>50)count(event.before,Math.min(remaining-34,cue.actualDurationMs*.46,(resonance?130:102)/(settings.speed??1)));
   if(state.burst&&!staticMode())host.dataset.bursts=String(Number(host.dataset.bursts)+1);
   // A busy layout can outlive an entire scheduled flight. Pair the real
   // accent with the counter's first animation frame, never a wall-clock delay.
   // A late card beat with no interpolated count already runs inside the
   // timeline's paint callback. Start its pulse and tone together right here
   // and fence this frame against replacement. Keep the separate lock and
   // rune arrivals on their own animation clock.
   if(onPulse&&cue.lowBudget&&!counter&&event.phase==='CARD_BASE'&&doc.timeline?.currentTime!=null){
    lastCountFrame=doc.timeline.currentTime;
    onPulse();
    pulse(cue,state.burst,resonance);
   }else if(onPulse)beatFrame=win.requestAnimationFrame(time=>{
    beatFrame=null;
    if(!host||confirmed||stale(cue)||doc.hidden)return;
    // On a missed deadline, paint this increment before the next one.
    if(!counter)lastCountFrame=time;
    onPulse();
    pulse(cue,state.burst,resonance,event.sourceId==='COMPLETE_SENTENCE');
   });
   else pulse(cue,state.burst,resonance,event.sourceId==='COMPLETE_SENTENCE');
   if(!cue.lowBudget&&!resonance)embers(state);
  },
  confirm(power){
   if(!host||confirmed)return false;
   confirmed=true;
   if(beatFrame!=null){win.cancelAnimationFrame(beatFrame);beatFrame=null;}
   stopEffects();tier(power);
   label.replaceChildren();delta.replaceChildren();
   host.dataset.confirmed='true';
   position();return true;
  },
  launched(duration){
   if(!host||staticMode()||!value)return;
   const start=number.getBoundingClientRect();
   host.dataset.launched='true';invalidate();
   const end=number.getBoundingClientRect();
   const dx=start.left+start.width/2-end.left-end.width/2;
   const dy=start.top+start.height/2-end.top-end.height/2;
   animate(host,[{transform:'translate('+dx+'px,'+dy+'px)',easing:'cubic-bezier(.28,.04,.52,.96)'},{transform:'none'}],duration);
   digitAnimation?.cancel();
   digitAnimation=animate(number,[{transform:'scale(1)'},{offset:.59,transform:'scale(1)'},{transform:'scale(.95)'}],duration);
  },
  power(cue){
   if(!host||stale(cue)||value<=0)return;
   pulse(cue);
  },
  charge(duration){
   if(!host||staticMode()||!value)return;
   host.dataset.charging='true';
   digitAnimation?.cancel();
   digitAnimation=animate(number,[{transform:'scale(1)'},{transform:'scale(.95)',offset:.68},{transform:'scale(1)'}],duration);
   const n=Math.min(settings.lowBudget?4:12,runeFxRoom(doc)),r=number.getBoundingClientRect();
   for(let i=0;i<n;i++){
    const spark=doc.createElement('i');spark.className='combo-particle score-heat-ember';
    spark.style.left=r.left+r.width/2+'px';spark.style.top=r.top+r.height/2+'px';
    spark.style.background=scoreHeatVisual(value).color;
    const a=i*Math.PI*2/n;
    (doc.fullscreenElement??doc.body).append(spark);particles.add(spark);
    animate(spark,[{opacity:0,transform:`translate(${Math.cos(a)*(r.width*.6+12)}px,${Math.sin(a)*r.height*.5}px)`},{opacity:1,offset:.25},{opacity:0,transform:'translate(0,0)'}],duration,true);
   }
  },
  damage(loss){
   if(!host)return;
   // The number never switches to HP applied. Keep that fact in the
   // receipt and HUD, and retain one static number for protected hits.
   host.dataset.damage=String(loss);delete host.dataset.charging;
   for(const a of animations)if(a.effect?.target===host)a.finish();
   if(loss>0&&!staticMode()){
    digitAnimation?.cancel();
    digitAnimation=animate(number,[{transform:'scale(.95)',easing:'ease-out'},
     {offset:.13,transform:'scale('+Math.min(1.16,peakLimit)+')',filter:'brightness(1.33)'},
     {offset:.42,transform:'scale(1.03)'},{transform:'scale(1)'}],340/(settings.speed??1));
   }
  },
  restoreHeat(){
   if(!host)return;
   settleCount();delta.textContent='';
   delete host.dataset.feedback;delete number.dataset.feedback;delete label.dataset.feedback;
   label.style.removeProperty('color');label.style.removeProperty('text-shadow');
  },
  pause(paused){
   if(paused)settleCount();
   if(host)host.dataset.paused=String(paused);
   for(const a of animations)if(paused&&a.playState==='running')a.pause();else if(!paused&&a.playState==='paused')a.play();
  },
  position,clear,
 };
}
