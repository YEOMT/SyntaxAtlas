import {cpSync, createReadStream, readFileSync, writeFileSync} from 'node:fs';
import {relative, resolve, sep} from 'node:path';
import {sceneVariants} from '../src/services/sceneAssets.js';

// Compare premultiplied sRGB as displayed. Transparent padding cannot improve
// the score. The 8x8 blocks include zero pixels at the edge of the silhouette.
export function qualityPasses(source, output) {
  const {width, height} = source.info;
  const a = source.data, b = output.data;
  if (width !== output.info.width || height !== output.info.height || a.length !== b.length) return false;
  let error = 0, visible = 0, blocks = 0, similarity = 0;
  for (let y = 0; y < height; y += 8) {
    for (let x = 0; x < width; x += 8) {
      const endY = Math.min(y+8, height), endX = Math.min(x+8, width);
      const n = (endY-y)*(endX-x);
      let before = 0, after = 0, aa = 0, bb = 0, ab = 0, active = false;
      for (let row = y; row < endY; row++) {
        for (let col = x; col < endX; col++) {
          const i = (row*width+col)*4;
          if (a[i+3] !== b[i+3]) return false;
          if (!a[i+3]) continue;
          active = true;
          visible++;
          const alpha = a[i+3]/255;
          const u = (.299*a[i]+.587*a[i+1]+.114*a[i+2])*alpha;
          const v = (.299*b[i]+.587*b[i+1]+.114*b[i+2])*alpha;
          before += u; after += v; aa += u*u; bb += v*v; ab += u*v;
          for (let c = i; c < i+3; c++) error += ((a[c]-b[c])*alpha)**2;
        }
      }
      if (!active) continue;
      blocks++;
      const u = before/n, v = after/n;
      const luminance = (2*u*v+6.5025)/(u*u+v*v+6.5025);
      similarity += luminance*(2*(ab/n-u*v)+58.5225)/(aa/n+bb/n-u*u-v*v+58.5225);
    }
  }
  const psnr = error === 0 ? Infinity : 10*Math.log10(255**2*visible*3/error);
  return blocks > 0 && psnr >= 34 && similarity/blocks >= .98;
}

export async function encodeScene(sharp, png) {
  const decode = bytes => sharp(bytes).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const source = await decode(png);
  for (const quality of [86, 94, 'lossless']) {
    const options = quality === 'lossless' ? {lossless:true} : {quality,smartSubsample:true,alphaQuality:100};
    const bytes = await sharp(source.data,{raw:source.info}).webp({...options,effort:3}).toBuffer();
    if (bytes.length < png.length && qualityPasses(source,await decode(bytes))) return {quality,bytes};
  }
  return {quality:'original',bytes:png};
}

export function sceneImageBuild() {
  const root = resolve('public');
  const converted = new Map();
  // The previous worker verifies the old PNG bytes at their original URLs.
  // Keep these in public/ and source the replacement art outside that tree.
  const stageArt = new Map();
  for (const path of sceneVariants().keys()) {
    if (path.startsWith('assets/stages/') && !path.includes('/monsters/')) {
      stageArt.set(path,resolve('art',path.slice('assets/'.length)));
    }
  }
  return {
    name:'syntax-atlas-scene-images',
    configureServer(server) {
      // Source development uses the replacement PNGs without encoding on request.
      server.middlewares.use((req,res,next)=>{
        const file = stageArt.get(req.url.split('?')[0].slice(1));
        if (!file) return next();
        res.setHeader('Content-Type','image/png');
        res.setHeader('Cache-Control','no-cache');
        createReadStream(file).on('error',next).pipe(res);
      });
    },
    async config(_, {command}) {
      if (command !== 'build') return;
      const {default:sharp} = await import('sharp');
      const originals = [], counts = {};
      let before = 0, after = 0;
      // Decode a single pair at a time. Keep only the compressed results.
      for (const [path,url] of sceneVariants()) {
        const png = readFileSync(stageArt.get(path) ?? resolve(root,path));
        const {bytes,quality} = await encodeScene(sharp,png);
        if (quality === 'original' && stageArt.has(path)) {
          throw Error('New stage art must have a validated WebP to preserve legacy URL '+path);
        }
        before += png.length;
        after += bytes.length;
        counts[quality] = (counts[quality] ?? 0)+1;
        if (quality === 'original') originals.push(path);
        else converted.set(path,{url,bytes});
      }
      console.log('Scene images (bytes)',{before,after,counts});
      return {build:{copyPublicDir:false},define:{__ATLAS_KEEP_PNG__:JSON.stringify(originals)}};
    },
    // Copy other public assets byte-for-byte, then finish before the offline
    // inventory is hashed. Never remove or overwrite a source PNG.
    writeBundle:{order:'pre',handler({dir}) {
      cpSync(root,dir,{recursive:true,filter:path=>!converted.has(relative(root,path).split(sep).join('/'))});
      for (const {url,bytes} of converted.values()) writeFileSync(resolve(dir,url),bytes);
    }}
  };
}
