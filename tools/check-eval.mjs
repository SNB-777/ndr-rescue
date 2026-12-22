// Exercise only new sandbox NDRs, via the exact HTTP request handler used in deployment.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {database} from './local-db.mjs';
import {handler} from '../src/worker.mjs';
import {client, nextDeliveryDay} from '../src/tms.mjs';
import {identity, repository, sharedGate} from '../src/store.mjs';
import {istDate} from '../src/interpret.mjs';

const dir=fileURLToPath(new URL('../.local/',import.meta.url));
mkdirSync(dir,{recursive:true});
const file=dir+'/live-check-private.json';
const save=()=>writeFileSync(file,JSON.stringify(state),{mode:0o600});
const report=dir+'/live-check-report.json';
const state=existsSync(file) ? JSON.parse(readFileSync(file,'utf8')) :
  {secret:randomBytes(32).toString('base64'),runs:{}};
const db=database(dir+'/live-check.sqlite');
const request=handler({DB:db,CASE_SECRET:state.secret,ENABLE_EVAL:'true'});
const store=repository(db,state.secret);
const retryPrepaid=process.argv.includes('--fresh-prepaid');
if(retryPrepaid && state.runs.prepaid?.result?.verified===false) {
  state.previousPrepaid??=[];
  state.previousPrepaid.push(state.runs.prepaid);
  delete state.runs.prepaid;
  save();
}
const checks={};
async function post(path,body) {
  const response=await request(new Request('http://localhost/api/eval/conversations'+path,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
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
  const {key}=JSON.parse(readFileSync(dir+'/probe-private.json','utf8'));
  const tms=client(key,{gate:sharedGate(db,await identity('tenant',key))});
  for(const [name,reason_code,language,input,confirm] of cases) {
    const run=state.runs[name]??={id:crypto.randomUUID()};
    save();
    if(run.result) {
      checks[name]=run.result;
      console.log(name, run.result.verified ? 'verified (cached)' : 'needs review (cached)');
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
      const msg=text=>post('/'+run.conversation+'/messages',{text});
      stage='propose';
      if(!run.sent) {
        const reply=await msg(input??('Flat 21, Demo Road, near Test Garden, pincode '+run.pin));
        run.reply=!!reply.messages?.[0]?.text;
        run.sent=true;
        save();
      }
      stage='confirm';
      if(confirm) await msg(confirm);
      const silent=name==='stop' ? (await msg('Hello')).messages.length===0 : true;
      stage='verify';
      const ship=await tms.shipment(run.awb);
      const c=await store.get(run.conversation);
      const expected={slot:'reattempt',prepaid:'prepaid',return:'rto',address:'address_update',stop:'opt_out'};
      const completed=c?.lastAction===expected[name] && c.events.some(e=>e.type==='write_verified');
      const ok={
        slot:ship.next_attempt?.date===run.date && ship.next_attempt.slot==='evening',
        prepaid:(ship.payment_mode==='PREPAID' && c?.status==='resolved') ||
          (ship.payment_mode==='PREPAID_PENDING' && c?.status==='payment_pending' &&
           !!ship.payment_link && ship.timeline?.some(e=>e.event==='PAYMENT_LINK_SENT')),
        return:/rto|return/i.test(ship.status),
        address:ship.address?.line1==='Flat 21, Demo Road' && ship.address.landmark==='Test Garden',
        stop:ship.opted_out===true && silent
      }[name];
      run.result={greeting:run.greeting,reply:run.reply,agentVerified:completed,
        verified:!!(ok && completed && run.greeting && run.reply && ship.awb===run.awb),timeline:ship.timeline?.length};
      if(name==='prepaid') run.result.paymentPending=c?.status==='payment_pending';
      checks[name]=run.result;
      save();
    } catch(e) {checks[name]={stage,verified:false,status:e.status||(/^endpoint_\d+$/.test(e.message)?e.message:'unavailable')};}
    console.log(name, checks[name].verified ? 'verified' : 'needs review');
  }
  writeFileSync(report,JSON.stringify(checks,null,2));
  if(Object.values(checks).some(x=>!x.verified)) process.exitCode=1;
} catch {console.error('Live check could not start. Original local sandbox state is required.');process.exitCode=1;}
finally {db.close();}
