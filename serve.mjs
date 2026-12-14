import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('./dist/',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const server=createServer(async(req,res)=>{
 try{
   const pathname=new URL(req.url,'http://localhost').pathname;
   const file=resolve(root,'.'+(pathname==='/'?'/index.html':decodeURIComponent(pathname)));
   if(!file.startsWith(root+sep)||!mime[extname(file)]){res.writeHead(404).end();return}
   const bytes=await readFile(file);
   res.writeHead(200,{'Content-Type':mime[extname(file)],'Cache-Control':'no-store','Content-Length':bytes.length});
   res.end(bytes);
 }catch{res.writeHead(404).end('Not found')}
});
server.listen(Number(process.argv[2]||4177),'127.0.0.1',()=>console.log('Preview at http://127.0.0.1:'+server.address().port+'/'));

