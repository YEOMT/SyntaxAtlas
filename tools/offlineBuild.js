// Production only. Content hashes refer to the bytes after HTTP decompression.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';

function hash(input){return createHash('sha256').update(input).digest('hex');}
function inventory(root,folder=''){
 const files=[];
 for(const f of readdirSync(resolve(root,folder),{withFileTypes:true})){
  const url=folder+f.name;
  if(f.isDirectory()){files.push(...inventory(root,url+'/'));continue;}
  if(!f.isFile()||url.endsWith('.map')||['.nojekyll','sw.js','offline-manifest.json'].includes(url))continue;
  const data=readFileSync(resolve(root,url));
  files.push({url,size:data.byteLength,sha256:hash(data)});
 }
 return files.sort((a,b)=>a.url<b.url?-1:a.url>b.url?1:0);
}

// Run even when the new JS bundle itself fails to load. Only an unconfirmed
// upgrade with a verified predecessor may trigger the one automatic fallback.
const guard=`<script>
if(navigator.serviceWorker?.controller)setTimeout(()=>{
 if(window.__atlasStarted)return;
 const port=new MessageChannel();
 port.port1.onmessage=e=>{
  if(e.data?.rolledBack){location.reload();return;}
  if(window.__atlasStarted)return;
  const retry=document.createElement('a');
  retry.href='./?offline-repair#lobby';
  retry.textContent='게임 자료를 열 수 없어요. 인터넷 연결 후 자료 다시 받기';
  document.body.replaceChildren(retry);
 };
 navigator.serviceWorker.controller?.postMessage({
  atlas:'rollback',id:document.documentElement.dataset.buildId
 },[port.port2]);
},30000);
</script>`;

export function offlineBuild(){
 return {name:'syntax-atlas-offline',apply:'build',enforce:'post',writeBundle:{order:'post',handler({dir}){
  const worker=readFileSync(new URL('../src/services/offlineWorker.js',import.meta.url));
  const files=inventory(dir);
  const index=files.find(f=>f.url==='index.html');
  if(!index)throw new Error('Missing production index.html');
  const id=hash(JSON.stringify(files)+hash(worker)+guard).slice(0,24);
  const path=resolve(dir,index.url);
  const html=readFileSync(path,'utf8').replace('<html ',`<html data-build-id="${id}" `).replace('</head>',guard+'</head>');
  writeFileSync(path,html);
  Object.assign(index,{size:Buffer.byteLength(html),sha256:hash(html)});
  writeFileSync(resolve(dir,'sw.js'),worker);
  writeFileSync(resolve(dir,'offline-manifest.json'),JSON.stringify({buildId:id,files,integrity:hash(JSON.stringify(files))}));
 }}};
}
