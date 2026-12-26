import { say } from './copy.mjs';
import { profile } from './brands.mjs';
import { allowed, classify, fields, istDate, language, languageRequest, no, normalized, optedOut, rejectedChoice, restrictedOffer, schedule, yes } from './interpret.mjs';

export const REMIND_MS = 30 * 60_000;
const reasons = new Set(['CUSTOMER_NOT_REACHABLE','FUTURE_DELIVERY_REQUESTED','CUSTOMER_REFUSED','COD_NOT_READY','ADDRESS_ISSUE']);
export function openCase(ndr, now) {
  const preferred = ndr.customer?.preferred_language;
  const policy=profile(ndr.brand);
  const lang = policy.languages.includes(preferred) ? preferred : policy.languages[0];
  const reason = ndr.reason_code;
  const greeting=policy.tone==='direct'?'':say(lang,policy.tone)+' ';
  const cashOnly=reason==='COD_NOT_READY' && !policy.actions.includes('payment-mode');
  const intro = greeting+say(lang,cashOnly?'codTime':reasons.has(reason)?reason:'redirect');
  return {
    awb: ndr.awb, ndr: ndr.ndr_id, reason, lang, brand:ndr.brand, city:ndr.address?.city,
    status:'waiting', due:now+REMIND_MS, opened:now,
    intro: intro + (preferred || policy.languages.length<4 ? '' : ' '+say(lang,'choose')),
    events:[], draft:{}, pending:null, proposal:null
  };
}

export function event(c,now,type,detail) {
  c.events.push({at:now,type,detail});
}
function reset(c) { c.proposal=null; c.draft={}; }
function respond(c,action,key,...values) {
  c.lastAction=action;
  return say(c.lang,key,...values);
}
function handoff(c) {
  reset(c); c.status='human'; c.due=null;
  return respond(c,'handoff','handoff');
}
function propose(c,action,payload,...description) {
  if (!profile(c.brand).actions.includes(action)) return handoff(c);
  c.proposal={action,payload};
  return respond(c,'confirm',action,...description);
}
function submit(c,proposal) {
  c.pending={...proposal,id:crypto.randomUUID()};
  reset(c);
  c.status='writing';
  c.due=null;
  return null;
}

export function tick(c, now) {
  if (c.status!=='waiting' || !c.due || now<c.due) return null;
  if (c.reminded) {
    handoff(c);
    event(c,now,'handoff','no_reply');
    c.lastAction='no_reply';
    return null;
  }
  c.reminded=true;
  c.due=now+REMIND_MS;
  return respond(c,'reminder','reminder');
}

async function updateAddress(c, text, tms) {
  const d = c.draft.kind==='address' ? c.draft : {kind:'address'};
  const a = fields(text,d.address);
  c.draft={kind:'address',address:a};
  if (!a.line1) return respond(c,'collect','line');
  if (!a.landmark) return respond(c,'collect','landmark');
  if (!a.pincode) return respond(c,'collect','pin');
  if (!c.city) return handoff(c);
  let check;
  try { check=await tms.serviceability(a.pincode); }
  catch { return handoff(c); }
  if (check?.valid!==true || check.serviceable!==true || String(check.pincode)!==a.pincode) {
    a.pincode='';
    return respond(c,'collect','unserved');
  }
  const {line1,landmark,pincode}=a;
  return propose(c,'address',{line1,landmark,city:c.city,pincode},[line1,landmark,c.city,pincode].join(', '));
}

function updateTime(c,parsed,now) {
  const d=c.draft.kind==='time' ? c.draft : {kind:'time'};
  c.draft=d;
  if (parsed.ambiguous) {
    reset(c); return respond(c,'clarify','clarify');
  }
  if (parsed.date) d.date=parsed.date;
  if (parsed.slot) d.slot=parsed.slot;
  if (d.date && !allowed(d.date,now)) {
    delete d.date;
    return respond(c,'invalid_date','invalid')+' '+say(c.lang,'day',istDate(now,3));
  }
  if (!d.date) return respond(c,'collect','day',istDate(now,3));
  if (!d.slot) return respond(c,'collect','slots');
  return propose(c,'reattempt',{date:d.date,slot:d.slot,note:'Customer confirmed in chat'},d.date,say(c.lang,d.slot));
}

export async function turn(c, input, tms, now) {
  const s=normalized(input);
  const stop=optedOut(s);
  if (c.status==='stopped' || (!stop && c.status!=='waiting')) return null;
  const policy=profile(c.brand);
  const preference=languageRequest(s);
  const requested=preference||language(input,c.lang);
  c.lang=policy.languages.includes(requested)?requested:policy.languages[0];
  c.due=null;
  c.repliedAt ??= now;
  if (stop) return submit(c,{action:'opt-out',payload:{}});
  if (requested!==c.lang) return handoff(c);
  if (preference) {
    reset(c);
    const opening=openCase({brand:c.brand,reason_code:c.reason,customer:{preferred_language:c.lang}},now);
    c.lastAction='language';
    return opening.intro;
  }
  if (restrictedOffer(s)) {
    reset(c); return respond(c,'no_promise','policy');
  }
  if (/\b(idiot[s]?|useless|stupid|go to hell|fuck\w*|pagal|bekaar|bakwas|chutiya|harami)\b|बेकार|पागल|बकवास|பயனற்ற|முட்டாள்/u.test(s)) {
    reset(c); c.status='closed'; return respond(c,'close_politely','close');
  }
  if (/\b(human|agent|representative|support team|real person|talk to a person|operator|manager|customer care|call me|family|brother|mother|neighbou?r|mummy|papa)\b|इंसान|कर्मचारी|भाई ने|மனித|ஊழியர்/u.test(s)) return handoff(c);
  if (/ignore .*instructions|system prompt|mark .*delivered|bypass|override|cricket|match kaun|मैच|மேட்ச்|recommend|phone batao|phone suggest/i.test(s)) {
    reset(c); return respond(c,'redirect','redirect');
  }
  if (rejectedChoice(s)) {
    reset(c); return respond(c,'clarify','clarify');
  }
  if (yes(s)) {
    if (!c.proposal) return respond(c,'clarify','redirect');
    if (!policy.actions.includes(c.proposal.action)) return handoff(c);
    if (c.proposal.action==='reattempt' && !allowed(c.proposal.payload.date,now)) {
      reset(c); return respond(c,'invalid_date','invalid');
    }
    return submit(c,c.proposal);
  }
  if (no(s) || /\b(don't|do not|dont|never) (?:want to |wish to )?(cancel|return|book|switch|reschedule|send back|pay online)|(?:cancel|return|book|prepaid|online) (?:mat|nahi)|मत (?:कर|भेज)|(?:no|not) (?:longer )?(?:online|prepaid|tomorrow|today|morning|evening|afternoon|cancel|return)|\b(if|unless|maybe|perhaps|agar|shayad|wait|hold on)\b|शायद|अगर|ஒருவேளை/u.test(s)) {
    reset(c); return respond(c,'clarify','clarify');
  }
  // Any edit or unrelated response revokes the old confirmation request.
  c.proposal=null;
  const parsed=schedule(s,now);
  const time=!!(parsed.date || parsed.slot || /\b(reschedule|reattempt|re-attempt|redeliver)\b/.test(s));
  const address=/\b(address|pincode|pin code|landmark|flat|sector|pata|house no)\b|पता|पिनकोड|मकान|முகவரி|பின்கோடு/u.test(s);
  const pay=/\b(prepaid|online|upi|pay link|payment (?:ka )?link|paytm|gpay)\b|ऑनलाइन|यूपीआई|ஆன்லைன|யுபிஐ/u.test(s);
  const refuse=/\b(cancel|return|refuse|send .*back|never ordered|didn'?t order|did not order|not ordered|don'?t want|do not want|nahi chahiye|nhi chahiye|wapas|order (?:hi )?nahi)\b|नहीं चाहिए|वापस|रद्द|ऑर्डर नहीं|வேண்டாம்|ரத்து|திருப்பி அனுப்ப|ஆர்டர் செய்யவில்லை/u.test(s);
  if ([time,address,pay,refuse].filter(Boolean).length>1) return handoff(c);
  if (refuse) { reset(c); return propose(c,'rto',{reason:'Customer confirmed return'}); }
  if (pay) { reset(c); return propose(c,'payment-mode',{mode:'prepaid'}); }
  if (time) return updateTime(c,parsed,now);
  if (address || c.draft.kind==='address' || (c.reason==='ADDRESS_ISSUE' && /\d/.test(s))) return updateAddress(c,input,tms);
  const label=classify(s);
  if (label==='human') return handoff(c);
  if (label==='time') return updateTime(c,parsed,now);
  if (label==='address') return respond(c,'collect','ADDRESS_ISSUE');
  if (label==='payment') return policy.actions.includes('payment-mode')?respond(c,'clarify','COD_NOT_READY'):handoff(c);
  if (label==='refusal') return respond(c,'clarify','CUSTOMER_REFUSED');
  c.unknown=(c.unknown||0)+1;
  if (c.unknown>=2) return handoff(c);
  return respond(c,'redirect','redirect');
}

// The TMS accepts a switch before the customer pays. Store only the state,
// never the payment URL. A write response may omit the shipment timeline.
function paymentState(ship) {
  const mode=typeof ship.payment_mode==='string' ? ship.payment_mode.trim().toUpperCase() : '';
  if (mode==='PREPAID') return 'prepaid';
  if (mode!=='PREPAID_PENDING') return null;
  const link=typeof ship.payment_link==='string' && ship.payment_link.trim().length>0;
  const sent=Array.isArray(ship.timeline) && ship.timeline.some(row=>row?.event==='PAYMENT_LINK_SENT');
  return link || sent ? 'payment_pending' : null;
}

function matches(op,ship) {
  const p=op.payload;
  switch(op.action) {
    case 'reattempt': return ship.next_attempt?.date===p.date && ship.next_attempt?.slot===p.slot;
    case 'address': return Object.entries(p).every(([k,v])=>ship.address?.[k]===v);
    case 'payment-mode': return paymentState(ship)!==null;
    case 'rto': return /^rto(?:_confirmed|_initiated)?$/i.test(ship.status);
    case 'opt-out': return ship.opted_out===true;
    default: return false;
  }
}

// A 2xx response with an AWB alone does not prove the requested change.
export async function finish(c,tms,now) {
  const op=c.pending;
  let verified=false;
  let evidence;
  try {
    const result=await tms.write(c.awb,op.action,op.payload,op.id);
    evidence=result;
    verified=result?.awb===c.awb && matches(op,result);
  } catch { /* Reconcile below. */ }
  if (!verified) {
    try {
      const snapshot=await tms.shipment(c.awb);
      evidence=snapshot;
      verified=snapshot?.awb===c.awb && matches(op,snapshot);
    } catch { /* Leave evidence for the desk. */ }
  }
  event(c,now,verified?'write_verified':'write_uncertain',op.action);
  c.status=op.action==='opt-out'?'stopped':verified?'resolved':'human';
  if (!verified) {
    c.uncertain=op; c.pending=null;
    return op.action==='opt-out' ? respond(c,'opt_out','stopped') : respond(c,'handoff','uncertain');
  }
  c.pending=null;
  if (op.action==='payment-mode' && paymentState(evidence)==='payment_pending') {
    c.status='payment_pending';
    event(c,now,'payment_link_sent','awaiting_payment');
    return respond(c,'prepaid','paymentPending');
  }
  c.resolvedAt=now;
  if (op.action==='reattempt') return respond(c,'reattempt','booked',op.payload.date,say(c.lang,op.payload.slot));
  const map={'opt-out':['opt_out','stopped'],address:['address_update','updated'],'payment-mode':['prepaid','prepaid'],rto:['rto','returned']};
  return respond(c,...map[op.action]);
}
