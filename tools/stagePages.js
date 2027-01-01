// Legacy workers require the original bytes at the original URLs. Stage these
// *after* building the new pack, never in dist or the new offline manifest.
import {copyFileSync, cpSync, mkdirSync, readFileSync, statSync} from 'node:fs';
import {resolve} from 'node:path';
import {sceneVariants} from '../src/services/sceneAssets.js';

const dest = resolve(process.argv[2] ?? 'pages-staging');
const dist = resolve(process.argv[3] ?? 'dist');
const {files} = JSON.parse(readFileSync(resolve(dist,'offline-manifest.json'),'utf8'));
const modern = new Set(files.map(file=>file.url));
mkdirSync(dest); // Require a fresh staging directory. No stale assets or in-place changes.
cpSync(dist,dest,{recursive:true});
let count = 0, bytes = 0;
for (const [path,url] of sceneVariants()) {
  if (modern.has(path) === modern.has(url)) throw Error('Expected one scene representation for '+path);
  if (modern.has(path)) continue;
  const source = resolve('public',path);
  copyFileSync(source,resolve(dest,path));
  count++;
  bytes += statSync(source).size;
}
console.log('Legacy PNG URLs excluded from the offline pack',{count,bytes});
