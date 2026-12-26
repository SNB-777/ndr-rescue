import {openCase, event, turn, finish} from './agent.mjs';
import {identity} from './store.mjs';
import {istDate} from './interpret.mjs';

// All practice records are fictional. A new browser session has its own tenant.
export const reasons=['CUSTOMER_NOT_REACHABLE','ADDRESS_ISSUE','COD_NOT_READY','CUSTOMER_REFUSED','FUTURE_DELIVERY_REQUESTED'];
const remarks=['No answer at the door','Landmark missing','Cash unavailable','Refused at the door','Requested a later date'];
const scenarios=[
  ['Aarav Mehta','Pune','boAt',1299,0,'en',3,'proposal'],
  ['Diya Kapoor','Mumbai','Snitch',899,1,'en',6,'human'],
  ['Harini Kumar','Chennai','Plum',649,2,'ta',9,'pay'],
  ['Rohan Shah','Delhi','Bewakoof',1099,3,'hinglish',12],
  ['Kavya Joshi','Lucknow','Wakefit',1499,4,'hi',14],
  ['Sameer Nair','Bengaluru','boAt',949,1,'en',19],
  ['Naina Roy','Hyderabad','Snitch',749,0,'en',24,'booked'],
  ['Ishaan Sethi','Mumbai','Plum',399,3,'en',28,'returned'],
  ['Aditya Verma','Delhi','Wakefit',1549,0,'en',36,'human'],
  ['Meera Rao','Pune','Mamaearth',499,1,'en',43,'address']
];

export const practiceTransport={
  async serviceability(pin) {
    return {pincode:pin,valid:true,serviceable:['411021','400021','600020','110016','560038','226010','500032','641012','800012'].includes(pin)};
  },
  async write(awb,action,payload) {
    const result={awb,status:'NDR'};
    if(action==='payment-mode') Object.assign(result,{payment_mode:'PREPAID_PENDING',timeline:[{event:'PAYMENT_LINK_SENT'}]});
    if(action==='reattempt') result.next_attempt=payload;
    if(action==='rto') result.status='RTO_CONFIRMED';
    if(action==='address') result.address=payload;
    if(action==='opt-out') result.opted_out=true;
    return result;
  }
};

export async function createPractice(store,key,tenant,index,now,custom) {
  const [alias,city,brand,amount,kind,lang,age,example]=custom ?
    ['Demo Customer','Pune',custom.brand??'boAt',799,reasons.indexOf(custom.reason),custom.lang,0] : scenarios[index];
  const awb=custom?'ND'+crypto.randomUUID().slice(0,8).toUpperCase():'DLV'+(81734026-index*43);
  const opened=now-age*60000;
  const ndr={awb,ndr_id:'NDR'+awb,reason_code:reasons[kind],brand,address:{city},customer:{preferred_language:lang}};
  const c={...openCase(ndr,opened),key,tenant,scope:'practice',id:crypto.randomUUID(),alias,amount,
    attempt:index%3===1?2:1,remark:remarks[kind],contact:await identity(key,awb),ndrKey:await identity(tenant,ndr.ndr_id)};
  event(c,opened,'ndr_received',c.reason);
  event(c,opened,'agent',c.intro);
  const day=new Date(istDate(now,1)).getUTCDay()===0?'day after tomorrow':'tomorrow';
  const messages={
    proposal:['I was at work. Can you come '+day+' evening?'],
    human:['Can I speak to someone from support?'],
    pay:['ஆன்லைனில் செலுத்தலாமா?','ஆம்'],
    booked:['Please come '+day+' morning','Yes'],
    returned:['Please return the parcel','Yes'],
    address:['Flat 4, Example Road, near Demo Park, pincode 411021','Yes']
  };
  let time=opened;
  for(const msg of messages[example]||[]) {
    time+=example==='proposal'?60000:120000;
    event(c,time,'customer',msg);
    let response=await turn(c,msg,practiceTransport,time);
    if(c.pending) {
      event(c,time,'write_requested',c.pending.action);
      response=await finish(c,practiceTransport,time+1000);
    }
    if(response) event(c,time+1000,'agent',response);
  }
  return store.create(c);
}

export async function seed(store,key,tenant,now) {
  for(let i=scenarios.length-1;i>=0;i--) await createPractice(store,key,tenant,i,now);
}
