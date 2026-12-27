// Use visual viewport coordinates for both the transaction and its controls.
// Do not let a fixed header or a partially visible footer become a target.
export function feedbackArea(root){
 const win=root.ownerDocument.defaultView,v=win.visualViewport;
 const left=v?.offsetLeft??0,width=v?.width??win.innerWidth;
 const top=Math.max(v?.offsetTop??0,root.querySelector('.topbar')?.getBoundingClientRect().bottom??0);
 const bottom=Math.min((v?.offsetTop??0)+(v?.height??win.innerHeight),
  root.querySelector('.shop-footer,.flow-actions')?.getBoundingClientRect().top??Infinity);
 return {left,width,top,height:Math.max(0,bottom-top-6)};
}

// Sweep the vertical gaps at the proposed horizontal position. All inputs and
// the resulting centre use the same viewport, even when browser chrome moves.
export function freeCenterY(area,blocks,x,target,w,h,gap=4){
 let start=area.top,best;
 const space=end=>{
  if(end-start<h+2*gap)return;
  const y=Math.max(start+h/2+gap,Math.min(target,end-h/2-gap));
  if(best===undefined||Math.abs(y-target)<Math.abs(best-target))best=y;
 };
 for(const r of blocks){
  if(!r.height||r.bottom<=area.top||r.top>=area.top+area.height||r.right+gap<=x-w/2||r.left-gap>=x+w/2)continue;
  space(r.top);
  start=Math.max(start,r.bottom);
 }
 space(area.top+area.height);
 return best;
}

export function blockedRects(root,selector){
 return [...root?.querySelectorAll(selector)??[]].map(el=>el.getBoundingClientRect())
   .filter(r=>r.width&&r.height).sort((a,b)=>a.top-b.top);
}
