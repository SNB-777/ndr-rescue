import test from 'node:test';
import assert from 'node:assert/strict';
import {answer} from '../public/assistant.js';
import {openCase,turn} from '../src/agent.mjs';

function row(id,status,fields={}){
  return {id,awb:'DLV0000000'+id,reason:'COD_NOT_READY',status,opened:100,
    events:[{at:200,type:'agent',detail:'private message'}],...fields};
}

test('assistant prioritizes unverified changes without changing records or exposing messages',()=>{
  const a=row(1,'human'),b=row(2,'human',{uncertain:true});
  b.events.push({at:300,type:'write_uncertain',detail:'address'});
  const data=[a,b], before=JSON.stringify(data);
  assert.equal(answer('Who needs review first?',data).id,b.id);
  const r=answer('What happened here?',data,b);
  assert.match(r.text,/Unverified address change/);
  assert.doesNotMatch(r.text,/private message/);
  assert.match(answer('cancel this shipment',data,b).text,/Read-only/);
  assert.equal(JSON.stringify(data),before);
});

test('assistant distinguishes a return, an accepted recovery and a pending link',()=>{
  const records=[row(1,'payment_pending'),row(2,'resolved',{resolvedAt:1,lastAction:'rto'}),
    row(3,'resolved',{resolvedAt:1,lastAction:'reattempt'})];
  assert.match(answer('Rescue rate',records).text,/1 accepted recovery from 3 contacted/);
  assert.match(answer('Was this paid?',records,records[0]).text,/Payment is unconfirmed/);
  assert.match(answer('Why DLV00000002?',records).text,/Return confirmed/);
  assert.equal(answer('DLV00000009',records).id,undefined);
});

test('customer can explicitly change language without accepting an old proposal',async()=>{
  const c=openCase({reason_code:'CUSTOMER_NOT_REACHABLE'},Date.now());
  const send=text=>turn(c,text,null,Date.parse('2026-12-22T03:30Z'));
  await send('tomorrow morning');
  assert.equal(c.proposal.action,'reattempt');
  assert.match(await send('Tamil please'),/[\u0B80-\u0BFF]/);
  await send('ஆம்');
  assert.equal(c.pending,null);
  assert.match(await send('हिंदी में'),/[\u0900-\u097F]/);
  await send('Talk to a person');
  assert.equal(c.status,'human');
});

test('language selection respects brand restrictions and opt-out',async()=>{
  const c=openCase({brand:'Pilot Direct',reason_code:'COD_NOT_READY'},Date.now());
  await turn(c,'Tamil please',null,Date.now());
  assert.equal(c.status,'human');
  await turn(c,'STOP',null,Date.now());
  assert.equal(c.pending.action,'opt-out');
});
