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
  ENABLE_EVAL:process.env.ENABLE_EVAL ?? 'false'
};
const server=createServer(async (req,res)=>{
  try {
    let size=0;
    const chunks=[];
    for await(const chunk of req) {
      size+=chunk.length;
      if(size>8192) { res.writeHead(413).end();return; }
      chunks.push(chunk);
    }
    const request=new Request('http://localhost'+req.url,{method:req.method,headers:req.headers,
      body:size ? Buffer.concat(chunks):undefined});
    const result=await worker.fetch(request,env);
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch { res.writeHead(500).end(); }
});
server.listen(8787,'127.0.0.1',()=>console.log('Local evaluator at http://127.0.0.1:8787 • ENABLE_EVAL='+env.ENABLE_EVAL));
setInterval(()=>worker.scheduled(null,env).catch(()=>console.error('Scheduled check failed')),60000).unref();
