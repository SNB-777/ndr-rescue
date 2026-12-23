import {openCase, event, turn, tick, finish} from './agent.mjs';
import {identity, repository, sharedGate, Conflict} from './store.mjs';
import {client} from './tms.mjs';
import {normalized, optedOut} from './interpret.mjs';

export class Problem extends Error {
  constructor(status,code) { super(code); this.status=status; }
}
const replies = text => text ? [{text}] : [];
function recordReply(c,at,reply) {
  if (reply) event(c,at,'agent',reply);
  return {messages:replies(reply)};
}

export function service(env, {clock=Date.now,scope='eval',makeClient=(key,tenant)=>client(key,{gate:sharedGate(env.DB,tenant,clock)})}={}) {
  const store=repository(env.DB,env.CASE_SECRET);

  async function start({awb,tms_api_key:key}) {
    if (typeof awb!=='string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(awb) ||
        typeof key!=='string' || !/^[!-~]{1,512}$/.test(key)) throw new Problem(400,'invalid_shipment_or_key');
    const tenant=await identity('tenant',key);
    const tms=makeClient(key,tenant);
    const feed=await tms.ndr({awb});
    const ndr=feed?.data?.find(row=>row.awb===awb && row.ndr_id);
    if (!ndr) throw new Problem(404,'open_ndr_not_found');
    return openReport(ndr,key,tenant,tms);
  }

  async function openReport(ndr,key,tenant,tms) {
    const awb=ndr.awb;
    const phone=String(ndr.customer?.phone||'').replace(/\D/g,'');
    const contact=await identity(key,phone||awb);
    const ndrKey=await identity(tenant,ndr.ndr_id);
    const suppressed=await store.blocked(contact);
    const shipment=suppressed ? null : await tms.shipment(awb);
    if (!suppressed && shipment?.awb!==awb) throw new Problem(502,'shipment_mismatch');
    const now=clock();
    const c={...openCase(ndr,now),id:crypto.randomUUID(),key,tenant,contact,ndrKey,scope,
      attempt:ndr.attempt_no,amount:ndr.cod_amount,remark:ndr.courier_remark,
      alias:scope==='practice'?ndr.customer?.name:undefined};
    event(c,now,'ndr_received',c.reason);
    if (suppressed || shipment?.opted_out) {
      await store.suppress(contact,now);
      c.status='stopped'; c.intro=null; c.due=null;
    } else recordReply(c,now,c.intro);
    const actual=await store.create(c);
    if((actual.scope??'eval')!==scope) throw new Problem(409,'case_in_another_channel');
    return {conversation_id:actual.id,messages:replies(actual.status==='waiting' && !suppressed && !shipment?.opted_out ? actual.intro : null)};
  }

  async function complete(c,tms) {
    if (c.pending.action!=='opt-out' && await store.blocked(c.contact)) {
      c.status='stopped'; c.pending=null; c.due=null;
      await store.save(c);
      return {messages:[]};
    }
    const text=await finish(c,tms,clock());
    c.due=null;
    const hidden=c.status!=='stopped' && await store.blocked(c.contact);
    const result=recordReply(c,clock(),hidden ? null : text);
    await store.save(c);
    return result;
  }

  async function update(id, text, scheduled, snapshot) {
    const c=snapshot??await store.get(id);
    if (!c) throw new Problem(404,'conversation_not_found');
    if (!scheduled && (c.scope??'eval')!==scope) throw new Problem(404,'conversation_not_found');
    const now=clock();
    if (scheduled && (!c.due || c.due>now)) return {messages:[]};
    // Never send simulation credentials or operations to the real transport service.
    const tms=scheduled && c.scope==='practice' ? null : makeClient(c.key,c.tenant);
    const stop=!scheduled && optedOut(normalized(text));
    if (c.status==='stopped') return {messages:[]};
    if (c.status==='writing' && !stop) {
      if (c.due>now) throw new Problem(409,'write_in_progress');
      if (!tms) {
        c.status='human'; c.due=null; c.uncertain=c.pending; c.pending=null;
        event(c,now,'handoff','simulation_interrupted');
        await store.save(c); return {messages:[]};
      }
      // Crash recovery reuses the exact journaled operation, even across processes.
      c.due=now+180000;
      event(c,now,'resume',c.pending.action);
      await store.save(c);
      return complete(c,tms);
    }
    if (!stop && await store.blocked(c.contact)) {
      c.status='stopped'; c.due=null; c.proposal=null;
      await store.save(c);
      return {messages:[]};
    }
    if (!stop && !scheduled && c.status==='human') {
      event(c,now,'customer',text);
      await store.save(c);
      return {messages:[]};
    }
    if (!stop && !scheduled && c.status!=='waiting') return {messages:[]};
    if (!scheduled) event(c,now,'customer',text);
    const reply=scheduled ? tick(c,now) : await turn(c,text,tms,now);
    if (c.pending) {
      if (c.pending.action==='opt-out') await store.suppress(c.contact,now);
      event(c,now,'write_requested',c.pending.action);
      c.due=now+180000;
      await store.save(c); // No write can be dispatched until version and payload are durable.
      return complete(c,tms);
    }
    const result=recordReply(c,now,reply);
    await store.save(c);
    return result;
  }
  return {
    start,
    async poll() {
      const key=env.TMS_API_KEY;
      if(scope!=='ops'||env.ENABLE_POLL!=='true'||!key||!env.OPS_TOKEN) return;
      const tenant=await identity('tenant',key);
      const db=env.DB;
      await db.prepare('INSERT OR IGNORE INTO feed_cursor(tenant) VALUES(?)').bind(tenant).run();
      const {page,revision}=await db.prepare('SELECT page,revision FROM feed_cursor WHERE tenant=?').bind(tenant).first();
      const tms=makeClient(key,tenant);
      const feed=await tms.ndr({page,perPage:3});
      if(!Array.isArray(feed?.data)) throw new Problem(502,'invalid_feed');
      for(const row of feed.data.slice(0,3)) {
        if(!row?.ndr_id||typeof row.awb!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(row.awb)) continue;
        const existing=await db.prepare('SELECT id FROM cases WHERE tenant=? AND ndr_key=?')
          .bind(tenant,await identity(tenant,row.ndr_id)).first();
        if(!existing) await openReport(row,key,tenant,tms);
      }
      // Revisit the head after each pass. Failed pages stay eligible for retry.
      const next=Number(feed.next_page);
      await db.prepare('UPDATE feed_cursor SET page=?,revision=revision+1 WHERE tenant=? AND revision=?')
        .bind(Number.isSafeInteger(next)&&next>page?next:1,tenant,revision).run();
    },
    async message(id,{text}) {
      if(typeof text!=='string' || !text.trim() || text.length>1200) throw new Problem(400,'invalid_text');
      try { return await update(id,text.trim(),false); }
      catch(e) {
        if (e instanceof Conflict && optedOut(normalized(text))) return update(id,text.trim(),false);
        throw e;
      }
    },
    async sweep() {
      for(const c of await store.due(clock())) {
        try { await update(c.id,null,true,c); }
        catch(e) { if (!(e instanceof Conflict)) throw e; }
      }
    }
  };
}
