import {costReport} from './cost.js';
import {answer} from './assistant.js';
import {charts,outcome,slices} from './insights.js';
const $=s=>document.querySelector(s);
const shapes={
  ask:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 9h8M8 13h5',
  pulse:'M2 12h5l3-8 4 16 3-8h5',sort:'M8 4v15m-4-4 4 4 4-4m4 5V5m-4 4 4-4 4 4',next:'M10 6l6 6-6 6',
  inbox:'M3 13l3-9h12l3 9v7H3zm0 0h5l2 3h4l2-3h5',
  chart:'M4 20v-9m6 9V4m6 16V8m5 12H2',
  box:'M12 2 3 7v10l9 5 9-5V7zm0 20V12L3 7m9 5 9-5M7.5 4.5l9 5',
  down:'m6 9 6 6 6-6',back:'m15 6-6 6 6 6',
  refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  plus:'M12 5v14M5 12h14',close:'m6 6 12 12M18 6 6 18',
  filter:'M3 7h3m4 0h11M3 17h10m4 0h4M6 5h4v4H6zm7 10h4v4h-4z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
  chat:'M4 17a8 8 0 0 1-1-4V9a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v4a6 6 0 0 1-6 6H9l-6 2zm4-6h.1m3.9 0h.1m3.9 0h.1',
  check:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8 12l3 3 5-6',
  trend:'m3 17 6-6 4 4 8-9m-7 0h7v7',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v5l3 2',
  bot:'M12 3v4M4 7h16v13H4zm-2 5v3m20-3v3M9 12v2m6-2v2',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2',
  send:'M3 3l19 9-19 9 3-9zm3 9h16',
  phone:'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm4 17h2',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 11v5m0-9v.1',
  history:'M3 11a9 9 0 1 1 1 6m-1-6h5m-5 0V6m9 1v5l4 2'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[k]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const reasons={CUSTOMER_NOT_REACHABLE:'Customer unreachable',ADDRESS_ISSUE:'Address issue',COD_NOT_READY:'Cash unavailable',CUSTOMER_REFUSED:'Customer refused',FUTURE_DELIVERY_REQUESTED:'Later delivery'};
const langs={en:'English',hi:'Hindi',hinglish:'Hinglish',ta:'Tamil'};
const statuses={waiting:'Waiting',human:'Needs attention',payment_pending:'Payment pending',resolved:'Resolved',stopped:'Opted out',closed:'Closed',writing:'Updating'};
const operations={'payment-mode':'Prepaid request',reattempt:'Reattempt',address:'Address update',rto:'Return', 'opt-out':'Opt-out'};
const labels={agent:'Agent replied',operator:'Operator replied',customer:'Customer replied',takeover:'Operator took over',resume_agent:'Agent resumed',payment_link_sent:'Payment link sent',handoff:'Sent to operations',ndr_received:'Failed delivery received',resume:'Retrying saved operation'};
const palette=[['#dcefee','#17645c'],['#eeebfc','#724eab'],['#ffe9d8','#96501f'],['#e5efff','#37639d'],['#fbe6f0','#9e466a']];
const fmt=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true});
const at=t=>fmt.format(t).toUpperCase();
const age=t=>{const m=Math.floor((Date.now()-t)/60000);return m<1?'Now':m<60?m+'m':m<1440?Math.floor(m/60)+'h':Math.floor(m/1440)+'d'};
const box=(s,cls='')=>`<span class="badge ${cls}">${esc(s)}</span>`;
const empty=text=>`<p class="empty">${esc(text)}</p>`;
let records=[],chosen=null,tab='All',reason='',state='',offset=0,total=0,live=false,canConnect=false,auth='',page=1,insights=false,dialog='',busy=false,refreshing=false,last='',timer;
const current=()=>records.find(c=>c.id===chosen);
const dimensions={reason:reasons,lang:langs};
let groupBy='reason',insightFilter=null;
const list=()=>records.filter(c=>(!insightFilter||insightFilter.matches(c))&&(!reason||reason===c.reason)&&(!state||state===c.status)&&
  [c.alias,c.awb,c.brand,c.city].join(' ').toLowerCase().includes($('#search').value.toLowerCase().trim()));
const tabs={
  All:()=>true,
  'Needs attention':c=>c.status==='human',
  Active:c=>['waiting','writing','payment_pending'].includes(c.status),
  Closed:c=>['resolved','stopped','closed'].includes(c.status)
};
const updated=c=>c.events.at(-1)?.at??c.opened;
const priority=c=>tabs['Needs attention'](c)?0:tabs.Active(c)?1:2;
let sort=0, returnY=0;
const visible=()=>list().filter(tabs[tab]).sort((a,b)=>sort?sort*(updated(a)-updated(b)):priority(a)-priority(b)||(a.status==='human'?updated(a)-updated(b):updated(b)-updated(a)));
const alias=c=>c.alias||c.brand+' · '+c.awb.slice(-4);
const small=s=>`<div class="meta">${esc(s)}</div>`;
function avatar(c){
  const [bg,fg]=palette[records.indexOf(c)%palette.length];
  return `<span class="avatar" style="background:${bg};color:${fg}">${esc(alias(c).split(' ').slice(0,2).map(x=>x[0]).join(''))}</span>`;
}
function notice(text){
  const n=$('#notice');
  clearTimeout(timer);
  ($('#modal').open?$('#modal'):document.body).append(n);
  n.textContent=text;n.hidden=false;
  timer=setTimeout(()=>{n.hidden=true},4200);
}
const errors={restricted_offer:'Please remove refund, discount or free delivery offers.',invalid_operator:'Check your operator access token.',case_changed:'Case changed. Review the latest message before retrying.',opted_out:'This contact opted out.',action_unavailable:'This action is no longer available.',invalid_shipment_or_key:'Enter a valid AWB.',open_ndr_not_found:'No open NDR found for this AWB.',practice_limit:'Practice is limited to 20 cases per session.',tms_unavailable:'Could not reach the sandbox. Try again shortly.'};
async function api(body) {
  const headers={'Content-Type':'application/json'};
  if(auth) headers.Authorization='Bearer '+auth;
  const r=await fetch('/api/desk?offset='+offset,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store'});
  const data=await r.json();
  if(!r.ok) throw new Error(errors[data.error]||'Unable to complete request. Please refresh.');
  return data;
}
let requestNumber=0;
async function refresh(force=false) {
  if(refreshing&&!force) return;
  const request=++requestNumber;
  refreshing=true;
  try {
    const data=await api();
    if(request!==requestNumber)return;
    const key=JSON.stringify(data);
    live=data.scope==='ops';canConnect=data.canConnect;
    $('#connected').className='badge ok';$('#connected').textContent=live?'Sandbox':'Simulated';
    if(key===last&&!force){renderQueue();if(!$('#history').hidden)historyView();return;}
    const previous=current();
    last=key;records=data.cases;total=data.total;
    $('#modeText').textContent=live?'Sandbox':'Practice';
    $('#new span').textContent=live?'Import NDR':'New scenario';
    // Background changes to other shipments should not disturb typing or scrolling.
    if(!force && previous && JSON.stringify(previous)===JSON.stringify(current())){
      renderMetrics();renderQueue();
    }else{
      render();
    }
  } catch(e) {
    if(request!==requestNumber)return;
    $('#connected').className='badge bad';$('#connected').textContent='Offline';
    if(force) throw e;
  } finally {if(request===requestNumber)refreshing=false;}
}
async function act(body) {
  if(busy)return;
  busy=true;
  try {
    const data=await api(body);
    if(['new','import','sync'].includes(body.action)){
      resetFilters();offset=0;chosen=data.id;closeModal();
      $('#workspace').classList.toggle('opened',!!data.id);
      if(data.id)window.scrollTo(0,0);
      if(body.action==='sync'){page=data.next||1;notice(data.opened+' sandbox records checked.');}
    }
    if(body.action==='operator'||body.action==='customer'){
      const input=$(body.action==='operator'?'#operatorText':'#chatText');if(input)input.value='';
    }
    await refresh(true);
  } catch(e) {notice(e.message);}
  finally {busy=false;}
}
let cohort='',accepted=0;
function estimate(){
  const spend=$('#spend'), delivered=$('#delivered');
  $('#estimate').textContent=spend.validity.valid && delivered.validity.valid
    ?costReport(spend.value,delivered.value,accepted)
    :'Check the amounts and delivery count.';
}
$('#economics').addEventListener('input',estimate);
// The legend doubles as a key for the stacked bars, including with a keyboard.
function highlightOutcome(){
  const key=$('.legend button:hover')?.dataset.value || $('.legend button:focus-visible')?.dataset.value;
  for(const block of document.querySelectorAll('[data-segment]')){
    block.classList.toggle('dimmed',!!key && block.dataset.segment!==key);
  }
}
for(const event of ['pointerover','pointerleave','focusin','focusout']){
  $('#analysis').addEventListener(event,()=>requestAnimationFrame(highlightOutcome));
}
function renderMetrics(){
  if(!$('#history').hidden)historyView();
  const contacted=records.filter(c=>c.events.some(e=>e.type==='agent')).length;
  const resolved=records.filter(c=>c.status==='resolved' && c.resolvedAt);
  const rescued=resolved.filter(c=>outcome(c)==='fixed').length;
  const nextCohort=records.map(c=>c.id).sort().join(',');
  if(nextCohort!==cohort){
    $('#spend').value=''; $('#delivered').value=''; cohort=nextCohort;
  }
  accepted=rescued;
  $('#delivered').max=rescued;
  estimate();
  const times=resolved.map(c=>(c.resolvedAt-c.opened)/60000).sort((a,b)=>a-b);
  const median=times.length?(times[Math.floor(times.length/2)]+times[Math.floor((times.length-1)/2)])/2:0;
  const values=[
    ['Contacted',contacted,'chat',3,'Cases with initial outreach'],
    ['Resolved',resolved.length,'check',0,'Completed recovery or confirmed return'],
    ['Rescue rate',contacted?(rescued/contacted*100).toFixed(1).replace(/\.0$/,'')+'%':'—','trend',1,'Proxy: accepted reattempts and address updates divided by contacted cases'],
    ['Median resolution',times.length?Math.round(median*10)/10+' min':'—','clock',2,'From case opening to a verified resolution']
  ];
  $('#metrics').innerHTML=values.map(([name,value,g,k,h])=>`<div class="kpi" title="${esc(h)}"><div class="symbol" style="background:${palette[k][0]};color:${palette[k][1]}">${icon(g)}</div><div><small>${name}</small><strong>${value}</strong></div>${k===1?'<span class="hint">Proxy</span>':''}</div>`).join('');
  $('#foot').textContent=(live?'Sandbox TMS · Current page only':'Practice · Fictional cases, simulated TMS')+'   /   Times in IST   /   Rescue rate = verified reattempts and address updates ÷ contacted. Delivery outcomes are unknown.';

  $('#scope').textContent=(live?'Sandbox':'Practice')+' · Current page · '+records.length+' of '+total+' shipments';
  const review=records.filter(tabs['Needs attention']);
  const check=review.filter(c=>c.uncertain).length;
  $('#analysis').innerHTML=charts(records,groupBy,dimensions[groupBy])+(records.length?`
    <section class="reviewBand">
      <div><h2>${review.length?review.length+' shipment'+(review.length===1?' needs':'s need')+' human review':'No handoffs waiting'}</h2>
      <p>${check?check+' awaiting TMS verification. ':''}Rescue rate counts verified reattempts and address updates (${rescued}) across contacted cases (${contacted}). Delivery is still unconfirmed.</p></div>
      ${review.length?`<button data-act="attention">Review handoffs ${icon('next')}</button>`:''}
    </section>`:'');
}

const stamp=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short'});
function shipmentRow(c) {
  const reply=c.events.findLast(e=>e.type==='customer')?.detail||'Awaiting first reply';
  const money=c.amount==null?'—':'₹'+Number(c.amount).toLocaleString('en-IN');
  const status=c.uncertain?'Check TMS':c.proposal?'Confirming':c.status==='human'?'Needs review':statuses[c.status];
  const glyph={human:'user',waiting:'clock',payment_pending:'clock',resolved:'check',stopped:'close',closed:'close',writing:'refresh'}[c.status];
  return `<button class="tr" data-id="${esc(c.id)}">
    <span class="ship"><span class="name clip">${esc(alias(c))}</span><small class="id">${esc(c.awb)}</small></span>
    <span class="reason"><span class="issue">${esc(reasons[c.reason]||'Other')}</span><small class="clip" dir="auto">${esc(reply)}</small></span>
    <span class="brand" data-amount=" · ${money}"><i class="alt" aria-hidden="true">${esc(c.brand?.[0]||'•')}</i><span class="clip">${esc(c.brand)}</span></span>
    <span class="money">${money}</span>
    <span class="state"><span class="stamp ${esc(c.status)}">${icon(glyph||'info')}${esc(status)}</span></span>
    <span class="age ${c.status==='human'?'urgent':''}">${age(updated(c))}</span>${icon('next')}
  </button>`;
}
function renderQueue() {
  const now=Date.now(), rows=visible(), filtered=list();
  const urgent=records.filter(tabs['Needs attention']).sort((a,b)=>updated(a)-updated(b));
  $('#clock').textContent=stamp.format(now)+' · '+at(now)+' IST';
  $('#headline').innerHTML=urgent.length?'<em>'+urgent.length+'</em> shipment'+(urgent.length===1?' needs':'s need')+' review':'Rescue desk';
  $('#review').hidden=!urgent.length;
  $('#review').dataset.id=urgent[0]?.id||'';
  $('#longest').innerHTML=urgent.length?icon('clock')+'Longest wait <b>'+age(updated(urgent[0]))+'</b>':records.length?'No handoffs on this page':'Use the workspace controls to begin';
  $('#count').textContent=rows.length+' of '+records.length+' shipments on this page';
  $('#filters').classList.toggle('used',!!(reason||state));
  $('#clearInsight').hidden=!insightFilter;
  if(insightFilter)$('#clearInsight').textContent='Insights · '+insightFilter.name+'  ×';
  const names={All:'All shipments','Needs attention':'Review',Active:'Active',Closed:'Closed'};
  $('#tabs').innerHTML=Object.keys(tabs).map(k=>`<button class="${tab===k?'on':''} ${k==='Needs attention'?'review':''}" data-tab="${k}" aria-pressed="${tab===k}">${names[k]} <span>${filtered.filter(tabs[k]).length}</span></button>`).join('');
  $('#queue').innerHTML=rows.map(shipmentRow).join('') || empty(live&&!records.length?'Import an AWB or sync open reports to begin.':'No matches. Try clearing the filters.');
  $('#pages').hidden=total<=20;
  $('#pages').innerHTML=`<button data-act="prev" ${!offset?'disabled':''}>Previous</button><small>${offset+1}–${offset+records.length} / ${total}</small><button data-act="next" ${offset+20>=total?'disabled':''}>Next</button>`;
}
function historyView(){
  const items=records.flatMap(c=>c.events.map(e=>({c,e}))).sort((a,b)=>b.e.at-a.e.at);
  $('#history').innerHTML='<h1>Shipment activity</h1><div class="panel">'+(items.map(({c,e})=>
    `<button class="activity" data-id="${esc(c.id)}"><small>${age(e.at)}</small><b>${esc(alias(c))}</b><span>${esc(labels[e.type]||e.type.replaceAll('_',' '))}</span>${icon('next')}</button>`
  ).join('')||empty('No activity on this page.'))+'</div>';
}
function details(c) {
  const row=(a,b)=>`<div class="row"><span>${a}</span><strong>${esc(b)}</strong></div>`;
  const events=c.events.slice().reverse().map((e,i)=>{
    const write={write_requested:'Requested',write_verified:'Verified',write_uncertain:'Unverified'}[e.type];
    const text=write?write+' · '+(operations[e.detail]||e.detail):e.type==='agent' && i===c.events.length-2?'First outreach':labels[e.type]||e.type;
    return `<div class="trace">${esc(text)}<time>${at(e.at)}</time></div>`;
  }).join('');
  const decision=c.uncertain?'Check TMS history before taking any further action.':c.proposal?'Waiting for confirmation. No update has been sent to the TMS.':({
    waiting:'Waiting for a customer reply.',human:'The agent is paused. A person can reply here.',stopped:'Contact suppressed. No further outreach.',payment_pending:'Link sent. Payment is still pending.',resolved:'The TMS accepted this update.',closed:'Chat closed. No shipment change.',writing:'Checking the TMS response.'
  })[c.status];
  return `<div class="block"><h2>${icon('box')}Shipment details</h2>
  ${row('AWB',c.awb)}${row('Brand',c.brand)}${row('Destination',c.city)}${row('COD amount',c.amount!=null?'₹'+Number(c.amount).toLocaleString('en-IN'):'—')}${row('Attempt',c.attempt||1)}
  </div><div class="block"><h2>${icon('info')}Case status</h2><div class="callout"><b>${esc(c.proposal?operations[c.proposal]+' proposed':reasons[c.reason])}</b>${esc(decision)}</div></div>
  <div class="block"><h2>${icon('history')}Timeline</h2>${events}</div>`;
}
function bubbles(c,customer=false) {
  let previous='';
  return c.events.map(e=>{
    if (!['customer','agent','operator'].includes(e.type)) return '';
    const date=new Date(e.at).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short'});
    const day=date!==previous?`<div class="divider">${date} · IST</div>`:'';
    previous=date;
    const out=(e.type==='customer')===customer;
    const speaker=e.type==='customer'?(customer?'You':alias(c)):(e.type==='operator'?'Operations':'Relay agent');
    return day+`<div class="bubble ${out?'out':''}"><div class="meta">${e.type==='agent'?icon('bot'):''}${esc(speaker)} · ${at(e.at)}</div><div class="msg" dir="auto">${esc(e.detail)}</div></div>`;
  }).join('');
}
function compose(role) {
  const operator=role==='operator';
  return `<form data-compose="${role}"><div class="compose"><input id="${operator?'operatorText':'chatText'}" aria-label="${operator?'Operator message':'Customer message'}" placeholder="${operator?'Reply as operator…':'Type a message'}" maxlength="1200" required autocomplete="off"><button class="primary" aria-label="Send message">${icon('send')}</button></div></form>`;
}
const scrollEnd=el=>{el.scrollTop=el.scrollHeight;};
function renderThread(){
  const c=current();
  if(!c){
    $('#person').innerHTML='<button class="icon back" data-act="back">Back</button>';
    $('#messages').innerHTML=empty('Select a conversation to see the shipment history.');
    $('#controls').innerHTML='';$('#details').innerHTML='';return;
  }
  const human=c.status==='human', canTake=c.status==='waiting';
  const draft=$('#operatorText')?.dataset.id===c.id ? $('#operatorText').value:'';
  $('#person').innerHTML=`<div class="identity"><button class="icon back" data-act="back" aria-label="Back to conversations">${icon('back')}</button>${avatar(c)}
    <div><h2 class="clip">${esc(alias(c))}</h2>${small(langs[c.lang]+' · '+c.awb)}</div></div>
    <div class="actions">${(human&&!c.uncertain)||canTake?`<button class="toggle" data-act="${human?'resume':'take'}"><i>${icon(human?'bot':'user')}</i>${human?'Resume agent':'Take over'}</button>`:''}
    <button class="icon more" data-act="details" aria-label="Shipment details">${icon('info')}</button></div>`;
  $('#messages').innerHTML=bubbles(c);
  const label=human?'Operator in control':canTake?'Agent active':statuses[c.status];
  $('#controls').innerHTML=`<div class="row"><div><div class="agentline">${icon(human?'user':canTake?'bot':'check')}${esc(label)}</div>${small(c.proposal?'Waiting for confirmation':human?'Automated replies are paused':reasons[c.reason])}</div><button class="primary" data-act="phone">${icon('phone')}Customer chat</button></div>`+(human?'<div style="height:10px"></div>'+compose('operator'):'');
  if(human){$('#operatorText').value=draft;$('#operatorText').dataset.id=c.id;}
  $('#details').innerHTML=details(c);
  // The operator composer changes the height available for messages.
  scrollEnd($('#messages'));
}
function render() {
  const before=chosen;
  const focused=document.activeElement;
  const editing=focused.matches('#operatorText,#chatText');
  // A reply can resolve a filtered case. Keep its receipt in the open chat.
  if(!($('#workspace').classList.contains('opened')&&current())&&!visible().some(c=>c.id===chosen)) chosen=visible()[0]?.id;
  if(!chosen)$('#workspace').classList.remove('opened');
  renderMetrics();renderQueue();renderThread();
  if(dialog==='phone'&&$('#modal').open) { if(current()&&before===chosen) phone();else closeModal(); }
  if(dialog==='assistant'&&modal.dataset.caseId&&modal.dataset.caseId!==current()?.id) closeModal();
  if(editing && before===chosen){
    const input=document.getElementById(focused.id);
    if(input){
      input.focus({preventScroll:true});
      input.setSelectionRange(focused.selectionStart,focused.selectionEnd);
    }
  }
}
function resetFilters(){insightFilter=null;tab='All';state=reason=$('#search').value='';}

const modal=$('#modal');
function closeModal(){
  const wasChat=dialog==='phone';
  delete modal.dataset.caseId;
  dialog='';document.body.append($('#notice'));modal.close();modal.innerHTML='';
  if(wasChat&&!current()){
    $('#workspace').classList.remove('opened');render();
  }
}
function show(kind,title,html) {
  dialog=kind;
  document.body.append($('#notice'));
  modal.innerHTML=`<div class="modalBody"><div class="row"><h2>${esc(title)}</h2><button class="icon" aria-label="Close" data-act="close">${icon('close')}</button></div>${html}</div>`;
  if(!modal.open)modal.showModal();
}
function openAssistant(){
  const c=$('#workspace').classList.contains('opened')?current():null;
  const prompts=c?['Show timeline','Next step','Who needs review first?','Rescue rate']:
    ['Queue overview','Who needs review first?','Rescue rate','Cost per rescue'];
  show('assistant','Ask Relay',`<section class="advisor">
    <div class="scope">${live?'Sandbox':'Practice'} · ${esc(c?.awb||'Current page')} · Read only</div>
    <div class="answers" role="log" aria-label="Assistant conversation"></div>
    <div class="prompts">${prompts.map(q=>`<button type="button" data-question="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <form data-form="ask" class="compose"><input name="question" aria-label="Ask about operations" maxlength="180" autocomplete="off" required placeholder="Ask about a case or the queue"><button class="primary" aria-label="Ask question">${icon('send')}</button></form>
    <small>Local answers from this page. Closing clears this chat.</small>
  </section>`);
  modal.dataset.caseId=c?.id||'';
  ask(c?'What happened here?':'Queue overview',false);
  $('.advisor input').focus();
}
function ask(question,echo=true){
  if(dialog!=='assistant'||!question.trim())return;
  const log=$('.answers'), input=$('.advisor input');
  const selected=records.find(c=>c.id===modal.dataset.caseId);
  const reply=answer(question,records,selected);
  const message=document.createElement('div');
  message.innerHTML=(echo?`<div class="asked">${esc(question)}</div>`:'')+
    `<div class="answered">${esc(reply.text)}${reply.id&&reply.id!==selected?.id?`<button type="button" data-inspect="${esc(reply.id)}">Open shipment →</button>`:''}</div>`;
  log.append(message);
  if(log.children.length>10)log.firstElementChild.remove();
  scrollEnd(log);input.value='';input.focus({preventScroll:true});
}
$('#ask').onclick=openAssistant;
function phone(){
  const c=current();dialog='phone';
  const draft=$('#chatText')?.value||'';
  document.body.append($('#notice'));
  const canReply=['waiting','human','payment_pending'].includes(c.status);
  const quick=c.status==='human'?[]:c.status==='payment_pending'?['STOP']:c.proposal?
    [...{en:['Yes','No'],hi:['हाँ','नहीं'],hinglish:['Haan','Nahi'],ta:['ஆம்','இல்லை']}[c.lang],'STOP']:
    ({CUSTOMER_NOT_REACHABLE:['Tomorrow morning','Kal shaam ko'],ADDRESS_ISSUE:['Flat 21, Lake Road, near City Park, pincode 411021'],
      CUSTOMER_REFUSED:['Return the parcel','Kal subah aana'],COD_NOT_READY:['Can I pay online?','ஆன்லைனில் செலுத்தலாமா?'],
      FUTURE_DELIVERY_REQUESTED:['कल सुबह','Tomorrow evening']})[c.reason]||[];
  if(c.status==='waiting')quick.push('Talk to a person');
  modal.innerHTML=`<section class="phone"><div class="row"><div class="identity"><img src="/mark.svg" width="36" height="36" alt=""><div><h2>Dellivery support</h2>${small('Customer view · '+c.awb)}</div></div>
   <button aria-label="Close customer chat" data-act="close" class="icon">${icon('close')}</button></div>
   <div class="phoneLog">${bubbles(c,true)}</div>
   ${canReply?compose('customer').replace('<div class="compose">',`<div class="suggestions">${quick.map(s=>`<button type="button" data-quick="${esc(s)}">${esc(s)}</button>`).join('')}</div><div class="compose">`):empty(statuses[c.status])}
  </section>`;
  if(!modal.open)modal.showModal();
  if($('#chatText')){
    $('#chatText').value=draft;
    if(c.status==='payment_pending') {
      $('#chatText').placeholder='Payment pending · STOP to opt out';
      $('#chatText').pattern='[Ss][Tt][Oo][Pp]';
      $('#chatText').title='Only STOP is available while payment is pending.';
    }
    $('#chatText').focus();
  }
  scrollEnd($('.phoneLog'));
}
function select(name,title,map,value,all=false) {
  return `<label>${title}<select name="${name}">${all?'<option value="">All</option>':''}${Object.entries(map).map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
}
function form(id,body,title,extra=''){
  return `<form data-form="${id}">${body}<div class="actions">${extra}<button type="button" data-act="close">Cancel</button><button class="primary">${title}</button></div></form>`;
}
function switchView(showInsights,activity=false) {
  insights=showInsights;
  $('#workspace').classList.remove('opened');
  $('#inbox').classList.toggle('active',!insights&&!activity);
  $('#insights').classList.toggle('active',insights);
  $('#activity').classList.toggle('active',activity);
  $('#workspace').hidden=insights||activity;
  $('#history').hidden=!activity;
  for(const id of ['#metrics','#analysis','#insightTitle','#economics']) $(id).hidden=!insights;
  if(activity)historyView();
  window.scrollTo(0,0);
}
$('#activity').onclick=()=>switchView(false,true);
$('#sort').onclick=()=>{sort=sort===1?-1:1;renderQueue();notice(sort===1?'Oldest update first':'Newest update first')};
document.addEventListener('keydown',e=>{
  if(modal.open||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select'))return;
  if(e.key==='Escape'&&$('#workspace').classList.contains('opened'))$('#person .back').click();
  if(e.key==='/'&&$('#search').offsetWidth){e.preventDefault();$('#search').focus()}
});
function filters(){
  show('filter','Filter conversations',form('filter',select('reason','Failure reason',reasons,reason,true)+select('state','Status',statuses,state,true),'Apply','<button type="button" data-act="reset">Reset</button>'));
}
function scenario() {
  if(live) show('import','Import sandbox reports',form('import','<label>AWB<input name="awb" required placeholder="Shipment tracking number"></label>','Import')+`<button data-act="sync">Sync 3 open cases · Page ${page}</button>`);
  else show('new','New practice scenario',form('new',
    select('reason','Failure reason',reasons)+select('lang','Opening language',langs)+
    select('brand','Brand policy',{'boAt':'boAt · All actions','Pilot Direct':'Pilot Direct · Cash only'})+
    '<p>Pilot Direct sends prepaid requests and Tamil replies to a person. Use fictional details only. Try pincode 411021.</p>','Start chat'));
}
function mode() {
  show('mode',live?'Sandbox workspace':'Practice workspace',live?'<p>Using the configured TMS tenant. Confirmed actions update test shipments.</p><br><button data-act="logout">Back to practice</button>':
    '<p>Use Customer chat to play the customer. Try a correction before confirming, or take over as an operator and reply manually.</p><p>Fictional cases are private to this browser session. Pincode checks and write-backs are simulated. Please use fictional information.</p>'+
    (canConnect?form('connect','<label>Operator access token<input name="token" type="password" required autocomplete="off"></label>','Open sandbox'):'<p>Live sandbox access is disabled here.</p>'));
}
$('#new').onclick=scenario;
$('#mode').onclick=mode;
$('#filters').onclick=filters;
$('#inbox').onclick=()=>switchView(false);
$('#insights').onclick=()=>switchView(true);
$('#refresh').onclick=()=>refresh(true).then(()=>notice('Inbox refreshed')).catch(e=>notice(e.message));
$('#search').oninput=render;
modal.addEventListener('cancel',e=>{e.preventDefault();closeModal();});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  if(b.dataset.group){
    groupBy=b.dataset.group;
    renderMetrics();
    $('#analysis [aria-pressed="true"]').focus({preventScroll:true});
    return;
  }
  if(b.dataset.slice){
    const field=b.dataset.slice;
    const slice=slices(records,field,dimensions[field]).find(s=>s.value===b.dataset.value);
    if(!slice)return notice('This group is empty. Refresh the desk.');
    resetFilters();
    insightFilter={name:slice.name,matches:slice.matches};
    switchView(false);render();
    $('#clearInsight').focus();
    return;
  }
  if(b.dataset.question)return ask(b.dataset.question);
  if(b.dataset.inspect){
    const c=records.find(row=>row.id===b.dataset.inspect);
    closeModal();
    if(!c)return notice('Page changed. Refresh the desk.');
    returnY=window.scrollY;switchView(false);resetFilters();chosen=c.id;
    $('#workspace').classList.add('opened');render();return;
  }
  if(b.dataset.tab){tab=b.dataset.tab;state='';render();return;}
  if(b.dataset.id){
    returnY=window.scrollY;
    if(!$('#history').hidden)switchView(false);
    chosen=b.dataset.id;$('#workspace').classList.add('opened');render();window.scrollTo(0,0);return;}
  if(b.dataset.quick){await act({action:'customer',id:chosen,text:b.dataset.quick});return;}
  const a=b.dataset.act;
  try {
    switch(a){
      case 'take':case 'resume':await act({action:a,id:chosen});break;
      case 'phone':phone();break;
      case 'back':$('#workspace').classList.remove('opened');window.scrollTo(0,returnY);break;
      case 'details':show('detail','Shipment history',details(current()));break;
      case 'close':closeModal();break;
      case 'reset':resetFilters();sort=0;if(modal.open)closeModal();render();break;
      case 'attention':resetFilters();tab='Needs attention';$('#workspace').classList.remove('opened');switchView(false);render();break;
      case 'logout':auth='';offset=0;switchView(false);resetFilters();closeModal();await refresh(true);break;
      case 'sync':await act({action:'sync',page});break;
      case 'prev':case 'next':offset+=a==='next'?20:-20;resetFilters();await refresh(true);break;
    }
  } catch(err){notice(err.message);}
});
document.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy)return;
  const f=e.target, values=Object.fromEntries(new FormData(f));
  if(f.dataset.form==='ask')return ask(values.question);
  if(f.dataset.compose){
    const input=f.querySelector('input');
    if(input.value.trim())await act({action:f.dataset.compose,id:chosen,text:input.value});
  } else if(f.dataset.form==='filter'){
    reason=values.reason;state=values.state;tab='All';closeModal();render();
  } else if(f.dataset.form==='connect'){
    auth=values.token;offset=0;resetFilters();switchView(false);
    try{await refresh(true);closeModal();}catch(err){auth='';notice(err.message);await refresh();}
  } else {
    switchView(false);await act({action:f.dataset.form,...values});
  }
});
if(location.hash==='#insights')switchView(true);
refresh(true).catch(e=>notice(e.message));
setInterval(()=>{if(!document.hidden&&!busy)refresh()},8000);
