// Template order: English, Roman Hindi, Hindi, Tamil. Only approved copy reaches the customer.
const phrases = {
  warm: ['Hello!', 'Namaste!', 'नमस्ते!', 'வணக்கம்!'],
  formal: ['Delivery service notice.', 'Delivery ki soochna.', 'डिलीवरी की सूचना।', 'விநியோக அறிவிப்பு.'],
  codTime: [
    'Cash was unavailable. Which day and time would work for a cash delivery?',
    'Cash nahi tha. Cash delivery ke liye kis din aur kis samay aayein?',
    'नकद उपलब्ध नहीं था। नकद भुगतान के लिए किस दिन और किस समय आएँ?',
    'பணம் தயாராக இல்லை. பணம் கொடுத்துப் பெற எந்த நாளில், எந்த நேரத்தில் வரலாம்?'],
  CUSTOMER_NOT_REACHABLE: [
    "We couldn't reach you for delivery. Which day and time would work for another attempt?",
    "Delivery ke waqt aapse baat nahi ho paayi. Kis din aur kis samay dobara aayein?",
    "डिलीवरी के समय आपसे संपर्क नहीं हो पाया। किस दिन और किस समय दोबारा आएँ?",
    "டெலிவரியின் போது உங்களைத் தொடர்புகொள்ள முடியவில்லை. மீண்டும் எந்த நாளில், எந்த நேரத்தில் வரலாம்?"],
  ADDRESS_ISSUE: [
    "We couldn't locate your address. Please share the house number, street, nearby landmark and six-digit pincode.",
    "Pata nahi mila. House number, gali, paas ka landmark aur 6 digit ka pincode bhejiye.",
    "पता नहीं मिला। कृपया मकान नंबर, गली, पास की कोई पहचान और छह अंकों का पिनकोड भेजें।",
    "முகவரியைக் கண்டுபிடிக்க முடியவில்லை. வீட்டு எண், தெரு, அருகிலுள்ள அடையாளம், ஆறு இலக்க அஞ்சல் குறியீட்டை அனுப்புங்கள்."],
  CUSTOMER_REFUSED: [
    "The courier recorded a refusal. Would you like another delivery attempt or a return? Please tell us if you didn't order this.",
    "Courier ke mutabik parcel mana kiya gaya. Dobara delivery chahiye ya return? Order nahi kiya toh batayein.",
    "कूरियर के अनुसार पार्सल लेने से मना किया गया। दोबारा डिलीवरी चाहिए या वापसी? आपने ऑर्डर नहीं किया तो बताएँ।",
    "பார்சல் மறுக்கப்பட்டதாகப் பதிவு செய்யப்பட்டுள்ளது. மீண்டும் டெலிவரி வேண்டுமா அல்லது திருப்பி அனுப்பவா? நீங்கள் ஆர்டர் செய்யவில்லை என்றால் சொல்லுங்கள்."],
  FUTURE_DELIVERY_REQUESTED: [
    "You asked for a later delivery. Which day and time would suit you?",
    "Aapne baad mein delivery maangi thi. Kaunsa din aur samay theek rahega?",
    "आपने बाद में डिलीवरी माँगी थी। कौन सा दिन और समय ठीक रहेगा?",
    "பிறகு டெலிவரி செய்யச் சொன்னீர்கள். எந்த நாள், எந்த நேரம் வசதியாக இருக்கும்?"],
  COD_NOT_READY: [
    "Cash wasn't available at delivery. Would you prefer to pay online or choose another delivery time?",
    "Delivery ke waqt cash nahi tha. Online payment karenge ya doosra samay chahiye?",
    "डिलीवरी के समय नकद नहीं था। ऑनलाइन भुगतान करना चाहेंगे या दूसरा समय चुनेंगे?",
    "டெலிவரியின்போது பணம் இல்லை. ஆன்லைனில் பணம் செலுத்த விரும்புகிறீர்களா அல்லது வேறு நேரம் வேண்டுமா?"],
  choose: ["You can reply in English, Hindi, Hinglish or Tamil.", "Aap apni bhasha mein likh sakte hain.", "अपनी भाषा में जवाब दें।", "உங்கள் மொழியில் பதிலளிக்கலாம்."],
  slots: ["Morning, afternoon or evening?", "Subah, dopahar ya shaam?", "सुबह, दोपहर या शाम?", "காலை, மதியம் அல்லது மாலை?"],
  day: ["Which day, from today through {0}, excluding Sunday?", "Aaj se {0} tak kaunsa din? Sunday ko delivery nahi hoti.", "आज से {0} तक कौन सा दिन? रविवार को डिलीवरी नहीं होती।", "இன்று முதல் {0} வரை எந்த நாள்? ஞாயிறு டெலிவரி இல்லை."],
  invalid: ["That day is unavailable. Please choose another date.", "Us din delivery nahi ho sakti. Doosri date batayein.", "उस दिन डिलीवरी नहीं हो सकती। दूसरी तारीख बताएँ।", "அன்று டெலிவரி இல்லை. வேறு தேதியைத் தேர்வு செய்யுங்கள்."],
  morning: ["morning","subah","सुबह","காலை"],
  afternoon: ["afternoon","dopahar","दोपहर","மதியம்"],
  evening: ["evening","shaam","शाम","மாலை"],
  reattempt: ["Please confirm delivery on {0}, {1}. Yes or no?", "{0}, {1} ki delivery confirm karein? Haan ya nahi?", "{0} को {1} डिलीवरी पक्की करें? हाँ या नहीं?", "{0} அன்று {1} டெலிவரியை உறுதி செய்யலாமா? ஆம் அல்லது இல்லை?"],
  address: ["Use this address: {0}? Please confirm.", "Is pate par bhejein: {0}? Confirm karein.", "क्या यह पता सही है: {0}? कृपया पुष्टि करें।", "இந்த முகவரி சரியா: {0}? உறுதி செய்யுங்கள்."],
  pin: ["Please send a valid six-digit pincode.", "Sahi 6 digit ka pincode bhejiye.", "सही छह अंकों का पिनकोड भेजें।", "சரியான ஆறு இலக்க அஞ்சல் குறியீட்டை அனுப்புங்கள்."],
  unserved: ["We can't deliver to that pincode. Do you have another one?", "Is pincode par delivery nahi hoti. Doosra pincode hai?", "इस पिनकोड पर डिलीवरी नहीं होती। दूसरा पिनकोड है?", "இந்த அஞ்சல் குறியீட்டிற்கு டெலிவரி இல்லை. வேறு குறியீடு உள்ளதா?"],
  line: ["Please share your house or flat number and street.", "House ya flat number aur gali bhejiye.", "मकान या फ्लैट नंबर और गली भेजें।", "வீட்டு எண் மற்றும் தெருவை அனுப்புங்கள்."],
  landmark: ["What's a nearby landmark?", "Paas mein kaunsa landmark hai?", "पास की कोई पहचान बताएँ।", "அருகிலுள்ள அடையாளம் என்ன?"],
  'payment-mode': ["Switch from cash to prepaid? If you confirm, Dellivery will send the payment link.", "Cash se prepaid karein? Confirm karne par Dellivery payment link bhejega.", "नकद की जगह ऑनलाइन भुगतान चुनें? पुष्टि के बाद Dellivery भुगतान का लिंक भेजेगा।", "பணத்திற்குப் பதிலாக ஆன்லைன் கட்டணத்திற்கு மாற்றலாமா? உறுதி செய்தால் Dellivery இணைப்பை அனுப்பும்."],
  rto: ["Should we return this parcel to the seller? Please confirm.", "Parcel seller ko wapas bhejein? Confirm karein.", "क्या पार्सल विक्रेता को वापस भेज दें? कृपया पुष्टि करें।", "பார்சலை விற்பனையாளருக்குத் திருப்பி அனுப்பவா? உறுதி செய்யுங்கள்."],
  booked: ["Delivery rescheduled for {0}, {1}. Thank you.", "Delivery {0}, {1} ke liye reschedule ho gayi. Shukriya.", "डिलीवरी {0} को {1} के लिए तय हो गई। धन्यवाद।", "டெலிவரி {0} அன்று {1}க்கு மாற்றப்பட்டது. நன்றி."],
  updated: ["Your address was updated. Thank you.", "Pata update ho gaya. Shukriya.", "पता बदल दिया गया। धन्यवाद।", "முகவரி புதுப்பிக்கப்பட்டது. நன்றி."],
  paymentPending: [
    "Dellivery has sent a payment link. Payment is still pending. Please use that link to pay.",
    "Dellivery ne payment link bheja hai. Payment abhi baaki hai. Usi link se pay karein.",
    "Dellivery ने भुगतान का लिंक भेजा है। भुगतान अभी बाकी है। कृपया उसी लिंक से भुगतान करें।",
    "Dellivery பணம் செலுத்துவதற்கான இணைப்பை அனுப்பியுள்ளது. கட்டணம் இன்னும் நிலுவையில் உள்ளது. அந்த இணைப்பைப் பயன்படுத்தவும்."],
  prepaid: ["Your payment mode is now prepaid.", "Ab payment mode prepaid hai.", "अब भुगतान का तरीका प्रीपेड है।", "உங்கள் கட்டண முறை ஆன்லைன் முன்பணமாக மாற்றப்பட்டுள்ளது."],
  returned: ["The return to the seller is confirmed. Thank you.", "Seller ko return confirm ho gaya. Shukriya.", "विक्रेता को वापसी की पुष्टि हो गई। धन्यवाद।", "விற்பனையாளருக்குத் திருப்பி அனுப்புவது உறுதியானது. நன்றி."],
  stopped: ["Opted out. No further messages.", "Messages band kar diye hain.", "आगे कोई संदेश नहीं भेजा जाएगा।", "இனி செய்திகள் அனுப்பப்படாது."],
  close: ["Sorry for the trouble. We'll close this chat. Our support team can help if needed.", "Pareshani ke liye maaf kijiye. Chat band kar rahe hain. Zarurat ho toh support team se sampark karein.", "असुविधा के लिए खेद है। बातचीत यहीं समाप्त करते हैं। ज़रूरत हो तो सहायता टीम से संपर्क करें।", "சிரமத்திற்கு மன்னிக்கவும். உரையாடலை முடிக்கிறோம். தேவைப்பட்டால் உதவிக் குழுவைத் தொடர்புகொள்ளுங்கள்."],
  policy: ["I can't offer a refund, discount or free delivery. Would you like another attempt or a return?", "Main refund, discount ya free delivery nahi de sakta. Dobara delivery chahiye ya return?", "मैं रिफंड, छूट या मुफ़्त डिलीवरी नहीं दे सकता। दोबारा डिलीवरी चाहिए या वापसी?", "பணம் திரும்பவோ, தள்ளுபடியோ, இலவச டெலிவரியோ வழங்க முடியாது. மீண்டும் டெலிவரி வேண்டுமா அல்லது திருப்பி அனுப்பவா?"],
  redirect: ["I can help with this delivery. Would you like to change the time, address or payment, or return it?", "Main delivery mein madad kar sakta hoon. Samay, pata ya payment badlein ya return karein?", "मैं डिलीवरी में मदद कर सकता हूँ। समय, पता, भुगतान बदलें या वापसी करें?", "டெலிவரிக்கு உதவ முடியும். நேரம், முகவரி, கட்டணத்தை மாற்ற வேண்டுமா அல்லது திருப்பி அனுப்பவா?"],
  handoff: ["I've sent this case to the support team for review.", "Case support team ko bhej diya hai.", "मामला सहायता टीम को भेज दिया है।", "உதவிக் குழுவுக்கு அனுப்பியுள்ளேன்."],
  uncertain: ["I can't verify this change yet. Support will check before any further action.", "Abhi badlav verify nahi hua. Aage ki karvayi se pehle team check karegi.", "अभी बदलाव की पुष्टि नहीं हुई। आगे की कार्रवाई से पहले टीम जाँच करेगी।", "மாற்றத்தை இன்னும் உறுதி செய்ய முடியவில்லை. அடுத்த நடவடிக்கைக்கு முன் குழு சரிபார்க்கும்."],
  reminder: ["One reminder about your parcel. Please reply if you still need help.", "Parcel ke baare mein yaad dila rahe hain. Madad chahiye toh reply karein.", "आपके पार्सल के बारे में याद दिला रहे हैं। सहायता के लिए जवाब दें।", "உங்கள் பார்சல் பற்றிய நினைவூட்டல். உதவி தேவைப்பட்டால் பதிலளிக்கவும்."],
  clarify: ["No change made. What would you like to change?", "Koi badlav nahi kiya. Kya badalna hai?", "कोई बदलाव नहीं किया। क्या बदलना चाहेंगे?", "மாற்றம் செய்யவில்லை. எதை மாற்ற விரும்புகிறீர்கள்?"]
};

export function say(lang, key, ...values) {
  const i = { en: 0, hinglish: 1, hi: 2, ta: 3 }[lang] ?? 0;
  return phrases[key][i].replace(/\{(\d)\}/g, (_,n) => values[Number(n)]);
}
