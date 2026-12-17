import {readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script,runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('.',import.meta.url));
const path=f=>resolve(root,'dist',f);
const get=f=>readFileSync(path(f),'utf8');
const inventory=dir=>readdirSync(path(dir),{withFileTypes:true}).flatMap(entry=>{
 const name=dir?dir+'/'+entry.name:entry.name;
 return entry.isDirectory()?inventory(name):[name];
});
const files=inventory('').sort();
assert.equal(JSON.parse(readFileSync(join(root,'edgeone.json'))).outputDirectory,'dist');
const html=get('index.html');
const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(ids).size,ids.length);
for(const id of ['main','mast','colophon','sheet','toast'])assert(ids.includes(id));
assert(html.includes('lang="zh-CN"'));
assert(html.includes('aria-labelledby="sheet-name"'));
const refs=[...html.matchAll(/(?:src|href)="([^"#]+)"/g),...get('style.css').matchAll(/url\('([^']+)'\)/g)].map(v=>v[1]);
for(const ref of refs)assert(files.includes(ref),'Missing '+ref);
for(const f of files){
 const data=readFileSync(path(f));assert(data.length>40,f);
 if(f.endsWith('.js')){new Script(get(f),{filename:f});assert(html.includes('src="'+f+'"'))}
 if(f.endsWith('.woff2'))assert.equal(data.toString('ascii',0,4),'wOF2',f);
 if(f.endsWith('.webp'))assert.equal(data.toString('ascii',8,12),'WEBP',f);
 assert(!/\.env|\.git|\.edgeone|node_modules|\.pem$/.test(f),f);
}
const context={window:{}};
runInNewContext(get('content.js'),context);
const scents=context.window.SCENTS;
assert.equal(scents.length,3);
const assets=new Set(['botany','droplet','bottle-cutout','studio','atlas-film']);
for(const height of [540,1080]){
 const file='assets/atlas-film-'+height+'.mp4';
 const film=readFileSync(path(file));
 assert.equal(film.toString('ascii',4,8),'ftyp',file);
 const start=film.indexOf('moov'),end=film.indexOf('mdat');
 assert(start>0&&end>start,'Film must be ready for progressive playback');
 const tracks=[...film.toString('latin1',start,end).matchAll(/hdlr[\s\S]{8}(\w{4})/g)].map(x=>x[1]).filter(x=>x!=='mdir');
 assert.deepEqual(tracks,['vide'],'Expected a single video track and no audio or subtitle tracks in '+file);
}
for(const [i,s] of scents.entries()){
 assert.equal(s.time,['04:17','06:32','19:08'][i]);
 assert.equal(s.id,['rain','coast','sand'][i]);
 assert.equal(s.chapters.length,3);
 for(const n of s.chapters){assert(n.cn&&n.en&&n.fact.every(Boolean)&&n.body.every(Boolean))}
 for(const a of [s.id+'Hero',s.id+'Photo',s.object,...s.scene])assets.add(a);
}
for(const asset of assets)assert(files.includes('assets/'+asset+'.webp'),'Missing '+asset);
const hashes=Object.fromEntries(files.map(f=>[f,createHash('sha256').update(readFileSync(path(f))).digest('hex')]));
if(process.argv.includes('--release'))assert.deepEqual(hashes,JSON.parse(readFileSync(join(root,'release-manifest.json'),'utf8')));
if(process.argv.includes('--manifest'))console.log(JSON.stringify(hashes,null,2));
else console.log('OK: '+files.length+' static files, '+assets.size+' images, 3 fragrances, 9 notes, 2 typefaces.');
