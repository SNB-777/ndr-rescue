import {service,Problem} from './service.mjs';
import {identity,repository,sharedGate} from './store.mjs';
import {client} from './tms.mjs';
import {event} from './agent.mjs';
import {seed,practiceTransport,createPractice,reasons} from './practice.mjs';

const refuse=(code=403,word='forbidden')=>{throw new Problem(code,word);};
const fields=['id','awb','status','opened','due','reason','amount','attempt','remark','alias','city','brand','lang','lastAction','resolvedAt','repliedAt','reminded','events','version'];
function view(c) {
  const result=Object.fromEntries(fields.map(k=>[k,c[k]]));
  result.proposal=c.proposal?.action;
  result.uncertain=!!c.uncertain;
  return result;
}
export async function desk(request,env,options={}) {
  const now=options.clock??Date.now;
  const url=new URL(request.url);
  if(request.method!=='GET' && request.method!=='POST') refuse(405,'method');
  if(request.headers.get('origin') && request.headers.get('origin')!==url.origin) refuse();
  if(request.method==='POST' && !request.headers.get('content-type')?.startsWith('application/json')) refuse(415,'json_required');
  const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
  const send=data=>Response.json(data,{headers});
  const auth=request.headers.get('authorization');
  const live=!!auth;
  if(live && (!env.OPS_TOKEN || !env.TMS_API_KEY || auth!=='Bearer '+env.OPS_TOKEN)) refuse(401,'invalid_operator');
  const scope=live?'ops':'practice';
  let token=request.headers.get('cookie')?.match(/(?:^|;\s*)practice=([a-f0-9-]{36})(?:;|$)/)?.[1];
  if(!live && !token) {
    if(request.method!=='GET') refuse(401,'session_expired');
    token=crypto.randomUUID();
    headers['Set-Cookie']='practice='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400'+(url.protocol==='https:'?'; Secure':'');
  }
  const key=live?env.TMS_API_KEY:await identity(env.CASE_SECRET,'practice',token);
  const tenant=await identity('tenant',key);
  const store=repository(env.DB,env.CASE_SECRET);
  const count=await store.count(tenant);
  if(!live && !count && request.method==='GET') await seed(store,key,tenant,now());
  const app=service(env,{...options,scope,...(!live?{makeClient:()=>practiceTransport}:{})});
  if (request.method==='GET') {
    const offset=Number(url.searchParams.get('offset')||0);
    if(!Number.isSafeInteger(offset)||offset<0) refuse(400,'invalid_offset');
    const records=await store.list(tenant,20,offset);
    const list=records.filter(c=>c.scope===scope).map(view);
    return send({scope,cases:list,total:count||list.length,canConnect:!!(env.TMS_API_KEY&&env.OPS_TOKEN)});
  }
  const input=await request.json().catch(()=>null);
  if(!input || typeof input!=='object') refuse(400,'invalid_input');
  const {action,id,text}=input;
  if(action==='new' && !live) {
    if(input.brand!==undefined && !['boAt','Pilot Direct'].includes(input.brand)) refuse(400,'invalid_brand');
    if(count>=20) refuse(409,'practice_limit');
    if(!reasons.includes(input.reason)||!['en','hi','ta','hinglish'].includes(input.lang)) refuse(400,'invalid_scenario');
    return send({id:(await createPractice(store,key,tenant,count,now(),input)).id});
  }
  if(action==='import' && live) {
    const result=await app.start({awb:input.awb,tms_api_key:key});
    return send({id:result.conversation_id});
  }
  if(action==='sync' && live) {
    const page=input.page??1;
    if(!Number.isSafeInteger(page)||page<1) refuse(400,'invalid_page');
    const tms=options.makeClient?.(key,tenant)??client(key,{gate:sharedGate(env.DB,tenant,now)});
    const feed=await tms.ndr({page,perPage:3});
    let opened=0;
    for(const item of feed.data) {
      try { await app.start({awb:item.awb,tms_api_key:key}); opened++; }
      catch(e) { if(![404,409].includes(e.status)) throw e; }
    }
    return send({opened,next:feed.next_page});
  }
  if(typeof id!=='string') refuse(400,'missing_id');
  const c=await store.get(id);
  if(!c || c.tenant!==tenant || c.scope!==scope) refuse(404,'case_missing');
  if(action==='customer') {
    await app.message(id,{text});
    return send({id});
  }
  if(await store.blocked(c.contact)) refuse(409,'opted_out');
  if(action==='take' && c.status==='waiting') {
    c.status='human'; c.due=null; c.proposal=null; c.draft={};
    event(c,now(),'takeover','operator');
  } else if(action==='resume' && c.status==='human' && !c.uncertain) {
    c.status='waiting'; c.unknown=0; c.proposal=null; c.draft={};
    event(c,now(),'resume_agent','operator');
  } else if(action==='operator' && c.status==='human') {
    if(typeof text!=='string'||!text.trim()||text.length>1200) refuse(400,'invalid_text');
    if(/\b(refund|discount|free delivery|cashback|muft|chhoot)\b|छूट|रिफंड|मुफ़्त|தள்ளுபடி|இலவச|பணம் திரும்ப/iu.test(text)) refuse(400,'restricted_offer');
    event(c,now(),'operator',text.trim());
  } else refuse(409,'action_unavailable');
  await store.save(c);
  return send({id});
}
