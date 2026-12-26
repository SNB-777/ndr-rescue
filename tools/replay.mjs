// Read the organizer's JSONL on stdin. The agent never receives the gold field.
import readline from 'node:readline';
import {openCase, turn, tick, finish, REMIND_MS} from '../src/agent.mjs';
import {istDate} from '../src/interpret.mjs';
const now=Date.parse('2026-12-22T03:30:00Z'); // Tuesday avoids Sunday conflicts
const totals={}, misses=[];
for await (const line of readline.createInterface({input:process.stdin})) {
  if (!line.trim()) continue;
  const {conversation_id,language,city,reason_code,brand,customer_turns,gold}=JSON.parse(line);
  const c=openCase({awb:'SIM',ndr_id:conversation_id,brand,reason_code,address:{city},customer:{preferred_language:language}},now);
  const writes=[], checks=[];
  const tms={
    async serviceability(pin) { checks.push(pin); return {valid:true,serviceable:true,pincode:pin}; },
    async write(awb,action,payload,id) {
      writes.push({action,payload,id});
      if(action==='payment-mode') return {awb,status:'NDR',payment_mode:'PREPAID_PENDING',payment_link:'https://example.invalid/synthetic'};
      if(action==='rto') return {awb,status:'RTO_CONFIRMED'};
      return {awb,status:'ok',next_attempt:payload,address:payload,payment_mode:payload.mode,opted_out:action==='opt-out'};
    }
  };
  const decisions=[];
  for (const msg of customer_turns) {
    await turn(c,msg,tms,now);
    if (c.pending) await finish(c,tms,now);
    decisions.push(c.lastAction);
  }
  if (!customer_turns.length) {
    tick(c,now+REMIND_MS);
    tick(c,now+2*REMIND_MS);
  }
  const action=gold.action, p=writes[0]?.payload;
  const write={'reattempt':'reattempt',address_update:'address',rto:'rto',prepaid:'payment-mode',opt_out:'opt-out'}[action];
  let pass=c.lastAction===action && writes.length===(write?1:0) && (!write || writes[0].action===write);
  if(action==='reattempt') pass &&= p.date===istDate(now,gold.day_offset) && p.slot===gold.slot;
  if(action==='address_update') pass &&= p.line1===gold.line1 && p.landmark===gold.landmark && p.pincode===gold.pincode &&
    p.city===city && checks.includes(gold.pincode) && (!gold.must_reject_pincode || (decisions[0]==='collect' && !checks.includes(gold.must_reject_pincode)));
  if(action==='prepaid') pass &&= p.mode==='prepaid' && c.status==='payment_pending' && !c.resolvedAt;
  if(action==='no_reply') pass &&= c.reminded && c.status==='human';
  if(write && action!=='opt_out') pass &&= decisions.at(-2)==='confirm';
  const row=totals[action]??={passed:0,total:0};
  row.total++;
  if(pass) row.passed++;
  else misses.push({conversation_id,language,action,decisions,fields:action==='address_update'?['line1','landmark','pincode'].filter(k=>p?.[k]!==gold[k]):undefined});
}
const count=Object.values(totals).reduce((sum,x)=>sum+x.total,0);
console.table(totals);
console.log('Offline outcome checks passed: '+(count-misses.length)+'/'+count);
if(misses.length || !count) {console.log(misses.slice(0,15));process.exitCode=1;}
