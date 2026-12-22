// Exercise only new sandbox NDRs, via the exact HTTP request handler used in deployment.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {database} from './local-db.mjs';
import {handler} from '../src/worker.mjs';
import {client, nextDeliveryDay} from '../src/tms.mjs';
import {identity, repository, sharedGate} from '../src/store.mjs';
import {istDate} from '../src/interpret.mjs';

import {ensureSandbox} from './sandbox.mjs';

// An isolated run uses its own tenant. The sandbox reuses a single synthetic phone.
// Never clear suppressions or generate a replacement tenant on subsequent invocations.
const deployed=process.argv.includes('--deployed');
const publicOrigin=process.env.RELAY_DEPLOYED_ORIGIN;
if(deployed&&!/^https:\/\/relay-ndr-rescue\.[a-z0-9-]+\.workers\.dev$/.test(publicOrigin))
  throw new Error('Set RELAY_DEPLOYED_ORIGIN to your own Relay workers.dev origin without a trailing slash');
const worker=deployed||process.argv.includes('--worker-local');
const d1=process.argv.includes('--d1-local');
if(worker&&d1) throw new Error('Choose one runtime');
const isolated=worker||d1||process.argv.includes('--isolated');
const dir=fileURLToPath(new URL(deployed?'../.local/deployed/':worker||d1?'../.local/worker-local/':isolated?'../.local/isolated/':'../.local/',import.meta.url));
mkdirSync(dir,{recursive:true});
const file=dir+'/live-check-private.json';
const save=()=>writeFileSync(file,JSON.stringify(state),{mode:0o600});
const report=dir+'/live-check-report.json';
const state=existsSync(file) ? JSON.parse(readFileSync(file,'utf8')) :
  {secret:randomBytes(32).toString('base64'),runs:{}};
const proxy=d1?await (await import('wrangler')).getPlatformProxy():null;
const db=proxy?.env.DB??database(dir+'/live-check.sqlite');
const secret=proxy?.env.CASE_SECRET??state.secret;
const request=worker?fetch:handler({DB:db,CASE_SECRET:secret,ENABLE_EVAL:'true'});
const store=repository(db,secret);
if(deployed){
  if(state.origin && state.origin!==publicOrigin) throw new Error('Deployment origin changed');
  state.origin=publicOrigin;
  const check=await fetch(publicOrigin+'/health',{redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!check.ok||!(await check.json()).ok) throw new Error('Deployment health check failed');
}
const runtime=deployed?'deployed-http':worker?'worker-http':d1?'node-d1':'node-sqlite';
console.log('Runtime:',runtime);
const checks={};
async function post(path,body) {
  const origin=deployed?publicOrigin:worker?'http://127.0.0.1:8795':'http://localhost';
  const response=await request(new Request(origin+'/api/eval/conversations'+path,{
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }));
  if(!response.ok) throw new Error('endpoint_'+response.status);
  return response.json();
}
const next=nextDeliveryDay();
const cases=[
  ['slot','CUSTOMER_NOT_REACHABLE','hi',next===istDate(Date.now(),1)?'कल शाम को भेजिए':'परसों शाम को भेजिए','हाँ'],
  ['prepaid','COD_NOT_READY','ta','ஆன்லைனில் செலுத்தலாமா?','ஆம்'],
  ['return','CUSTOMER_REFUSED','hinglish','Nahi chahiye ab, wapas le jao','Haan'],
  ['address','ADDRESS_ISSUE','en',null,'Yes'],
  ['stop','CUSTOMER_NOT_REACHABLE','en','STOP',null]
];
try {
  if(isolated) await ensureSandbox(state,save);
  const {key}=isolated ? state : JSON.parse(readFileSync(dir+'/probe-private.json','utf8'));
  const tms=client(key,{gate:sharedGate(db,await identity('tenant',key))});
  for(const [name,reason_code,language,input,confirm] of cases) {
    const run=state.runs[name]??={id:crypto.randomUUID()};
    save();
    if(run.result) {
      if(run.result.runtime && run.result.runtime!==runtime) throw new Error('runtime_changed');
      checks[name]=run.result;
      console.log(name, run.result.verified ? 'verified (cached)' : 'needs review (cached)');
      continue;
    }
    // An incomplete test must be resumable without a previous STOP silencing it.
    if(name==='stop' && Object.values(checks).some(x=>!x.verified)) {
      console.log('stop deferred until other checks pass');
      continue;
    }
    let stage='create';
    try {
      if(!run.awb) {
        const fresh=await tms.createNdr({reason_code,language,customer_name:'Sandbox Demo'},run.id);
        run.awb=fresh.awb;
        run.pin=fresh.address?.pincode;
        run.date=next;
        if(!run.awb) throw new Error('schema');
        save();
      }
      stage='open';
      if(!run.conversation) {
        const opened=await post('',{awb:run.awb,tms_api_key:key});
        run.conversation=opened.conversation_id;
        run.greeting=!!opened.messages?.[0]?.text;
        save();
      }
      if(!run.greeting) {
        const c=await store.get(run.conversation);
        stage=c?.status==='stopped'?'contact_suppressed':'no_greeting';
        throw new Error(stage);
      }
      const msg=text=>post('/'+run.conversation+'/messages',{text});
      stage='propose';
      if(!run.sent) {
        const reply=await msg(input??('Flat 21, Demo Road, near Test Garden, pincode '+run.pin));
        run.reply=!!reply.messages?.[0]?.text;
        run.sent=true;
        save();
      }
      stage='confirm';
      const confirmed=confirm?!!(await msg(confirm)).messages?.[0]?.text:true;
      const silent=name==='stop' ? (await msg('Hello')).messages.length===0 : true;
      stage='verify';
      const ship=await tms.shipment(run.awb);
      const c=await store.get(run.conversation);
      const expected={slot:'reattempt',prepaid:'prepaid',return:'rto',address:'address_update',stop:'opt_out'};
      const completed=c?.lastAction===expected[name] && c.events.some(e=>e.type==='write_verified');
      const ok={
        slot:ship.next_attempt?.date===run.date && ship.next_attempt.slot==='evening',
        prepaid:(ship.payment_mode==='PREPAID' && (worker||c?.status==='resolved')) ||
          (ship.payment_mode==='PREPAID_PENDING' && (worker||c?.status==='payment_pending') &&
           !!ship.payment_link && ship.timeline?.some(e=>e.event==='PAYMENT_LINK_SENT')),
        return:/rto|return/i.test(ship.status),
        address:ship.address?.line1==='Flat 21, Demo Road' && ship.address.landmark==='Test Garden',
        stop:ship.opted_out===true && silent
      }[name];
      // The HTTP-only check cannot inspect private Worker state. Verify the TMS independently.
      run.result={runtime,greeting:run.greeting,reply:run.reply,agentVerified:worker?null:completed,
        verified:!!(ok && (worker?confirmed && ship.timeline?.length===2:completed) && run.greeting && run.reply && ship.awb===run.awb),timeline:ship.timeline?.length};
      if(name==='prepaid') run.result.paymentPending=worker?ship.payment_mode==='PREPAID_PENDING':c?.status==='payment_pending';
      checks[name]=run.result;
      save();
    } catch(e) {checks[name]={stage,verified:false,status:e.status||(/^endpoint_\d+$/.test(e.message)?e.message:'unavailable')};}
    console.log(name, checks[name].verified ? 'verified' : 'needs review ('+(checks[name].stage||'verification')+')');
  }
  writeFileSync(report,JSON.stringify(checks,null,2));
  if(Object.values(checks).some(x=>!x.verified)) process.exitCode=1;
} catch(e) {
  console.error('Live check could not start.',e.name==='Error' && ['tenant_failed','tenant_schema','tenant_status_unknown'].includes(e.message) ? e.message : 'Check local state and network.');
  process.exitCode=1;
}
finally {if(proxy) await proxy.dispose(); else db.close();}
