import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from '../tools/local-db.mjs';
import {service} from '../src/service.mjs';
import {identity,repository} from '../src/store.mjs';

test('operator polling retries partial pages, skips duplicates and respects opt-outs',async t=>{
  const env={DB:database(),CASE_SECRET:btoa('x'.repeat(32)),OPS_TOKEN:'op',TMS_API_KEY:'pilot'};
  t.after(()=>env.DB.close());
  const pages=[], reads=[];
  const row=awb=>({awb,ndr_id:'ndr-'+awb,reason_code:'CUSTOMER_NOT_REACHABLE',
    customer:{preferred_language:'en'},address:{city:'Pune'}});
  const makeClient=()=>({
    async ndr({page}) {
      pages.push(page);
      return page===1?{data:[row('one'),row('two')],next_page:2}:{data:[row('two')],next_page:null};
    },
    async shipment(awb){
      reads.push(awb);
      if(reads.length===2) throw new Error('transient');
      return {awb,opted_out:awb==='two'};
    }
  });
  const app=service(env,{scope:'ops',makeClient});
  await app.poll();
  env.ENABLE_POLL='true';
  await service(env,{makeClient}).poll();
  assert.deepEqual(pages,[]);
  await assert.rejects(app.poll(),/transient/);
  await app.poll();
  await app.poll();
  await app.poll();
  assert.deepEqual(pages,[1,1,2,1]);
  assert.deepEqual(reads,['one','two','two']);
  const rows=await repository(env.DB,env.CASE_SECRET).list(await identity('tenant','pilot'));
  assert.equal(rows.length,2);
  assert.ok(rows.every(c=>c.scope==='ops'));
  assert.equal(rows.find(c=>c.awb==='two').status,'stopped');
  assert.equal(rows.flatMap(c=>c.events).filter(e=>e.type==='agent').length,1);
});
