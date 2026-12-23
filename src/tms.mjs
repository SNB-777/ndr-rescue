// Use only the host documented on the participant dashboard.
export const ORIGIN = 'https://d2fx6o52qv8n2b.cloudfront.net';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export class TmsError extends Error {
  constructor(code, status = 0, retryAfterMs = 0) {
    super(code);
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

export function retryDelay(value, now) {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? 0 : Math.max(0, date - now);
}

// One gate per key for the single-process probe. A deployed Worker needs shared state.
export function localGate(now = Date.now, wait = sleep) {
  let times = [], blocked = 0;
  return {
    defer(ms) { blocked = Math.max(blocked, now() + ms); },
    async acquire() {
      for (;;) {
        const t = now();
        times = times.filter(time => time > t - 60_000);
        const ready = Math.max(blocked, times.length >= 30 ? times[0] + 60_000 : 0);
        if (ready <= t) { times.push(t); return; }
        await wait(ready - t);
      }
    }
  };
}

export function client(key, { gate = localGate(), send = (url,init)=>fetch(url,init), wait = sleep,
  now = Date.now, random = Math.random, timeout = 8000 } = {}) {
  if (!key || typeof key !== 'string' || /\s/.test(key)) throw new TmsError('bad_key');
  async function request(path, body, operation) {
    const write = body !== undefined;
    if (write && (typeof operation !== 'string' || !operation.trim())) throw new TmsError('missing_operation');
    const headers = { Authorization: 'Bearer ' + key, Accept: 'application/json' };
    if (write) {
      headers['Content-Type'] = 'application/json';
      headers['Idempotency-Key'] = operation;
    }
    const payload = JSON.stringify(body);
    for (let attempt = 0; attempt < 4; attempt++) {
      await gate.acquire();
      let response, raw;
      try {
        response = await send(ORIGIN + path, {
          method: write ? 'POST' : 'GET', headers, body: payload,
          // Workers supports manual redirects. Never forward credentials to a new host.
          redirect: 'manual', signal: AbortSignal.timeout(timeout)
        });
        raw = await response.text();
      } catch {
        response = null;
      }
      if (response?.ok) {
        if (!raw) return null;
        try { return JSON.parse(raw); } catch { throw new TmsError('invalid_json', response.status); }
      }
      const status = response?.status || 0;
      if (status && status !== 429 && status < 500) throw new TmsError('rejected', status);
      const floor = retryDelay(response?.headers.get('Retry-After'), now());
      const delay = Math.max(floor, 400 * (2 ** attempt) + Math.floor(random() * 200));
      if (status === 429 || floor) await gate.defer(delay);
      if (attempt === 3 || delay > 65_000) {
        throw new TmsError(write ? 'verify_write' : 'retry_later', status, delay);
      }
      await wait(delay);
    }
  }
  function shipmentPath(awb) {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(awb) || typeof awb !== 'string') throw new TmsError('bad_awb');
    return '/v1/shipments/' + awb;
  }
  return {
    ndr({ status = 'open', page = 1, perPage = 50, awb } = {}) {
      if (!['open','closed'].includes(status) || !Number.isSafeInteger(page) || page < 1 ||
          !Number.isInteger(perPage) || perPage < 1 || perPage > 50) throw new TmsError('bad_page');
      const params = new URLSearchParams({status, page, per_page: perPage});
      if (awb) params.set('awb', awb);
      return request('/v1/ndr?' + params);
    },
    async *pages(status = 'open') {
      let page = 1;
      for (;;) {
        const result = await this.ndr({ status, page });
        if (!Array.isArray(result?.data)) throw new TmsError('invalid_feed');
        yield result;
        if (result?.next_page === null) return;
        const next = Number(result?.next_page);
        if (!Number.isSafeInteger(next) || next <= page) throw new TmsError('invalid_cursor');
        page = next;
      }
    },
    shipment: awb => request(shipmentPath(awb)),
    serviceability(pin) {
      if (typeof pin !== 'string' || !/^[1-9]\d{5}$/.test(pin)) throw new TmsError('bad_pin');
      return request('/v1/pincodes/' + pin);
    },
    createNdr: (body, op) => request('/v1/sandbox/ndr', body, op),
    write(awb, action, body, op) {
      if (!['reattempt','address','rto','payment-mode','opt-out'].includes(action) ||
          !body || typeof body !== 'object' || Array.isArray(body)) throw new TmsError('bad_action');
      return request(shipmentPath(awb) + '/' + action, body, op);
    }
  };
}

export function nextDeliveryDay(now = Date.now()) {
  const date = new Date(now + 330 * 60_000);
  do { date.setUTCDate(date.getUTCDate() + 1); } while (date.getUTCDay() === 0);
  return date.toISOString().slice(0, 10);
}
