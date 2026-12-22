// Generate deployment-only secrets once. A new CASE_SECRET cannot decrypt prior cases.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {ensureSandbox} from './sandbox.mjs';

const dir=new URL('../.local/',import.meta.url);
mkdirSync(dir,{recursive:true,mode:0o700});
const file=new URL('worker-secrets.json',dir);
if(existsSync(file)){
  console.log('Keeping existing deployment secrets.');
}else{
  const path=new URL('ops-tenant-private.json',dir);
  const state=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):{};
  const save=()=>writeFileSync(path,JSON.stringify(state),{mode:0o600});
  await ensureSandbox(state,save);
  const secrets={
    OPS_TOKEN:randomBytes(32).toString('hex'),
    CASE_SECRET:randomBytes(32).toString('base64'),
    TMS_API_KEY:state.key
  };
  writeFileSync(file,JSON.stringify(secrets),{flag:'wx',mode:0o600});
  console.log('Prepared private credentials for a dedicated operator sandbox. Keep .local private.');
}
const dev=new URL('../.dev.vars',import.meta.url);
if(!existsSync(dev))writeFileSync(dev,'CASE_SECRET='+randomBytes(32).toString('base64')+'\n',{flag:'wx',mode:0o600});
