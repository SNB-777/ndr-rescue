// Local interpretation. No customer text leaves the service for inference.
export function languageRequest(s){
  // A standalone preference, never a substring of a delivery instruction.
  const m=s.match(/^(?:please )?(?:(?:speak|reply|talk|chat|continue) (?:in )?)?(english|hinglish|hindi|हिंदी|हिन्दी|tamil|தமிழ்|தமிழில்)(?: (?:please|mein|me|में|बोलिए|பேசுங்கள்))*[.!?।]*$/u);
  if(!m)return null;
  return ({english:'en',hinglish:'hinglish',hindi:'hi','हिंदी':'hi','हिन्दी':'hi'})[m[1]]||'ta';
}
export function language(text, current) {
  if (/\b(naalaiku|naalaikku|naalai|inniku|kaalai|madhiyam|maalai|seri)\b/i.test(text)) return 'ta';
  if (/[\u0b80-\u0bff]/u.test(text)) return 'ta';
  if (/[\u0900-\u097f]/u.test(text)) return 'hi';
  if (/\b(haan|han|ji|sahi|hai|ghar|mera|maine|nahi|nhi|kal|aaj|parso[n]?|subah|savere|sawere|shaam|dopahar|chahiye|bhai|bhej\w*|karo|pehle|galat|kam|pagal|kyun|band|do toh|toh|kya|mat|abhi|paas|kaun|achha|batao|lunga|wapas|tum|aana)\b/i.test(text)) return 'hinglish';
  if (/\b(please|can you|my|your|tomorrow|today|want|sorry|need|give me|help|thanks|i was|yes|morning|afternoon|evening|return|send me)\b/i.test(text)) return 'en';
  return current || 'en';
}

export function normalized(input) {
  return input.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'")
    .replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406))
    .replace(/[௦-௯]/g,c=>String(c.charCodeAt(0)-3046)).trim().replace(/\s+/g,' ');
}

// Customer requests get a policy reply. Operators must remove offers before sending.
export function restrictedOffer(s) {
  return /\b(refunds?|discounts?|free (?:delivery|shipping)|cash ?back|money[ -]back|chhoot|muft|paise wapas)\b|\d+\s*%\s*off\b|छूट|रिफंड|रिफ़ंड|मुफ्त|मुफ़्त|पैसे वापस|தள்ளுபடி|இலவச|பணத்தை.*திருப்பி|பணம் திரும்ப/u.test(s);
}
export function optedOut(s) {
  // Only strip decoration at the edges. "Stop wasting my time" is not a command.
  s=s.replace(/^[\s\p{P}\p{S}\uFE0F]+|[\s\p{P}\p{S}\uFE0F]+$/gu,'');
  if (/^(?:please )?stop[,!.\s]+no more (?:messages|texts|calls)$/u.test(s)) return true;
  return /^(?:please )?(?:stop|unsubscribe|opt[ -]?out)(?:[.!?\s,]*|[ ,]+(?:please|now|all|texts?|sms|messages?|messaging|sending|contacting|calling|bhejna|karo|kar do|notifications?)\b.*)$/.test(s) ||
    /\b(?:unsubscribe|opt[ -]?out|stop (?:these |the |your )?(?:sms|texts?|notifications?|messages?))\b|(?:msg|message|sms) (?:bhejna )?band|(?:बंद करो|रोक दो) (?:मैसेज|संदेश)|நிறுத்துங்கள்$/u.test(s) ||
    /\b(?:stop (?:all )?(?:messages?|messaging|texting|sending me|contacting)|(?:do not|don't|dont|never) (?:contact|text|message|send me)|(?:message|msg|sms|messages|messaging) (?:bhejna )?(?:band|mat)|band karo messages?)\b|(?:मैसेज|संदेश).*(?:बंद|मत|नहीं भेज)|(?:செய்தி|மெசேஜ்).*(?:வேண்டாம்|அனுப்பாத|நிறுத்த)/u.test(s);
}
export function yes(s) {
  if (/^(?:please[\s,.!।]*)+$/u.test(s)) return false;
  if (/^(हाँ|हां|जी)[ ,]+(कर दीजिए|कर दें|कन्फर्म करें)[.!।]*$|^(சரி|ஆம்)[ ,]+செய்யுங்கள்[.!]*$|^seri[.!]*$/u.test(s)) return true;
  return /^(?:(?:yes|yeah|yep|sure|ok(?:ay)?|correct|please|do it|book it|go ahead|confirm(?:ed)?|that's right|sounds good|haan|han|ji|bilkul|sahi hai|theek hai|kar do|karo|हाँ|हां|जी|सही है|ठीक है|कर दो|ஆம்|ஆமாம்|சரி|உறுதி)(?:[\s,.!।✅👍]+|$))+$|^👍$/u.test(s);
}
export const no = s => /^(no|nope|nahi|nhi|not correct|नहीं|இல்லை)[ .!।]*$/u.test(s);
// A time or payment word can describe something the customer cannot accept.
// Ask again rather than guessing which part of the message was a correction.
export function rejectedChoice(s) {
  if (/\b(?:next (?:week|month)|not possible|mat aao|mat lao|next weekend)\b|अगले (?:हफ्ते|महीने)|அடுத்த வாரம்/u.test(s)) return true;
  if (/\b(?:can't|cannot|cant|won't|wont|unable to|unavailable|not (?:available|home|at home|on|this|next)|(?:don't|dont|do not) (?:come|deliver|send|visit)|not (?:mon|tue|wed|thu|fri|sat|sun)\w*)\b/.test(s)) return true;
  if (/\b(?:mat (?:aana|ana|kar|dena|bhej)|(?:nahi|nhi|nahin) (?:aa|aana|hoon|hu|hoga|karna|rahu\w*|milega|milegi|possible))\b|मत (?:आ|कर|भेज)|नहीं (?:हूँ|हूं|रह|कर|आ|हो|मिल|चलेगा)/u.test(s)) return true;
  return /வராத|மாட்டேன்|முடியாது|(?:வர|செய்ய|செலுத்த|அனுப்ப) வேண்டாம்|(?:ஆன்லைன்|ரத்து|காலை|மாலை|மதியம்).*வேண்டாம்/u.test(s);
}
const dayMs = 86400000;
export const istDate = (now, offset=0) => new Date(now + 19800000 + offset*dayMs).toISOString().slice(0,10);
export function allowed(date,now) {
  const d = new Date(date+'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(date+'T') &&
    date >= istDate(now) && date <= istDate(now,3) && d.getUTCDay() !== 0;
}
const weekdays = [
  /\bsun(day)?\b|रविवार|ஞாயிறு/, /\bmon(day)?\b|सोमवार|திங்கள்/,
  /\btue(sday)?\b|मंगलवार|செவ்வாய்/, /\bwed(nesday)?\b|बुधवार|புதன்/,
  /\bthu(rsday)?\b|गुरुवार|வியாழன்/, /\bfri(day)?\b|शुक्रवार|வெள்ளி/,
  /\bsat(urday)?\b|शनिवार|சனி/
];
export function schedule(s, now) {
  const dates = [];
  const add = offset => dates.push(istDate(now,offset));
  const rest = s.replace(/(?:the )?day after (?:tomorrow|tmrw)|\bparso[n]?\b|परसों?|(?:நாளை )?மறுநாள்/gu,()=>{add(2); return ' ';});
  if (/\b(tomorrow|tmrw|tmr|tomorow|kal|naalaiku|naalaikku|naalai)\b|(?:^|\s)कल(?=\s|$|[,.!?।])|நாளை/u.test(rest)) add(1);
  if (/\b(today|aaj|inniku)\b|आज|இன்று|இன்னைக்கு/u.test(rest)) add(0);
  if (/\byesterday\b|बीते कल|நேற்று/u.test(s)) add(-1);
  for (const match of s.matchAll(/\b(\d{4}-\d\d-\d\d)\b/g)) dates.push(match[1]);
  for (const [,day,month,year] of s.matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g)) {
    dates.push(year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0'));
  }
  const offset = s.match(/\b(?:in|after)\s+(\d{1,2})\s+days?\b/);
  if (offset) add(Number(offset[1]));
  const today = new Date(istDate(now)).getUTCDay();
  weekdays.forEach((pattern,i)=>{if(pattern.test(s)) add((i-today+7)%7);});
  const slots = [];
  if (/\b(morning|subah|savera|savere|sawere|forenoon|kaalai)\b|सुबह|सवेरे|காலை/u.test(s)) slots.push('morning');
  if (/\b(afternoon|after lunch|noon|dopahar|dopaher|dophr|dupehar|madhiyam)\b|दोपहर|மதியம்|மதிய நேரம்|பிற்பகல்/u.test(s)) slots.push('afternoon');
  if (/\b(evening|sham|shaam|eve|maalai)\b|शाम|மாலை/u.test(s)) slots.push('evening');
  return {date:dates[0],slot:slots[0],ambiguous:new Set(dates).size>1 || slots.length>1};
}

export function fields(text, prev={}) {
  const data = {...prev};
  let s = text.trim().replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406)).replace(/[௦-௯]/g,c=>String(c.charCodeAt(0)-3046));
  const explicitPin = /(?:\bpin(?:\s*code)?\b|पिनकोड|பின்கோடு|அஞ்சல் குறியீடு)\s*(?:is|hai|:|=|-)?\s*(\d+)/iu.exec(s);
  if (prev.line1 && /^\d{1,4}$/.test(s)) {
    data.pincode='';
    return data;
  }
  const invalidPin=explicitPin && !/^[1-9]\d{5}$/.test(explicitPin[1]);
  if (invalidPin) {
    data.pincode='';
    s=s.replace(explicitPin[0],'');
  }
  const codes = [...s.matchAll(/\b\d{5,}\b/g)];
  if (codes.length) {
    data.pincode = !invalidPin && codes.length===1 && /^[1-9]\d{5}$/.test(codes[0][0]) ? codes[0][0] : '';
    s = s.replace(/\b\d{5,12}\b/g,'');
  }
  s = s.replace(/(?:\bpin(?:\s*code)?\b|पिनकोड|பின்கோடு|அஞ்சல் குறியீடு)\s*[:=-]?/giu,'')
    .replace(/(?:my |full |new |correct )?address\s*(?:is|:|-)\s*/gi,'')
    .replace(/^.*[.।]\s*(?:it(?:'s| is)|use|deliver to)\s+/iu,'')
    .replace(/^.*(?:[.।]\s+|:\s*)(?=(?:flat|house|plot|apt|unit|door|no\.|block|[a-z]-\d|\d))/iu,'')
    .replace(/^.*(?:पता गलत है।|முகவரி தவறு\.)\s*/u,'');
  const clean = part => part?.replace(/^[\s,:.-]+|[\s,:.।-]+$/gu,'').trim();
  let line = clean(s), marker;
  const prefix = s.match(/^(.*?)(?:\bnear(?:by)?\b|\blandmark\b|\bopposite\b|के पास है|पास में|அடையாளம்)\s*(?:is\b|:|-)?\s*(.+)$/iu);
  const suffix = s.match(/^(.*),\s*([^,]+?)\s*(?:ke paas|ke pas|के पास|அருகில்)/iu);
  if (suffix || prefix) {
    const match = suffix || prefix;
    line = clean(match[1]); marker = clean(match[2]);
  }
  if (line && /\d/.test(line) && line.length <= 180 && !/\d{5}/.test(line)) data.line1 = line;
  if (marker && marker.length <= 80) data.landmark = marker;
  else if (prev.line1 && !prev.landmark && !codes.length && line && !/\d/.test(line) && line.length <= 80) data.landmark = line;
  return data;
}

// Character trigram nearest-neighbour model. Examples are authored separately
// from the replay file. It only routes unclear requests to a question or a person.
const examples = {
  human: ['put me through to a person','speak to someone from support','kisi se baat karni hai','इंसान से बात करवाओ','ஒருவரிடம் பேச வேண்டும்'],
  address: ['the street name needs changing','change delivery location','pata badalna hai','मेरा पता बदलना है','வீட்டு முகவரி மாறியது'],
  payment: ['can i pay digitally','send a payment request','paise phone se dena hai','पैसे फोन से देना है','முன்பணம் செலுத்த வேண்டும்'],
  time: ['pick a different delivery day','another time would be better','kisi aur din aana','किसी और दिन आइए','வேறு நாள் வரவும்'],
  refusal: ['send this back to the shop','i changed my mind about buying this','ab parcel nahi lena','ऑर्डर वापस भेजें','எனக்கு இந்த பார்சல் தேவையில்லை']
};
function grams(s) {
  const letters = ' '+s+' ';
  const list = new Set();
  for(let i=0;i<letters.length-2;i++) list.add(letters.slice(i,i+3));
  return list;
}
const corpus = Object.entries(examples).flatMap(([label,arr])=>arr.map(x=>[label,grams(x)]));
export function classify(s) {
  const query=grams(s);
  const scores={};
  for(const [label,features] of corpus) {
    let common=0;
    for(const gram of features) if(query.has(gram)) common++;
    const similarity = 2*common/(query.size+features.size);
    scores[label]=Math.max(scores[label]||0,similarity);
  }
  const [a,b]=Object.entries(scores).sort((x,y)=>y[1]-x[1]);
  return a[1]>=0.44 && a[1]-b[1]>=0.10 ? a[0] : 'unknown';
}
