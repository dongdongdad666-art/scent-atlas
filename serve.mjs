import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('./dist/',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
mime['.mp4']='video/mp4';
async function sendFilm(file,req,res){
  const {size}=await stat(file);
  const headers={'Accept-Ranges':'bytes','Content-Type':'video/mp4','Cache-Control':'no-store'};
  const range=req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  let start=0,end=size-1;
  if(range&&(range[1]||range[2])){
    start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
    if(range[1]&&range[2])end=Math.min(end,Number(range[2]));
    if(start>end){res.writeHead(416,{...headers,'Content-Range':'bytes */'+size}).end();return}
    headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
  }
  res.writeHead(headers['Content-Range']?206:200,{...headers,'Content-Length':end-start+1});
  if(req.method==='HEAD'){res.end();return}
  const stream=createReadStream(file,{start,end});
  stream.on('error',()=>res.destroy());
  res.on('close',()=>stream.destroy());
  stream.pipe(res);
}
const server=createServer(async(req,res)=>{
 try{
   const pathname=new URL(req.url,'http://localhost').pathname;
   const file=resolve(root,'.'+(pathname==='/'?'/index.html':decodeURIComponent(pathname)));
   if(!file.startsWith(root+sep)||!mime[extname(file)]){res.writeHead(404).end();return}
   if(extname(file)==='.mp4'){await sendFilm(file,req,res);return}
   const bytes=await readFile(file);
   res.writeHead(200,{'Content-Type':mime[extname(file)],'Cache-Control':'no-store','Content-Length':bytes.length});
   res.end(bytes);
 }catch{res.writeHead(404).end('Not found')}
});
server.listen(Number(process.argv[2]||4177),'127.0.0.1',()=>console.log('Preview at http://127.0.0.1:'+server.address().port+'/'));

