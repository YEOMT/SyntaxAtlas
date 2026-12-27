// Original canvas study. Local coordinates in CSS px, dt in seconds. No timers, checkout state, or gameplay RNG.
const pi=Math.PI,T=2*pi,gold='#ffd589',white='#f8fcff';
export function createAtlasFx(c){
const sat=x=>Math.max(0,Math.min(1,x)),E=x=>1-(1-sat(x))**3;
const r=i=>(Math.sin(i*78.513+2.34)*45134.23%1+1)%1;
const tr=(x,y,f,opacity=1,scale=1,angle=0,sy=scale)=>{if(opacity<=0)return;c.save();c.globalAlpha*=sat(opacity);c.translate(x,y);c.scale(scale,sy);c.rotate(angle);f();c.restore()};
function rect(x,y,w,h,rad,fill,stroke,width=1){
 c.beginPath();c.roundRect(x,y,w,h,rad);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}}
function grad(y,z,a,b){let g=c.createLinearGradient(0,y,0,z);g.addColorStop(0,a);g.addColorStop(1,b);return g}
function glow(x,y,rad,col,intensity=1,scaleY=1){
 tr(x,y,()=>{let g=c.createRadialGradient(0,0,0,0,0,rad);g.addColorStop(0,col);g.addColorStop(1,col+'00');rect(-rad,-rad,2*rad,2*rad,0,g)},intensity,1,0,scaleY)}
function line(x,y,u,v,col,w=1){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
function ring(x,y,rad,col,w=1,ang=0,len=T){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(x,y,rad,ang,ang+len);c.stroke()}
function star(x,y,size,col,scale=1){tr(x,y,()=>{c.beginPath();for(let i=0;i<8;i++){let a=i*T/8,b=(i%2?.2:1)*size;c.lineTo(Math.cos(a)*b,Math.sin(a)*b)}c.closePath();c.fillStyle=col;c.fill()},1,scale)}
function glyph(x,y,R,t,col,solid=false){tr(x,y,()=>{
 ring(0,0,R,col,1.45);ring(0,0,R*.88,col,1);ring(0,0,R*1.10,col,1);
 for(let j=0;j<40;j++){let a=T*j/40+t;tr(0,0,()=>{line(0,-R*.93,0,-R*(j%5===0?1.13:1),col,j%5?1:2);if(j%5==0)star(0,-R*1.07,R*.064,col)},1,1,a)}
 if(solid){star(0,0,R*.71,col);tr(0,0,()=>star(0,0,R*.44,col),1,1,pi/4);star(0,0,R*.37,'#143753');star(0,0,R*.17,white)}
})}
function burst(x,y,dt,R,n,col,life=.6,arc=1){
 if(dt<0||dt>life*1.24)return
 for(let i=0;i<n;i++){let a=r(i+14)*T,p=sat(dt/(life*(.55+.65*r(22+i)))),s=(1-p)*(.5+r(7+i)*4),v=R*(.2+.8*r(23+i))*(1-(1-p)**2.5),dx=Math.cos(a)*v,dy=Math.sin(a)*v*arc+56*p*p;tr(x+dx,y+dy,()=>{if(i%4===0)star(0,0,2.2*s,white);else rect(0,0,s*(1+6*(1-p)),s*.78,.7,i%5==0?white:col)},(1-p)**.62,1,a)}
}
function back(w,h){rect(-w/2,-h/2,w,h,13,grad(-h/2,h/2,'#194866','#0b2135'),gold,2);for(let n of [8,13])rect(-w/2+n,-h/2+n,w-2*n,h-2*n,8,null,'#dab989ac');glyph(0,0,w*.32,0,gold,true);for(let j of [-1,1])star(0,j*h*.377,7,gold)}
function shine(w,h,p,col='#fffffff0'){if(p<=0||p>1)return;c.save();rect(-w*.5,-h*.5,w,h,14);c.clip();let x=-w*.9+w*1.9*p,g=c.createLinearGradient(x-54,-25,x+54,9);g.addColorStop(0,'#ffffff00');g.addColorStop(.5,col);g.addColorStop(1,'#ffffff00');rect(-w,-h,2*w,2*h,0,g);c.restore()}

return {back,shine,star,burst,glyph,glow,ring,rect,tr,line};
}
