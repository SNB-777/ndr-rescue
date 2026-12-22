// Read-only diagnostic. Never print a full shipment, the payment URL or free-text details.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {client,ORIGIN} from '../src/tms.mjs';
const isolated=process.argv.includes('--isolated');
const dir=fileURLToPath(new URL(isolated?'../.local/isolated/':'../.local/',import.meta.url));
const load=file=>JSON.parse(readFileSync(dir+file,'utf8'));
const label=value=>typeof value==='string' && /^[A-Za-z_ .-]{1,48}$/.test(value) ? value : typeof value;
try {
  const state=load('live-check-private.json');
  const {key}=isolated ? state : load('probe-private.json');
  const {awb}=state.runs.prepaid;
  const tms=client(key,{send:(url,options)=>{
    if (options.method!=='GET'||!url.startsWith(ORIGIN+'/v1/shipments/')) throw new Error('read_only');
    return fetch(url,options);
  }});
  const shipment=await tms.shipment(awb);
  if (shipment.awb!==awb) throw new Error('mismatch');
  const result={payment_mode:label(shipment.payment_mode),status:label(shipment.status),
    payment_link_present:!!shipment.payment_link,
    events:shipment.timeline.map(item=>label(item.event))};
  writeFileSync(dir+'prepaid-schema.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
} catch { console.error('Read-only check unavailable.'); process.exitCode=1; }
