import test from 'node:test';
import assert from 'node:assert/strict';
import {client, localGate, nextDeliveryDay, retryDelay, TmsError, ORIGIN} from '../src/tms.mjs';

function fixture(send) {
  let time = 0;
  const now = () => time;
  const wait = async ms => { time += ms; };
  const tms = client('offline-test', { send, now, wait, random:()=>0, gate:localGate(now,wait) });
  return { tms, now };
}
const json = value => Response.json(value);

test('Worker client refuses redirects without forwarding the sandbox credential', async () => {
  let requests=0;
  const {tms}=fixture(async (url,init)=>{
    requests++;
    assert.equal(new URL(url).origin,ORIGIN);
    assert.equal(init.redirect,'manual');
    return Response.redirect('https://example.invalid/other-host',307);
  });
  await assert.rejects(tms.ndr(),e=>e instanceof TmsError && e.status===307);
  assert.equal(requests,1);
});

test('lost write response reuses the same key and body, producing a single simulated booking', async () => {
  const bookings = new Map();
  const requests = [];
  const {tms} = fixture(async (url, options) => {
    assert.equal(url, ORIGIN + '/v1/shipments/TEST001/reattempt');
    const id = options.headers['Idempotency-Key'];
    requests.push([id, options.body]);
    if (!bookings.has(id)) {
      bookings.set(id, options.body);
      if (bookings.size === 1) throw new TypeError('response lost after successful write');
    }
    return json({ok:true});
  });
  await tms.write('TEST001','reattempt',{slot:'evening'},'first');
  assert.deepEqual(requests, [['first','{"slot":"evening"}'],['first','{"slot":"evening"}']]);
  assert.equal(bookings.size,1);
  await tms.write('TEST001','reattempt',{slot:'morning'},'replacement');
  assert.equal(bookings.size,2);
});

test('500 then 429 honors backoff and Retry-After', async () => {
  const times = [];
  const {tms, now} = fixture(async () => {
    times.push(now());
    if (times.length === 1) return new Response(null,{status:500});
    if (times.length === 2) return new Response(null,{status:429,headers:{'Retry-After':'3'}});
    return json({ok:true});
  });
  await tms.shipment('A');
  assert.deepEqual(times,[0,400,3400]);
  assert.equal(retryDelay('Thu, 01 Jan 1970 00:00:30 GMT',5000),25000);
});

test('long rate-limit pauses are surfaced instead of retried early',async () => {
  const {tms} = fixture(async () => new Response(null,{status:429,headers:{'Retry-After':'120'}}));
  await assert.rejects(tms.shipment('A'),{status:429,retryAfterMs:120000});
});

test('permanent rejection stops after one call and does not echo API error data', async () => {
  let calls = 0;
  const {tms} = fixture(async () => {
    calls++;
    return new Response('private-marker',{status:401});
  });
  await assert.rejects(tms.shipment('A'),e=> e instanceof TmsError && e.status===401 && !String(e).includes('private-marker'));
  assert.equal(calls,1);
});

test('persistent failures surface an uncertain write for reconciliation', async () => {
  let calls = 0;
  const {tms} = fixture(async () => { calls++; return new Response(null,{status:503}); });
  await assert.rejects(tms.write('A','rto',{reason:'refusal'},'one'),{message:'verify_write'});
  assert.equal(calls,4);
});

test('40 pages require 40 reads and stay within the 30/minute limit', async () => {
  const times=[];
  const {tms,now} = fixture(async (url,options) => {
    assert.equal(options.headers.Authorization,'Bearer offline-test');
    const params=new URL(url).searchParams;
    const page=Number(params.get('page'));
    assert.equal(params.get('per_page'),'50');
    times.push(now());
    return json({data:Array(50).fill(page),next_page:page===40 ? null : page+1});
  });
  let count=0;
  for await (const result of tms.pages()) count+=result.data.length;
  assert.equal(count,2000);
  assert.equal(times.length,40);
  assert.equal(times[29],0);
  assert.equal(times[30],60000);
});

test('looping pagination fails closed',async () => {
  const {tms}=fixture(async () => json({data:[],next_page:1}));
  const pages=tms.pages();
  await pages.next();
  await assert.rejects(pages.next(),{message:'invalid_cursor'});
});

test('a separate key has an independent quota', async () => {
  let now=0;
  const gate=()=>localGate(()=>now,async ms=>{now+=ms;});
  const first=gate(),second=gate();
  await Promise.all(Array.from({length:30},()=>first.acquire()));
  await second.acquire();
  assert.equal(now,0);
  await first.acquire();
  assert.equal(now,60000);
});

test('reject invalid inputs without sending requests',async () => {
  let calls=0;
  const {tms}=fixture(async()=>{calls++;return json({});});
  assert.throws(()=>tms.serviceability('12345'),/bad_pin/);
  assert.throws(()=>tms.shipment('../x'),/bad_awb/);
  assert.throws(()=>tms.write('TEST','refund',{},'id'),/bad_action/);
  await assert.rejects(tms.write('TEST','opt-out',{}),/missing_operation/);
  assert.equal(calls,0);
});

test('probe uses IST, skipping Sunday at the Friday/Saturday UTC boundary',()=>{
  assert.equal(nextDeliveryDay(Date.parse('2026-12-25T18:29:59Z')),'2026-12-26');
  assert.equal(nextDeliveryDay(Date.parse('2026-12-25T18:30:00Z')),'2026-12-28');
});
