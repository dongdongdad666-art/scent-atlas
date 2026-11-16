import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const html=readFileSync('dist/index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'Duplicate HTML IDs');
for(const [,href] of html.matchAll(/\bhref="#([^"]+)"/g))assert(ids.includes(href),'Missing anchor '+href);
const refs=[...html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)].map(m=>m[1]).filter(v=>!v.includes('://'));
for(const ref of refs)assert(existsSync(resolve('dist',ref)),'Missing asset '+ref);
const images=['forest.webp','bottle.webp','droplet.webp','moss.webp','cedar.webp','bottle-cutout.webp','clearing.webp'];
for(const path of images){const data=readFileSync('dist/assets/'+path);assert.equal(data.subarray(8,12).toString(),'WEBP','Invalid image '+path)}
assert(html.includes('lang="zh-CN"'));
assert(html.includes('aria-labelledby="dialog-title"'));
const hosting=JSON.parse(readFileSync('edgeone.json','utf8'));
assert.equal(hosting.outputDirectory,'dist');
console.log(`Validated ${ids.length} unique IDs, ${refs.length} local references, ${images.length} WebP assets and EdgeOne output directory.`);

const {createHash}=await import('node:crypto');
const manifest=JSON.parse(readFileSync('release-manifest.json','utf8'));
for(const file of manifest)assert.equal(createHash('sha1').update(readFileSync(file.path)).digest('hex'),file.sha1,'Release bytes differ: '+file.path);
console.log('Verified '+manifest.length+' deployed files against the original live release.');
