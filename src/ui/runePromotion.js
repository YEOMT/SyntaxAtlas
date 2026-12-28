import {el} from './dom.js';
import {blockedRects,feedbackArea,freeCenterY} from './feedbackSpace.js';
import {runeArt} from './runeArt.js';
import {createAtlasFx} from './atlasFx.js';
import {runeFxProfile,RUNE_MOTIFS} from './runeFxProfiles.js';

export const prepareShopFeedback=audio=>audio?.prepareCues?.(['shop_buy','equip','upgrade_draw','upgrade_lock','max_wave','split','wind','petals','crescent','prism','diamond']);

const accents={fork:'split',wind:'wind',petals:'petals',crescent:'crescent',prism:'prism',crystal:'diamond'};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const unit=n=>clamp(n,0,1);
const ease=n=>1-(1-unit(n))**3;
const random=i=>(Math.sin(i*78.513+2.34)*45134.23%1+1)%1;
const center=r=>({x:r.left+r.width/2,y:r.top+r.height/2});

// Follow the supplied study's polar arcs, converging sparks, secondary
// wave and motif. All scene coordinates are captured before the first frame.
function animatePromotion(canvas,profile,level,compact,origin,radius,ms,lock){
 const c=canvas.getContext('2d');
 if(!c)return ()=>{};
 const {tr,ring,glow,glyph,line,burst,star}=createAtlasFx(c);
 const {color,core,motif}=profile;
 const mark=typeof Path2D==='function'&&RUNE_MOTIFS[motif]?new Path2D(RUNE_MOTIFS[motif]):null;
 const dpr=Math.min(devicePixelRatio||1,compact?1:1.5);
 const width=Math.min(920,canvas.parentElement.clientWidth),height=Math.min(600,canvas.parentElement.clientHeight);
 canvas.width=Math.round(dpr*width);
 canvas.height=Math.round(dpr*height);
 canvas.style.cssText='width:'+width+'px;height:'+height+'px;left:'+origin.x+'px;top:'+origin.y+'px';
 const start=performance.now(),tau=2*Math.PI,n=compact?9:28;
 let frame;
 const tick=()=>{
  const t=(performance.now()-start)/ms;
  if(t>=1){canvas.remove();return;}
  const z=t*1.20,boom=z-.61;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,width,height);
  c.translate(width/2,height/2);
  c.scale(radius/90,radius/90);
  tr(0,0,()=>{
   glow(0,0,355,color,.34);
   for(let i=0;i<3;i++){
    ring(0,0,150+i*21,core+'80',1.45,z*1.5+i*2,4.86);
    ring(0,0,150+i*21,color,2,z*1.5+i*2,.38);
   }
   if(!compact)glyph(0,0,152,z*.26,core+'79');
  },ease(z/.41)*unit((1.2-z)/.35));
  for(let i=0;i<n;i++){
   const f=unit((z-random(i)*.22)/.39);
   if(!f||f===1)continue;
   const a=random(i*2)*tau+f*2;
   star(Math.cos(a)*(1-f)*315,Math.sin(a)*(1-f)*245,4*Math.sin(Math.PI*f),core);
  }
  if(boom>=0){
   lock();
   burst(0,0,boom,390,compact?12:38,color,.5,.7);
   tr(0,0,()=>{
    ring(0,0,103+ease(boom/.58)*324,core,6*(1-ease(boom/.63)));
    glow(0,0,460,core,.8,.036);
   },1-boom/.5);
   if(level===3&&boom>.12)tr(0,0,()=>ring(0,0,106+ease((boom-.12)/.44)*204,color,3),1-(boom-.12)/.41);
   if(motif==='fork')for(const s of [-1,1])tr(0,0,()=>line(0,0,336*ease(boom/.28),s*145*ease(boom/.32),core,3),1-boom/.28);
   if(motif==='wind')for(const j of [0,1])tr(0,0,()=>ring(0,0,135+40*j,core,4,z*6+Math.PI*j,2.4),1-boom/.55,1,0,.55);
   if(mark){
    const p=ease(boom/.44);
    for(const side of [-1,1])tr(side*(104+90*p),-75*p,()=>{
     c.translate(-16,-16);
     c.strokeStyle=core;
     c.lineWidth=1.6;
     c.lineJoin='round';
     c.lineCap='round';
     c.stroke(mark);
    },1-boom/.59,1.5+p);
   }
  }
  frame=requestAnimationFrame(tick);
 };
 tick();
 return ()=>cancelAnimationFrame(frame);
}

export function cueOnce(audio,id,owner,opts={},fallback='operation'){
 if(!audio)return;
 if((!audio.cue||audio.cue(id,{owner,...opts})===false)&&fallback)audio.play?.(fallback);
}

export function presentRune(root,receipt,cmd,{audio,sourceRect,quiet,speed,owner,flash,onDone}){
 const {level,definition:def,runeId,instanceId,from,to,condition,source,spent}=receipt;
 const profile=runeFxProfile(runeId,{runeLevel:level,runeRarity:def.rarity});
 const doc=root.ownerDocument,win=doc.defaultView;
 const area=feedbackArea(root),{top,left:x0,width,height}=area;
 const bottom=top+height+6;
 const slot=Array.from(root.querySelectorAll('[data-rune-instance-id]')).find(e=>e.dataset.runeInstanceId===instanceId);
 const item=Array.from(root.querySelectorAll('[data-item-id]')).find(e=>e.dataset.itemId===cmd.itemId);
 const dest=slot?.getClientRects().length?slot:item??root.querySelector('[data-service-kind=RUNE_UPGRADE]');
 const anchor=dest?.getBoundingClientRect(),position=anchor&&anchor.height&&anchor.bottom>top&&anchor.top<bottom?center(anchor):null;
 const shop=root.querySelector('.shop-page');
 let big=source==='reward'&&level>1&&!quiet&&height>=360&&width>=350;
 const host=el('div',{class:'rune-promotion-area',style:`left:${x0}px;top:${top}px;width:${width}px;height:${height}px`});
 const hue=profile?.color??def.color,core=profile?.core??'#fff';
 const icon=runeArt(def,{size:'offer'});
 const rank=el('span',{class:'promotion-rank',text:'Lv.'+(level===1?1:level-1)});
 const diamonds=Array.from({length:3},(_,i)=>el('i',{class:i<level-1?'lit':''}));
 const success=def.nameKo+(level===1?' 장착':' Lv.'+(level-1)+' → Lv.'+level)+(spent?' · −'+spent+'골드':'');
 const label=el('strong',{text:success});
 const values=el('div',{class:'promotion-values'},from&&el('span',{text:from+' → '}),el('b',{text:to}));
 const panel=el('div',{class:'promotion-panel'+(big?' promotion-hero':'')+(level>1?' rune-shop-success':''),
  dataset:{feedback:level>1?'rune-upgrade':'rune-equip',level,motif:profile?.motif},
  style:`--promotion-color:${hue};--promotion-core:${core};`,'aria-hidden':'true'},
  el('div',{class:'promotion-gem'},icon,rank),
  el('div',{class:'promotion-copy'},label,el('span',{class:'promotion-diamonds'},diamonds),el('small',{text:condition}),values));
 const status=el('span',{role:'status',class:'promotion-status'});
 host.append(panel,status);
 if(shop)panel.classList.add('in-shop');
 (doc.fullscreenElement??doc.body).append(host);
 status.textContent=[success,condition,values.textContent].join(' · ');
 // A boss reward may already have opened a shop. Fit the receipt between
 // actions on that actual screen instead of floating over a purchase button.
 const xFor=w=>clamp(position&&!big?position.x-x0-width*.03:width/2,w/2+4,width-w/2-4);
 const blocks=blockedRects(shop,'button,summary,.shop-heading,.shop-price,.service-cost,.shop-advice');
 let x;
 const freeCenter=()=>{
  const w=panel.offsetWidth,h=panel.offsetHeight;
  const target=big?top+height/2:position?.y??top+height*.37;
  for(const at of [xFor(w),width/2,w/2+4,width-w/2-4]){
   const y=freeCenterY(area,blocks,x0+at,target,w,h,3);
   if(y!==undefined){x=at;return y-top;}
  }
 };
 let y=freeCenter();
 if(shop&&big&&y===undefined){
  panel.classList.add('promotion-snug');
  y=freeCenter();
 }
 if(big&&(y===undefined||panel.offsetWidth>width-8)){
  panel.classList.remove('promotion-hero','promotion-snug');
  big=false;
  y=freeCenter();
 }
 x??=xFor(panel.offsetWidth);
 y??=height/2;
 panel.style.left=x+'px';
 panel.style.top=y+'px';
 const rect=icon.getBoundingClientRect(),origin=center(rect);
 const animations=[];
 const animate=(node,frames,duration)=>{
  if(!quiet&&node.animate)animations.push(node.animate(frames,{duration:duration/speed,easing:'linear'}));
 };
 // Let the locked rank reach the screen before starting its reading clock.
 // The transaction may be superseded or dismissed at any time.
 const opened=win.performance.now();
 let fade,remove,frame;
 const fadeOut=()=>{
  animate(panel,[{opacity:1},{opacity:0}],170);
  remove=win.setTimeout(()=>{host.remove();onDone?.();},quiet?110:210);
 };
 const pulse=()=>{
  if(panel.dataset.locked)return;
  panel.dataset.locked='true';
  diamonds[level-1].classList.add('lit');
  rank.textContent='Lv.'+level;
  for(const node of [rank,diamonds[level-1],values.lastElementChild]){
   animate(node,[{transform:'scale(.87)'},{transform:'scale(1.2)',filter:'brightness(1.4)',offset:.32},{transform:'none'}],big?320:200);
  }
  if(slot)flash(slot);
  frame=win.requestAnimationFrame(()=>{
   const remaining=Math.max(720,1800-(win.performance.now()-opened));
   fade=win.setTimeout(()=>{frame=win.requestAnimationFrame(fadeOut);},remaining);
  });
 };
 let stop;
 if(level===1){
  cueOnce(audio,'equip',owner,{},'rune');
  pulse();
  animate(icon,[{transform:'scale(.76)'},{transform:'scale(1.08)',offset:.63},{transform:'none'}],320);
 }else{
  const duration=source==='reward'?1200:672,at=duration*.61/1.2;
  if(quiet)pulse();
  else{
   const src=big&&sourceRect?center(sourceRect):origin;
   const dx=src.x-origin.x,dy=src.y-origin.y;
   animate(icon,[{transform:`translate(${dx}px,${dy}px) scale(.78)`},
    {transform:`translate(${dx*.35}px,${dy*.35-(big?52:0)}px)`,offset:.17},
    {transform:'none',offset:.33},{transform:'scale(.84)',offset:.49},
    {transform:'scale(1.1)',filter:'brightness(1.65)',offset:.53},{transform:'none',offset:.73}],duration);
   if(profile){
    const canvas=el('canvas',{'aria-hidden':'true'});
    host.append(canvas);
    stop=animatePromotion(canvas,profile,level,!big,{x:origin.x-x0,y:origin.y-top},rect.width/2,duration/speed,pulse);
   }
   // A restored reward can be claimed before either sample is decoded.
   // Use the same owner and bus for the fallback. Do not replay on decode.
   if(audio?.cue)audio.cue('upgrade_draw',{owner,priority:2,fallback:'charge'});
   else audio?.play?.('charge',{owner});
  }
  const delayMs=quiet?0:at/speed;
  audio?.cue?.('upgrade_lock',{delayMs,priority:5,owner,fallback:'rune'});
  if(level===3)audio?.cue?.('max_wave',{delayMs:delayMs+(source==='reward'?120:70)/speed,priority:1,owner,gain:.25});
  const accent=accents[profile?.motif];
  if(accent)audio?.cue?.(accent,{delayMs,priority:1,owner,gain:.14});
  const timer=win.setTimeout(()=>{
   pulse();
   if(!audio?.cue)audio?.play?.('rune',{step:level,owner});
  },delayMs);
  const cancel=stop;
  stop=()=>{win.clearTimeout(timer);cancel?.();};
 }
 return ()=>{
  win.cancelAnimationFrame(frame);
  stop?.();
  win.clearTimeout(fade);
  win.clearTimeout(remove);
  animations.forEach(a=>a.cancel());
  host.remove();
 };
}
