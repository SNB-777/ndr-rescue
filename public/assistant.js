// Answers stay in this tab. Only structured fields supply evidence, never free-text chat.
const actions={reattempt:'reattempt',address:'address change',rto:'return','payment-mode':'prepaid request','opt-out':'opt-out'};
const failures={ADDRESS_ISSUE:'Address issue',CUSTOMER_NOT_REACHABLE:'Customer unreachable',CUSTOMER_REFUSED:'Reported refusal',COD_NOT_READY:'Cash unavailable',FUTURE_DELIVERY_REQUESTED:'Later delivery requested'};
const clock=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const stamp=t=>clock.format(new Date(t))+' IST';
function guidance(c){
  if(c.status==='stopped') return c.uncertain?'Contact is blocked. Reconcile the opt-out with the TMS without contacting the customer.':'Opted out. Do not contact this customer again.';
  if(c.uncertain) return 'The result is uncertain. Check the shipment timeline in the TMS before retrying. Do not promise success.';
  if(c.status==='writing') return 'A write is in progress. Wait for verification. Do not submit another request.';
  if(c.status==='payment_pending') return 'The payment link was sent. Payment is still pending. Verify settlement before treating this as paid.';
  if(c.status==='resolved') return c.lastAction==='rto'?'Return confirmed. Exclude it from rescues.':'The change was verified. Check the carrier outcome before counting a delivery.';
  if(c.status==='closed') return 'Chat closed. Do not restart automatic outreach.';
  if(c.status==='human') return c.lastAction==='no_reply'?'No response after one reminder. Review manually and avoid another automated reminder.':'Automation is paused. Review the latest customer turn before replying. Resume only when it is safe.';
  if(c.proposal) return 'Waiting for explicit confirmation of the '+(actions[c.proposal]||'change')+'. An edit requires fresh confirmation.';
  if(c.lastAction==='invalid_date') return 'Ask for a day within today through three days ahead in India. Sundays are excluded.';
  if(c.reminded) return 'One reminder already sent. Leave the case for handoff if there is no response.';
  if(c.reason==='ADDRESS_ISSUE') return 'Collect house number, landmark and pincode. Verify serviceability before confirming the full address.';
  if(c.reason==='CUSTOMER_REFUSED') return 'Clarify the refusal. Confirm a return only if the customer insists.';
  if(c.reason==='COD_NOT_READY') return 'Offer another time. Check the brand policy before suggesting prepaid.';
  return 'Ask for a delivery day and slot. Confirm both before requesting another attempt.';
}
function evidence(c){
  const latest=c.events.findLast(e=>['write_verified','write_requested','write_uncertain'].includes(e.type));
  if(!latest) return 'No transport write recorded.';
  const outcome={write_verified:'Verified',write_requested:'Requested',write_uncertain:'Unverified'}[latest.type];
  return outcome+' '+(actions[latest.detail]||'change')+' · '+stamp(latest.at)+'.';
}
export function answer(question,records,selected){
  const q=question.normalize('NFKC').toLowerCase().trim();
  const result=(text,c)=>({text,id:c?.id});
  if(!records.length) return result('No shipments loaded. Refresh the desk first.');
  if(/^(please )?(send|issue|cancel|reschedule|book|apply|change|mark|return|refund|stop|update|switch|take over)\b/.test(q))
    return result('Read-only mode. I cannot contact a customer or change a shipment.');
  const target=q.match(/\b(?:dlv|nd)[a-z0-9]{6,}\b/i)?.[0];
  const c=target?records.find(r=>r.awb.toLowerCase()===target):selected;
  if(target&&!c)return result('That AWB is not on the current page. Open its shipment first.');
  if(c && !/\b(queue|how many|all cases|overview|rate|total|page)\b/.test(q) &&
    (target||/\b(case|shipment|this|here|status|next|do|when|happened|why|suggest|summary|timeline|history|booked|write|verified|paid|payment|confirmed|sent|reply|risk|delivered)\b/.test(q))){
    if(/\b(when|timeline|history)\b/.test(q)){
      const reply=c.events.findLast(e=>e.type==='customer');
      return result(c.awb+' opened '+stamp(c.opened)+'. '+(reply?'Latest customer reply '+stamp(reply.at)+'. ':'No customer reply. ')+evidence(c),c);
    }
    if(/\b(next|suggest|should|reply)\b/.test(q))return result(c.awb+' · '+guidance(c),c);
    if(/\b(verified|confirmed|write|booked|paid|sent)\b/.test(q)){
      const writes=c.events.filter(e=>e.type==='write_verified').length;
      return result(c.awb+' · '+evidence(c)+' Verified operations: '+writes+'. '+(c.status==='payment_pending'?'Payment is unconfirmed.':'Delivery cannot be inferred from a write.'),c);
    }
    return result((failures[c.reason]||'Delivery exception')+' · '+c.awb+'. '+evidence(c)+' '+guidance(c),c);
  }
  const human=records.filter(r=>r.status==='human');
  const pending=records.filter(r=>r.status==='payment_pending').length;
  const resolved=records.filter(r=>r.status==='resolved'&&r.resolvedAt);
  const contacted=records.filter(r=>r.events.some(e=>e.type==='agent')).length;
  const recovered=resolved.filter(r=>['reattempt','address_update'].includes(r.lastAction)).length;
  if(/\b(first|urgent|priority|prioritize|oldest|attention|review|handoffs?|takeover|risk|next)\b/.test(q)){
    // Uncertain writes need reconciliation before any new attempt. Otherwise use oldest activity.
    const at=r=>r.events.at(-1)?.at??r.opened;
    const top=human.sort((a,b)=>Number(!!b.uncertain)-Number(!!a.uncertain)||at(a)-at(b))[0];
    return top?result(human.length+' need review. Start with '+top.awb+' ('+(top.uncertain?'uncertain write':'oldest update')+', '+stamp(at(top))+'). '+guidance(top),top)
      :result('No cases on this page need human review.');
  }
  if(/\b(cost|spend|rupees?|savings?|saved money)\b/.test(q))return result('Open Insights and enter total page spend and confirmed deliveries. Divide spend by confirmed rescues. Review costs above ₹10 per rescue.');
  if(/\b(rescue\w*|saved|delivered|success|rate|recovered)\b/.test(q))return result(recovered+(recovered===1?' accepted recovery':' accepted recoveries')+' from '+contacted+' contacted ('+(contacted?Number((100*recovered/contacted).toFixed(1))+'%':'rate unavailable')+'). Only verified reattempts and address updates count. Final delivery is unknown.');
  if(/\b(summary|overview|queue|pending|how many|workload|payments?|resolved|total|counts?|stats|cases|brief|report)\b/.test(q))
    return result(records.length+' shipments on this page. '+human.length+' need review, '+resolved.length+' resolved, '+pending+' awaiting payment. A link is not proof of payment.');
  if(/\b(case|shipment|status|write|happened|why|timeline)\b/.test(q))return result('Open a shipment, then ask me about its status or next step.');
  return result('I can explain a shipment, prioritize handoffs or calculate the rescue rate. Try a question below.');
}
