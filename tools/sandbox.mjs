import {ORIGIN,TmsError} from '../src/tms.mjs';

export async function ensureSandbox(state,save) {
  const options = {redirect: 'error', signal: AbortSignal.timeout(12000)};
  const docs = await fetch(ORIGIN, options);
  if (!docs.ok || !(await docs.text()).includes('/v1/sandbox/tenants')) throw new TmsError('unexpected_host');
  if (state.key) return;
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
