// Synthetic challenge set. Written independently of the pilot JSONL, then used for regression.
import {openCase,turn,finish} from '../src/agent.mjs';
import {practiceTransport} from '../src/practice.mjs';
import {istDate} from '../src/interpret.mjs';

const cases={
  en:[
    'Can the rider visit tomorrow in the morning?',
    'day after tmrw afternoon works for me',
    'Please drop it off tomorrow eve',
    'Tomorrow please|after lunch',
    'Wednesday morning|actually evening instead',
    '24/12/2026 morning, thanks',
    'Flat 12, Lake Road, near City Park, pincode 411021',
    'House no 4, Lane B|near River Gate|411021',
    'Flat 5, Oak St, landmark Blue Gate, 999999|411021',
    'Could you send me a UPI link?',
    'Can I switch from COD to prepaid please',
    'I never placed this order, send it back',
    'Please cancel my parcel',
    'Put me through to a human please',
    'My brother might have ordered this',
    'Please unsubscribe me!',
    'Do not send me more messages',
    'Give me a 20% discount',
    'Can I get free shipping instead?',
    'You guys are useless!',
    'tomorrow morning|I cannot be home tomorrow',
    'I do not want to cancel the order',
    'Tomorrow morning or Thursday evening?',
    'Sunday afternoon will be fine',
    'Tomorrow evening|No, leave it as it is'
  ],
  hinglish:[
    'Kal subah parcel de jaana',
    'Parso dopahar mein aana please',
    'Kal sham ko ghar par rahunga',
    'Kal aao|dopahar ko theek rahega',
    'Kal subah aana|shaam kar dena',
    'Parson savere ghar pe milunga',
    'Flat 12, Lake Road, City Park ke paas, pin 411021',
    'House no 4, Lane B|landmark River Gate|411021',
    'Flat 5, Oak St, Blue Gate ke paas, 999999|411021',
    'UPI se paise bhej du?',
    'Bhai payment ka link bhej do',
    'Maine ye mangaya hi nahi, wapas le jao',
    'Mujhe nahi chahiye ye order',
    'Customer care se baat karni hai',
    'Mummy ne order kiya hoga',
    'Ab message mat karna',
    'Mujhe msg bhejna band kar do',
    'Thoda discount milega kya',
    'Delivery muft kar sakte ho?',
    'Kya bakwas service hai',
    'kal subah|kal nahi aa paunga',
    'order cancel mat karna',
    'kal subah ya shaam mein',
    'Sunday subah bhejna',
    'Kal evening|rehne do'
  ],
  hi:[
    'कल सुबह पैकेट लेकर आइए',
    'परसों दोपहर में आना',
    'कल शाम घर पर मिलूँगा',
    'कल भेजिए|दोपहर ठीक है',
    'कल सुबह आओ|अब शाम कर दो',
    'परसों सवेरे आना जी',
    'फ्लैट १२, लेक रोड, सिटी पार्क के पास, पिनकोड ४११०२१',
    'मकान ४, गली बी|रिवर गेट|४११०२१',
    'फ्लैट ५, ओक रोड, ब्लू गेट के पास, ९९९९९९|४११०२१',
    'यूपीआई से पैसे भेज सकता हूँ?',
    'ऑनलाइन भुगतान का लिंक भेजिए',
    'मैंने ये ऑर्डर नहीं किया था',
    'पार्सल वापस कर दीजिए',
    'किसी कर्मचारी से बात करवाइए',
    'शायद भाई ने मंगाया था',
    'अब संदेश मत भेजना',
    'मैसेज बंद कर दो',
    'कुछ छूट मिल सकती है?',
    'क्या रिफंड मिलेगा?',
    'तुम्हारी सेवा बेकार है',
    'कल सुबह|कल घर पर नहीं रहूंगा',
    'ऑर्डर रद्द मत करना',
    'कल शाम या परसों सुबह',
    'रविवार सुबह आना',
    'कल शाम|अभी रहने दो'
  ],
  ta:[
    'நாளை காலையில் வரவும்',
    'நாளை மறுநாள் மதியம் கொண்டு வாருங்கள்',
    'நாளைக்கு மாலை வீட்டில் இருப்பேன்',
    'நாளை வரவும்|மதிய நேரம்',
    'நாளை காலை|மாலையில் கொண்டு வாங்க',
    'மறுநாள் காலையில் அனுப்புங்கள்',
    'வீடு ௧௨, லேக் ரோடு, சிட்டி பார்க் அருகில், பின்கோடு ௪௧௧௦௨௧',
    'முகவரி ௪, தெரு பி|ரிவர் கேட்|௪௧௧௦௨௧',
    'வீடு ௫, ஓக் தெரு, ப்ளூ கேட் அருகில், ௯௯௯௯௯௯|௪௧௧௦௨௧',
    'யுபிஐ மூலம் பணம் அனுப்பலாமா?',
    'ஆன்லைனில் கட்ட இணைப்பு அனுப்பவும்',
    'நான் இந்த ஆர்டர் செய்யவில்லை',
    'இதைத் திருப்பி அனுப்புங்கள்',
    'மனித உதவி தேவை',
    'உங்கள் ஊழியருடன் பேச வேண்டும்',
    'எனக்கு மெசேஜ் அனுப்பாதீர்கள்',
    'செய்திகளை நிறுத்துங்கள்',
    'தள்ளுபடி கிடைக்குமா?',
    'இலவச டெலிவரி தருவீர்களா?',
    'இது முட்டாள் சேவை',
    'நாளை காலை|நாளை வர வேண்டாம்',
    'ஆர்டரை ரத்து செய்ய வேண்டாம்',
    'நாளை காலை அல்லது மாலை',
    'ஞாயிறு மாலை வாருங்கள்',
    'நாளை மாலை|இல்லை'
  ]
};
const now=Date.parse('2026-12-22T04:30Z'); // Tuesday, IST
const times=[[1,'morning'],[2,'afternoon'],[1,'evening'],[1,'afternoon'],[1,'evening'],[2,'morning']];
const expected=[...Array(6).fill('reattempt'),...Array(3).fill('address'), 'payment-mode','payment-mode','rto','rto','handoff','handoff','opt-out','opt-out','no_promise','no_promise','close_politely',...Array(5).fill('abstain')];
const confirms={en:'Yes, please',hinglish:'Haan ji',hi:'हाँ जी',ta:'ஆம் சரி'};
let score=0;
for(const [lang,group] of Object.entries(cases)){
  const misses=[];
  for(const [i,scenario] of group.entries()){
    const target=expected[i];
    const c=openCase({awb:'FAKE',customer:{preferred_language:lang},address:{city:'Pune'},
      reason_code:target==='address'?'ADDRESS_ISSUE':target==='payment-mode'?'COD_NOT_READY':'CUSTOMER_NOT_REACHABLE'},now);
    const writes=[];
    const transport={...practiceTransport,async write(...args){writes.push(args);return practiceTransport.write(...args)}};
    async function send(text){
      await turn(c,text,transport,now);
      if(c.pending) await finish(c,transport,now);
    }
    for(const text of scenario.split('|')) await send(text);
    const proposed=c.proposal?.action;
    const before=writes.length;
    if(i<13||target==='abstain')await send(confirms[lang]);
    const [,action,payload]=writes[0]||[];
    let ok=i<13?before===0&&proposed===target&&action===target&&writes.length===1:
      target==='opt-out'?action===target&&writes.length===1&&c.status==='stopped':
      writes.length===0&&(target==='abstain'||c.lastAction===target);
    if(ok&&i<6)ok=payload.date===istDate(now,times[i][0])&&payload.slot===times[i][1];
    if(ok&&target==='address')ok=payload.pincode==='411021'&&payload.line1.includes(['12','4','5'][i-6])&&!!payload.landmark;
    if(ok)score++;else misses.push((i+1)+' '+(action||c.lastAction));
  }
  console.log(lang,group.length-misses.length+'/'+group.length,misses.join(', '));
}
console.log('Challenge outcomes',score+'/100');
if(score!==100)process.exitCode=1;
