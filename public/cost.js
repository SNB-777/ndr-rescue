// Keep the estimate separate from settled carrier outcomes.
export function costReport(spend,delivered,accepted){
  const total=Number(spend), count=Number(delivered);
  if(!Number.isFinite(total)||total<0||!Number.isInteger(count)||count<0||count>accepted)
    return 'Check the amounts and delivery count.';
  if(!accepted) return 'No accepted recoveries on this page.';
  if(spend==='') return 'Enter spend for this page to estimate unit cost.';
  const money=n=>'₹'+n.toFixed(2);
  const proxy=money(total/accepted)+' per accepted recovery.';
  if(delivered==='') return proxy+' Delivery cost unknown.';
  if(!count) return proxy+' No confirmed rescues.';
  const unit=total/count;
  return money(unit)+' per confirmed rescue. '+(unit>10?'Above ₹10. Review costs. ':'')+proxy;
}
