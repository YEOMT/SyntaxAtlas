// Run with node tools/export-card-icons.mjs using the existing Playwright Chromium.
import {chromium} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const source=new URL('../public/icons/atlas-cards.svg',import.meta.url);
const svg=await readFile(source,'utf8');
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  const outputs=await page.evaluate(async markup=>{
    const root=new DOMParser().parseFromString(markup,'image/svg+xml').documentElement;
    const fan=root.querySelector('#fan');
    // Rasterize the paths at 4x, keeping the opaque background edge to edge.
    root.setAttribute('width','2048');
    root.setAttribute('height','2048');
    async function render(size){
      const image=new Image();
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(root.outerHTML);
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=size;
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,0,0,size,size);
      return canvas;
    }
    const result=[];
    for(const size of [16,32,180,192,512]){
      result.push({name:'atlas-cards-'+size+'.png',data:(await render(size)).toDataURL()});
    }
    fan.setAttribute('transform','translate(256 256) scale(.8) translate(-256 -256)');
    const mask=await render(512);
    fan.remove();
    const pixels=c=>c.getContext('2d').getImageData(0,0,512,512).data;
    const card=pixels(mask),bg=pixels(await render(512));
    let radius=0;
    for(let i=0;i<card.length;i+=4){
      if(card[i]!==bg[i]||card[i+1]!==bg[i+1]||card[i+2]!==bg[i+2]){
        radius=Math.max(radius,Math.hypot((i/4)%512-255.5,Math.floor(i/2048)-255.5));
      }
    }
    return [...result,{name:'atlas-cards-maskable-512.png',data:mask.toDataURL(),radius}];
  },svg);
  const {radius}=outputs.at(-1);
  assert.ok(radius>0 && radius+Math.SQRT1_2<=512*.4,'Maskable artwork outside safe circle');
  for(const {name,data} of outputs)await writeFile(new URL(name,source),Buffer.from(data.split(',')[1],'base64'));
  console.log('Exported',outputs.length,'icons. Maskable radius',radius.toFixed(2),'px of 204.8 px');
} finally {
  await browser.close();
}
