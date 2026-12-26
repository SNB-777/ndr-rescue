import test from 'node:test';
import assert from 'node:assert/strict';
import {openCase,turn} from '../src/agent.mjs';
import {practiceTransport} from '../src/practice.mjs';

const now=Date.parse('2026-12-22T04:00Z');
function chat(brand='Default',preferred_language='en',reason_code='CUSTOMER_NOT_REACHABLE'){
  const c=openCase({brand,reason_code,customer:{preferred_language},address:{city:'Pune'}},now);
  return {c,send:text=>turn(c,text,practiceTransport,now)};
}

test('unavailability, rejected payment and rejected return cannot survive a later yes',async()=>{
  for(const message of ["I can't receive it tomorrow morning","I won't be home tomorrow morning",
    "don't come tomorrow evening","kal subah nahi aa paunga","कल सुबह मत आना",
    "நாளை காலை வர வேண்டாம்","நாளை காலை வீட்டில் இருக்க மாட்டேன்",
    "online nahi karna","ऑनलाइन नहीं करना","ஆன்லைனில் செலுத்த வேண்டாம்",
    "cancel nahi karna","रद्द मत करना","ரத்து செய்ய வேண்டாம்","not Monday morning"]){
    const {c,send}=chat();
    await send('tomorrow evening');
    await send(message);
    assert.equal(c.proposal,null,message);
    await send('yes');
    assert.equal(c.pending,null,message);
  }
});

test('clear local date expressions produce the right date and slot after confirmation',async()=>{
  for(const [message,yes,lang,date,slot] of [
    ['kal dopahar mein aana','haan ji','hinglish','2026-12-23','afternoon'],
    ['परसों शाम को आइए','हाँ कर दीजिए','hi','2026-12-24','evening'],
    ['நாளைக்கு காலை வாருங்கள்','சரி செய்யுங்கள்','ta','2026-12-23','morning'],
    ['naalaiku kaalai','seri','ta','2026-12-23','morning'],
    ['24/12/2026 evening','yes please','en','2026-12-24','evening']
  ]){
    const {c,send}=chat();
    await send(message);
    assert.equal(c.lang,lang,message);
    assert.equal(c.proposal?.payload.date,date,message);
    assert.equal(c.proposal.payload.slot,slot);
    assert.equal(c.pending,null);
    await send(yes);
    assert.equal(c.pending?.action,'reattempt',yes);
  }
});

test('abuse closes politely even when the message contains a negative command',async()=>{
  const {c,send}=chat();
  await send('तुम बेकार हो, परेशान मत करो।');
  assert.equal(c.status,'closed');
});

test('brand profile controls opening, payment, handoff language and confirmation',async()=>{
  const normal=chat('boAt','en','COD_NOT_READY');
  const cash=chat('Pilot Direct','en','COD_NOT_READY');
  assert.match(normal.c.intro,/Hello!.*online/);
  assert.doesNotMatch(cash.c.intro,/online/);
  await cash.send('send UPI link');
  assert.equal(cash.c.status,'human');
  await cash.send('yes');
  assert.equal(cash.c.pending,null);
  await normal.send('send UPI link');
  assert.equal(normal.c.proposal.action,'payment-mode');
  normal.c.brand='Pilot Direct';
  await normal.send('yes');
  assert.equal(normal.c.status,'human');
  assert.equal(normal.c.pending,null);
  const restricted=chat('Pilot Direct');
  await restricted.send('நாளை காலை');
  assert.equal(restricted.c.status,'human');
  await restricted.send('STOP');
  assert.equal(restricted.c.pending.action,'opt-out');
});

test('an invalid replacement date must not inherit the previously proposed day',async()=>{
  const {c,send}=chat();
  await send('tomorrow evening');
  await send('31/02/2027 morning');
  await send('yes');
  assert.equal(c.pending,null);
});
