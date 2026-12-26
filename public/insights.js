// The chart, rescue KPI and inbox drill-down share one definition per outcome.
const outcomes={
  review:['Needs review','#e9511b'],
  active:['In progress','#3863bd'],
  payment:['Payment pending','#8554bf'],
  fixed:['Verified fix','#09816d'],
  returned:['Return confirmed','#475570'],
  stopped:['Opted out','#a44160'],
  other:['Other closed','#737d87']
};

export function outcome(c){
  if(c.status==='human')return 'review';
  if(c.status==='payment_pending')return 'payment';
  if(c.status==='stopped')return 'stopped';
  if(c.status==='closed')return 'other';
  if(c.status!=='resolved'||!c.resolvedAt)return 'active';
  if(c.lastAction==='rto')return 'returned';
  return ['reattempt','address_update'].includes(c.lastAction)?'fixed':'other';
}

// Only predefined labels and keys enter the markup, including for unfamiliar NDR codes.
export function slices(records,field,labels){
  const names=field==='outcome'?outcomes:{...labels,other:'Other'};
  const key=c=>field==='outcome'?outcome(c):Object.hasOwn(labels,c[field])?c[field]:'other';
  return Object.entries(names).map(([value,label])=>{
    const matches=c=>key(c)===value;
    const rows=records.filter(matches);
    const [name,color]=field==='outcome'?label:[label];
    return {value,name,color,matches,rows,count:rows.length};
  }).filter(s=>s.count);
}

export function charts(records,field,labels){
  if(!records.length)return '<div class="insight empty">No shipments on this page yet.</div>';
  const parts=slices(records,'outcome');
  const groups=slices(records,field,labels).sort((a,b)=>b.count-a.count);
  let end=0;
  const stops=parts.map(({count,color})=>{
    const start=end;
    end+=100*count/records.length;
    return color+' '+start+'% '+end+'%';
  });
  const ring=parts.length===1?parts[0].color:'conic-gradient('+stops.join(',')+')';
  const legend=parts.map(({value,color,name,count})=>
    `<button data-slice="outcome" data-value="${value}"><i style="background:${color}"></i>${name}
      <b>${count}</b><small>${Math.round(count*100/records.length)}%</small></button>`
  ).join('');
  const bars=groups.map(({name,value,rows,count})=>{
    const segments=slices(rows,'outcome');
    const detail=segments.map(s=>s.name+' '+s.count).join(', ');
    const blocks=segments.map(s=>`<span data-segment="${s.value}" style="background:${s.color};flex:${s.count}">${s.count}</span>`).join('');
    return `<button class="breakdown" data-slice="${field}" data-value="${value}" title="${detail}"
      aria-label="${name}, ${count} total. ${detail}. Open shipments">
      <span>${name}</span><span class="rail"><span style="width:${100*count/groups[0].count}%">${blocks}</span></span>
      <b>${count}</b></button>`;
  }).join('');
  return `<section class="insight"><h2>Shipment outcomes</h2>
    <p>Select an outcome to open its shipments.</p>
    <div class="distribution">
      <div class="ring" style="background:${ring}"><div><b>${records.length}</b>${records.length===1?'shipment':'shipments'}</div></div>
      <div class="legend">${legend}</div>
    </div></section>
    <section class="insight">
      <div class="split"><h2>Outcomes by ${field==='reason'?'issue':'language'}</h2>
      <div class="groupBy"><button data-group="reason" aria-pressed="${field==='reason'}">Issue</button>
        <button data-group="lang" aria-pressed="${field==='lang'}">Language</button></div></div>
      <p>Colors match the outcomes. Select a row to open its shipments.</p>
      <div class="bars">${bars}</div>
    </section>`;
}
