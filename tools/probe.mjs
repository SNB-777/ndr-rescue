// Live contract probe. Keep credentials and test state on this computer.
import {mkdirSync, readFileSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {client, ORIGIN, TmsError, nextDeliveryDay} from '../src/tms.mjs';

const dir = fileURLToPath(new URL('../.local/', import.meta.url));
const statePath = join(dir, 'probe-private.json');
const reportPath = join(dir, 'probe-report.json');
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {};
const report = {};
let stage = 'connection';
function save() {
  mkdirSync(dir, {recursive: true, mode: 0o700});
  writeFileSync(statePath, JSON.stringify(state), {mode: 0o600});
}
function schema(value, depth = 0) {
  if (value === null) return 'null';
  if (depth >= 5) return typeof value;
  if (Array.isArray(value)) return {count: value.length, sample: value.length ? schema(value[0], depth+1) : null};
  if (typeof value !== 'object') return typeof value;
  // Print structure only. Never include string values, auth fields or raw responses.
  return Object.fromEntries(Object.entries(value)
    .filter(([k]) => (k === 'line1' || /^[a-z][a-zA-Z_]{0,39}$/.test(k)) && !/key|token|secret/i.test(k))
    .map(([k,v]) => [k, schema(v, depth+1)]));
}
async function step(label, operation) {
  stage = label;
  const result = await operation();
  report[label] = schema(result);
  return result;
}
async function connect() {
  const options = {redirect: 'error', signal: AbortSignal.timeout(12000)};
  const docs = await fetch(ORIGIN, options);
  if (!docs.ok || !(await docs.text()).includes('/v1/sandbox/tenants')) throw new TmsError('unexpected_host');
  if (state.key) return;
  stage = 'tenant';
  if (state.started) throw new TmsError('tenant_status_unknown');
  state.started = true;
  save();
  // Never blindly retry account creation if the first response is lost.
  const response = await fetch(ORIGIN + '/v1/sandbox/tenants', {
    ...options, method: 'POST', signal: AbortSignal.timeout(15000),
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({name: 'ndr-pilot-' + crypto.randomUUID().slice(0,8)})
  });
  if (!response.ok) throw new TmsError('tenant_failed', response.status);
  const data = await response.json();
  state.key = data.api_key ?? data.key ?? data.tms_api_key ?? data.data?.api_key;
  if (!state.key) {
    state.unrecognizedTenant = data;
    save();
    throw new TmsError('tenant_schema');
  }
  save();
}
async function run() {
  await connect();
  const tms = client(state.key);
  await step('feed', () => tms.ndr({perPage: 2}));
  await step('pincode', () => tms.serviceability('560038'));
  if (!state.createId) {
    state.createId = crypto.randomUUID();
    state.changeId = crypto.randomUUID();
    save();
  }
  if (!state.awb) {
    const created = await step('created', () => tms.createNdr({
      reason_code: 'CUSTOMER_NOT_REACHABLE', language:'en', customer_name:'Sandbox Test'
    }, state.createId));
    state.awb = created?.awb ?? created?.ndr?.awb ?? created?.shipment?.awb ?? created?.data?.awb;
    if (!state.awb) throw new TmsError('missing_created_awb');
    save();
  }
  const awb = state.awb;
  const before = await step('before', () => tms.shipment(awb));
  const lookup = await step('lookup', () => tms.ndr({awb}));
  const rows = Array.isArray(lookup) ? lookup : [lookup?.items,lookup?.data,lookup?.events,lookup?.ndrs,
    lookup?.results,lookup?.ndr_events].find(Array.isArray) ?? [lookup?.ndr ?? lookup];
  if (!rows.some(row => row?.awb === awb) || (before?.awb && before.awb !== awb)) {
    throw new TmsError('cannot_verify_awb');
  }
  if (!state.done) {
    if (!state.booking) {
      state.booking = {date:nextDeliveryDay(), slot:'morning', note:'Synthetic sandbox check'};
      state.priorCount = before?.timeline?.length;
      save();
    }
    const book = () => tms.write(awb, 'reattempt', state.booking, state.changeId);
    await step('first',book);
    const firstRead = await step('afterFirst', () => tms.shipment(awb));
    state.afterFirst = firstRead?.timeline?.length;
    save();
    await step('repeat',book);
    state.done = true;
    save();
  }
  const after = await step('afterRepeat', () => tms.shipment(awb));
  report.matchesBooking = after?.next_attempt?.date === state.booking.date &&
    after?.next_attempt?.slot === state.booking.slot;
  const counts = [state.priorCount,state.afterFirst,after?.timeline?.length];
  report.timelineCounts = counts;
  report.singleEventObserved = counts.every(Number.isInteger)
    ? counts[0]+1 === counts[1] && counts[1] === counts[2] : null;
}
try {
  await run();
  report.completed = true;
} catch (error) {
  report.completed = false;
  report.failure = {stage, code: error instanceof TmsError ? error.message :
    (error?.cause?.code === 'ENOTFOUND' ? 'DNS_UNAVAILABLE' : 'local_or_network_error'),
    status: error instanceof TmsError ? error.status : 0};
  process.exitCode = 1;
}
mkdirSync(dir, {recursive:true, mode:0o700});
writeFileSync(reportPath, JSON.stringify(report,null,2));
console.log(report.completed ? 'Sandbox checks finished. Timeline event counts: ' + JSON.stringify(report.timelineCounts)
  : 'Stopped safely: ' + JSON.stringify(report.failure));
console.log('Schema-only report saved in .local/probe-report.json. Keep probe-private.json private.');
