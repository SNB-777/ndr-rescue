import {mkdirSync,existsSync,writeFileSync,readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {database} from './local-db.mjs';
import worker from '../src/worker.mjs';

const local=fileURLToPath(new URL('../.local/',import.meta.url));
mkdirSync(local,{recursive:true,mode:0o700});
const keyPath=local+'/case-secret';
if(!existsSync(keyPath)) writeFileSync(keyPath,randomBytes(32).toString('base64'),{mode:0o600,flag:'wx'});
const env={
  DB:database(local+'/cases.sqlite'),
  CASE_SECRET:readFileSync(keyPath,'utf8'),
  OPS_TOKEN:process.env.OPS_TOKEN,
  TMS_API_KEY:process.env.TMS_API_KEY,
  ENABLE_POLL:process.env.ENABLE_POLL ?? 'false',
  ENABLE_EVAL:process.env.ENABLE_EVAL ?? 'false'
};
const server=createServer(async (req,res)=>{
  try {
    const path=new URL(req.url,'http://localhost').pathname;
    const assets={'/rider.png':['rider.png','image/png'],'/':['index.html','text/html'],'/style.css':['style.css','text/css'],
      '/app.js':['app.js','text/javascript'],'/assistant.js':['assistant.js','text/javascript'],
      '/insights.js':['insights.js','text/javascript'],
      '/cost.js':['cost.js','text/javascript'],'/mark.svg':['mark.svg','image/svg+xml']};
    if(Object.hasOwn(assets,path) && req.method==='GET') {
      const [file,type]=assets[path];
      const data=readFileSync(new URL('../public/'+file,import.meta.url));
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache'});
      res.end(data);return;
    }
    let size=0;
    const chunks=[];
    for await(const chunk of req) {
      size+=chunk.length;
      if(size>8192) { res.writeHead(413).end();return; }
      chunks.push(chunk);
    }
    const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,
      body:size ? Buffer.concat(chunks):undefined});
    const result=await worker.fetch(request,env);
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch { res.writeHead(500).end(); }
});
const port=Number(process.env.PORT||8787);
server.listen(port,'127.0.0.1',()=>console.log('Relay is ready. Open http://127.0.0.1:'+port+'/ in your browser. Press Ctrl+C to stop.'));
setInterval(()=>worker.scheduled(null,env).catch(()=>console.error('Scheduled check failed')),60000).unref();
