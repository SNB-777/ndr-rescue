import test from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';

test('isolated checker runs pending prepaid before STOP with a shared phone and reuses its tenant',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ndr-sandbox-'));
  const before=[...process.argv];
  t.after(()=>{
    process.argv=before;
    rmSync(dir,{recursive:true,force:true});
  });
  for(const name of ['tools','src','migrations']) cpSync(new URL('../'+name,import.meta.url),join(dir,name),{recursive:true});
  const shipments=new Map();
  t.mock.method(console,'log',()=>{});
  let tenants=0;
  const actions=[];
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    const {pathname,searchParams}=new URL(url);
    const input=opts.body && JSON.parse(opts.body);
    if(pathname==='/') return new Response('/v1/sandbox/tenants');
    if(pathname==='/v1/sandbox/tenants') {tenants++;return Response.json({api_key:'fixture'});}
    if(pathname==='/v1/sandbox/ndr') {
      const awb='TEST'+shipments.size;
      const shipment={awb,ndr_id:awb,reason_code:input.reason_code,status:'NDR',payment_mode:'COD',
        address:{pincode:'411021',city:'Pune'},customer:{phone:'0000000000',preferred_language:input.language},
        timeline:[{event:'DELIVERY_FAILED'}]};
      shipments.set(awb,shipment);
      return Response.json(shipment);
    }
    if(pathname==='/v1/ndr') return Response.json({data:[shipments.get(searchParams.get('awb'))]});
    if(pathname.startsWith('/v1/pincodes/')) return Response.json({valid:true,serviceable:true,pincode:'411021'});
    const [,,,awb,action]=pathname.split('/');
    const ship=shipments.get(awb);
    if(action){
      actions.push(action);
      if(action==='payment-mode') Object.assign(ship,{payment_link:'https://example.invalid/fixture',payment_mode:'PREPAID_PENDING'});
      if(action==='reattempt') ship.next_attempt=input;
      if(action==='address') ship.address=input;
      if(action==='rto') ship.status='RTO_CONFIRMED';
      if(action==='opt-out') ship.opted_out=true;
      ship.timeline.push({event:action==='payment-mode'?'PAYMENT_LINK_SENT':action});
    }
    return Response.json(ship);
  });
  process.argv=[...before,'--isolated'];
  const script=pathToFileURL(join(dir,'tools/check-eval.mjs')).href;
  await import(script);
  await import(script+'?cached');
  assert.equal(tenants,1);
  assert.deepEqual(actions,['reattempt','payment-mode','rto','address','opt-out']);
  const report=JSON.parse(readFileSync(join(dir,'.local/isolated/live-check-report.json'),'utf8'));
  assert.equal(Object.values(report).filter(r=>r.verified).length,5);
  assert.equal(report.prepaid.paymentPending,true);
});
