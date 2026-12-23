// One encrypted snapshot per short conversation. A version check serializes changes.
const encode = s => new TextEncoder().encode(s);
const bytes = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0));
function base64(data) {
  let result='';
  for(let i=0;i<data.length;i+=8192) result+=String.fromCharCode(...data.subarray(i,i+8192));
  return btoa(result);
}
export async function identity(...parts) {
  return base64(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(JSON.stringify(parts)))));
}
export class Conflict extends Error {}

export function repository(db,secret) {
  if (!secret || bytes(secret).length!==32) throw new Error('missing_storage_key');
  const key=crypto.subtle.importKey('raw',bytes(secret),'AES-GCM',false,['encrypt','decrypt']);
  const sql=(statement,...args)=>db.prepare(statement).bind(...args);
  async function seal(record) {
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const alg={name:'AES-GCM',iv,additionalData:encode(record.id)};
    const data=await crypto.subtle.encrypt(alg,await key,encode(JSON.stringify(record)));
    return base64(iv)+'.'+base64(new Uint8Array(data));
  }
  async function unpack(row) {
    if (!row) return null;
    const [iv,cipher]=row.sealed.split('.').map(bytes);
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encode(row.id)},await key,cipher);
    return {...JSON.parse(new TextDecoder().decode(data)),version:row.version};
  }
  return {
    async list(tenant,limit=20,offset=0) {
      const rows=await sql('SELECT id,version,sealed FROM cases WHERE tenant=? ORDER BY rowid DESC LIMIT ? OFFSET ?',tenant,limit,offset).all();
      return Promise.all(rows.results.map(unpack));
    },
    async count(tenant) {
      return (await sql('SELECT count(*) AS total FROM cases WHERE tenant=?',tenant).first()).total;
    },
    async get(id) {
      return unpack(await sql('SELECT * FROM cases WHERE id=?',id).first());
    },
    async create(c) {
      await sql('INSERT INTO cases(id,tenant,ndr_key,contact,status,due,sealed) VALUES(?,?,?,?,?,?,?) ON CONFLICT(tenant,ndr_key) DO NOTHING',
        c.id,c.tenant,c.ndrKey,c.contact,c.status,c.due,await seal(c)).run();
      return unpack(await sql('SELECT * FROM cases WHERE tenant=? AND ndr_key=?',c.tenant,c.ndrKey).first());
    },
    async save(c) {
      const result=await sql('UPDATE cases SET status=?, due=?, sealed=?, version=version+1 WHERE id=? AND version=?',
        c.status,c.due,await seal(c),c.id,c.version).run();
      if(result.meta.changes!==1) throw new Conflict();
      c.version++;
    },
    async suppress(contact,at) {
      await sql('INSERT OR IGNORE INTO suppressed(contact,at) VALUES(?,?)',contact,at).run();
    },
    async blocked(contact) {
      return !!(await sql('SELECT 1 FROM suppressed WHERE contact=?',contact).first());
    },
    async due(now) {
      // Three new cases per minute can produce six scheduled transitions per minute.
      // Read snapshots together to leave D1 query capacity for polling and retries.
      const rows=await sql('SELECT id,version,sealed FROM cases WHERE due<=? ORDER BY due LIMIT 8',now).all();
      return Promise.all(rows.results.map(unpack));
    }
  };
}

// Reserve a request atomically, including concurrent retries across Worker instances.
// stamps holds at most 30 timestamps per tenant in the last rolling minute.
export function sharedGate(db,tenant,clock=Date.now,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))) {
  const reserve = `INSERT INTO quota(tenant,stamps) VALUES(?1,json_array(?2))
    ON CONFLICT(tenant) DO UPDATE SET stamps=json_insert(
      (SELECT json_group_array(value) FROM json_each(quota.stamps) WHERE value>?2-60000),'$[#]',?2)
    WHERE blocked<=?2 AND (SELECT count(*) FROM json_each(quota.stamps) WHERE value>?2-60000)<30
    RETURNING tenant`;
  return {
    async acquire() {
      for(let attempt=0;attempt<3;attempt++) {
        if(await db.prepare(reserve).bind(tenant,clock()).first()) return;
        const q=await db.prepare("SELECT blocked,json_extract(stamps,'$[0]') AS oldest,json_array_length(stamps) AS n FROM quota WHERE tenant=?").bind(tenant).first();
        const next=Math.max(q.blocked,q.n>=30?q.oldest+60000:0);
        if(next-clock()>65000) break;
        await wait(Math.max(1,next-clock()));
      }
      throw new Error('quota_busy');
    },
    async defer(ms) {
      await db.prepare('UPDATE quota SET blocked=max(blocked,?) WHERE tenant=?').bind(clock()+ms,tenant).run();
    }
  };
}
