import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from '../tools/local-db.mjs';
import {handler} from '../src/worker.mjs';
import {service} from '../src/service.mjs';

function setup(t){
  let at=Date.parse('2026-12-22T05:30:00Z');
  const env={CASE_SECRET:btoa('x'.repeat(32)),DB:database(),ENABLE_EVAL:'true',OPS_TOKEN:'test-only',TMS_API_KEY:'sandbox-key'};
  t.after(()=>env.DB.close());
  const never=()=>{throw new Error('simulation must not use TMS');};
  const options={clock:()=>at,makeClient:never};
  const browser=()=>{
    let cookie='';
    return async (body,expected=200,headers={})=>{
      const result=await handler(env,options)(new Request('http://localhost/api/desk',{
        method:body?'POST':'GET',headers:{'Content-Type':'application/json',cookie,...headers},
        body:body?JSON.stringify(body):undefined
      }));
      if(result.headers.has('set-cookie')) cookie=result.headers.get('set-cookie').split(';')[0];
      const data=await result.json();
      assert.equal(result.status,expected,data.error);
      return data;
    };
  };
  return {env,options,browser,advance:ms=>{at+=ms;},sweep:()=>service(env,options).sweep()};
}
test('practice inbox is private and separate from evaluator and sandbox',async t=>{
  const {browser,env}=setup(t);
  const one=browser(),two=browser();
  const page=await one();
  assert.equal(page.cases.length,10);
  assert.equal(page.cases.filter(c=>c.status==='resolved').length,3);
  assert.equal(page.cases.filter(c=>c.status==='payment_pending').length,1);
  const id=page.cases[0].id;
  assert.ok(!JSON.stringify(page).includes(env.TMS_API_KEY));
  assert.equal(page.cases[0].key,undefined);
  await two();
  await two({id,action:'take'},404);
  await one(null,401,{authorization:'Bearer wrong'});
  await one({action:'take',id},403,{origin:'https://other.invalid'});
  const r=await handler(env)(new Request('http://localhost/api/eval/conversations/'+id+'/messages',{method:'POST',body:'{"text":"yes"}'}));
  assert.equal(r.status,404);
});
test('takeover pauses automation, records both sides and invalidates the stale proposal',async t=>{
  const {browser,advance,sweep}=setup(t);
  const request=browser();
  const selected=async()=>(await request()).cases[0];
  const {id,proposal}=await selected();
  assert.equal(proposal,'reattempt');
  await request({action:'take',id});
  await request({action:'customer',id,text:'yes'});
  for(const text of ['Free delivery today','10% off','Free shipping','Full money back','मुफ्त डिलीवरी','பணம் திரும்ப']){
    await request({action:'operator',id,text},400);
  }
  await request({action:'operator',id,text:'Please confirm the new day.'});
  advance(65*60000); await sweep();
  const c=await selected();
  assert.equal(c.status,'human');
  assert.equal(c.due,null);
  assert.deepEqual(c.events.slice(-3).map(e=>e.type),['takeover','customer','operator']);
  await request({action:'resume',id});
  await request({action:'customer',id,text:'Yes'});
  assert.equal((await selected()).status,'waiting');
  await request({action:'customer',id,text:'Tomorrow afternoon'});
  await request({action:'customer',id,text:'Yes'});
  assert.equal((await selected()).status,'resolved');
});
test('Hindi customer declines after one reminder, then confirms only the revised time',async t=>{
  const {browser,advance,sweep}=setup(t);
  const request=browser();
  await request();
  const {id}=await request({action:'new',reason:'FUTURE_DELIVERY_REQUESTED',lang:'hi'});
  const selected=async()=>(await request()).cases.find(c=>c.id===id);
  const send=text=>request({action:'customer',id,text});
  advance(31*60000);
  await sweep();
  assert.equal((await selected()).reminded,true);
  await send('कल सुबह');
  assert.equal((await selected()).proposal,'reattempt');
  await send('नहीं');
  assert.equal((await selected()).proposal,undefined);
  await send('कल शाम को आना');
  assert.equal((await selected()).events.some(e=>e.type==='write_requested'),false);
  await send('हाँ');
  const c=await selected();
  assert.equal(c.status,'resolved');
  assert.equal(c.lang,'hi');
  assert.equal(c.events.filter(e=>e.type==='write_verified').length,1);
  assert.match(c.events.at(-1).detail,/शाम/);
});
test('a fresh practice scenario handles STOP while the operator is active',async t=>{
  const {browser}=setup(t);
  const request=browser();
  await request();
  const {id}=await request({action:'new',reason:'COD_NOT_READY',lang:'ta'});
  await request({action:'take',id});
  await request({action:'customer',id,text:'STOP'});
  await request({action:'operator',id,text:'hello'},409);
  await request({action:'resume',id},409);
  assert.equal((await request()).cases[0].status,'stopped');
});
test('only authenticated operators may import an AWB or poll the sandbox',async t=>{
  const {browser,options}=setup(t);
  const api=browser();
  const seen=[];
  options.makeClient=key=>({
    async ndr({awb}) {
      seen.push(key);
      return {data:[{awb:awb||'SYNC1',ndr_id:'N-'+(awb||'SYNC1'),reason_code:'ADDRESS_ISSUE',brand:'Example',customer:{phone:'0000000000'}}],next_page:null};
    },
    async shipment(awb){return {awb,opted_out:false};}
  });
  const auth={authorization:'Bearer test-only'};
  await api();
  await api({action:'import',awb:'IMPORT1'},400);
  assert.equal(seen.length,0);
  const {id}=await api({action:'import',awb:'IMPORT1'},200,auth);
  await api({action:'sync',page:1},200,auth);
  const data=await api(null,200,auth);
  assert.equal(data.cases.length,2);
  assert.equal(data.cases[1].id,id);
  assert.equal(data.scope,'ops');
  assert.ok(seen.every(key=>key==='sandbox-key'));
  await api({id,action:'take'},404);
  assert.ok(!JSON.stringify(data).includes('0000000000'));
});
