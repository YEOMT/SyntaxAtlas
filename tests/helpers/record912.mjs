// QA only. Mirror the game's Web Audio output into the same recording as
// Chromium's composited page frames. No microphone, external page or OS capture.
import {writeFile} from 'node:fs/promises';
export async function installRecorder(page) {
 await page.addInitScript(()=>{
  const buses=new WeakMap();
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(target,...rest){
   const result=connect.call(this,target,...rest);
   if(target===this.context.destination&&this.context.createMediaStreamDestination){
    if(!buses.has(this.context))buses.set(this.context,this.context.createMediaStreamDestination());
    window.audioCapture912=buses.get(this.context);
    connect.call(this,window.audioCapture912);
   }
   return result;
  };
 });
}

export async function record(page,path,{width=1280,quality=81}={}){
 const cdp=await page.context().newCDPSession(page);
 const size=await page.evaluate(width=>{
  const canvas=document.createElement('canvas');
  canvas.width=Math.min(width,innerWidth);
  canvas.height=Math.round(canvas.width*innerHeight/innerWidth/2)*2;
  const ctx=canvas.getContext('2d'),audio=window.audioCapture912;
  if(!audio||audio.context.state!=='running')throw Error('Unlock audio before recording');
  const stream=canvas.captureStream(30);
  stream.addTrack(audio.stream.getAudioTracks()[0]);
  const chunks=[],r=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:2300000});
  const errors=[];
  r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  r.onerror=e=>errors.push(e.error?.message);
  r.start(500);
  let frames=0;
  window.frame912=async data=>{
   const img=new Image();
   img.src='data:image/jpeg;base64,'+data;
   await img.decode();
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   frames++;
   stream.getVideoTracks()[0].requestFrame?.();
  };
  window.finish912=()=>new Promise((resolve,reject)=>{
   r.onstop=async()=>{
    const blob=new Blob(chunks,{type:r.mimeType});
    if(!blob.size||!frames)return reject(new Error(JSON.stringify({frames,errors,chunks:chunks.length,state:r.state})));
    const reader=new FileReader();
    reader.onload=()=>resolve({data:reader.result.slice(reader.result.lastIndexOf(',')+1),frames});
    reader.readAsDataURL(blob);
    stream.getVideoTracks().forEach(t=>t.stop());
    delete window.frame912;
    delete window.finish912;
   };
   stream.getVideoTracks()[0].requestFrame?.();
   setTimeout(()=>r.stop(),180);
  });
  return {width:canvas.width,height:canvas.height};
 },width);
 let pending;
 const send=e=>{
  cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
  if(!pending)pending=page.evaluate(data=>window.frame912(data),e.data).finally(()=>{pending=null});
 };
 cdp.on('Page.screencastFrame',send);
 await cdp.send('Page.startScreencast',{format:'jpeg',quality,maxWidth:size.width,maxHeight:size.height,everyNthFrame:1});
 await page.waitForTimeout(160);
 return async()=>{
  await cdp.send('Page.stopScreencast');
  cdp.off('Page.screencastFrame',send);
  await pending;
  await cdp.detach();
  const {data,frames}=await page.evaluate(()=>window.finish912());
  const file=Buffer.from(data,'base64');
  if(file.readUInt32BE(0)!==0x1a45dfa3)throw Error('Invalid WebM header');
  await writeFile(path,file);
  console.log(path,size,frames);
 };
}
