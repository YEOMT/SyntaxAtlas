// Run the supplied image checker unchanged with the artist's 24 updated
// sources. The legacy-URL check must still use the OLD reference catalogue.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {copyFileSync, linkSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve, dirname, delimiter} from 'node:path';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';

const [kit,dist,published,out]=process.argv.slice(2);
if (!out) throw Error('node tests/beta0922-image-qa.mjs KIT DIST PAGES_STAGE NEW_OUTPUT_DIR');
const qa=resolve(kit,'qa/images'), ref=resolve(out,'source'), checker=resolve(out,'checker');
const hash=(b,algorithm='sha256')=>createHash(algorithm).update(b).digest('hex');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const manifest=JSON.parse(readFileSync(resolve(qa,'png-originals.json')));
const rows=readFileSync('art/stages.csv','utf8').trim().split(/\r?\n/).slice(1);
assert.equal(rows.length,24);
assert.equal(manifest.pngs.length,187);
const replacements=new Map(rows.map(row=>{
  const [,,,,width,height,length,path,sha256]=JSON.parse('['+row+']');
  assert.match(path,/^public\/assets\/stages\/stage-\d\d\/(entry|(?:4[89]_|50_)?combat)\.png$/);
  return [path.slice('public/'.length),{width:+width,height:+height,length:+length,sha256}];
}));
mkdirSync(out);
mkdirSync(checker);
const changes=[];
for (const item of manifest.pngs) {
  const old=readFileSync(resolve('public',item.path));
  assert.equal(blob(old),item.sha,item.path);
  assert.equal(old.length,item.bytes,item.path);
  const changed=replacements.get(item.path);
  const source=changed?resolve('art',item.path.slice('assets/'.length)):resolve('public',item.path);
  const target=resolve(ref,item.path);
  mkdirSync(dirname(target),{recursive:true});
  try { linkSync(source,target); } catch (e) {
    if (!['EXDEV','EPERM','ENOTSUP'].includes(e.code)) throw e;
    copyFileSync(source,target);
  }
  if (!changed) continue;
  const png=readFileSync(target), {width,height}=await sharp(png).metadata();
  assert.deepEqual({width,height,length:png.length,sha256:hash(png)},changed,item.path);
  changes.push({path:item.path,old:item.sha,updated:blob(png),sha256:changed.sha256});
  item.bytes=png.length;
  item.sha=blob(png);
}
assert.equal(changes.length,24);
writeFileSync(resolve(out,'stage-references.json'),JSON.stringify(changes,null,2)+'\n');
for (const filename of ['check.cjs','art-map.json']) copyFileSync(resolve(qa,filename),resolve(checker,filename));
writeFileSync(resolve(checker,'png-originals.json'),JSON.stringify(manifest));
const run=(file,...args)=>execFileSync(process.execPath,[file,...args],{stdio:'inherit',
  env:{...process.env,NODE_PATH:[resolve('node_modules'),process.env.NODE_PATH].filter(Boolean).join(delimiter)}});
run(resolve(checker,'check.cjs'),'verify',ref,out,dist);
run(resolve(qa,'legacy.cjs'),dist,published,out);
run(resolve(qa,'browser.cjs'),process.cwd(),dist,out);
