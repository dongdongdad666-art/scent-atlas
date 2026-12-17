const fs=require('node:fs'), path=require('node:path');
const dir=path.resolve(__dirname,'dist'), target=process.argv[2]||'SCENT-ATLAS.html';
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const data=(file,mime)=>'data:'+mime+';base64,'+fs.readFileSync(path.join(dir,file)).toString('base64');
const media=Object.fromEntries(fs.readdirSync(path.join(dir,'assets')).filter(f=>f.endsWith('.webp')&&f!=='bottle.webp').map(f=>[f.slice(0,-5),data('assets/'+f,'image/webp')]));
const css=read("style.css").replace(/url\('(fonts\/.*?woff2)'\)/g,(a,file)=>'url("'+data(file,'font/woff2')+'")');
// Embed one compact, audio-free print for playback without a network connection.
const film=data('assets/atlas-film-540.mp4','video/mp4');
const html=read("index.html").replace(/<link rel="preload".*?>/g,'')
 .replace('</head>',()=>'<script type="text/plain" id="font-license">Cormorant Garamond · Fontsource 5.2.5\n'+read('fonts/LICENSE.txt')+'</script></head>')
 .replace('href="mark.svg"','href="'+data('mark.svg','image/svg+xml')+'"')
 .replace('<link rel="stylesheet" href="style.css">',() => '<style>'+css+'</style><script>window.ATLAS_MEDIA='+JSON.stringify(media)+';window.ATLAS_FILM='+JSON.stringify(film)+'</script>')
 .replace(/<script defer src="([^"]+)"><\/script>/g,(a,f)=>'<script>document.addEventListener("DOMContentLoaded",function(){\n'+read(f)+'\n});</script>');
fs.writeFileSync(target,html);
console.log('Self contained document:',target,fs.statSync(target).size,'bytes');
