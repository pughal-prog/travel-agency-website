import { cookies } from "next/headers";

export const LANGS = { en: "English", ml: "മലയാളം", ta: "தமிழ்", te: "తెలుగు", hi: "हिन्दी" } as const;
export type Lang = keyof typeof LANGS;

// UI strings. Machine-drafted for ml/ta/te/hi: have a native speaker check them before launch (the brief's phase-3 gate).
const en = {
  packages: "Packages", fleet: "Fleet", calendar: "Calendar", offers: "Offers", contact: "Contact", bookNow: "Book now", planner: "Trip planner", stays: "Stays",
  eyebrow: "Tours and industrial visits · Kerala and Hyderabad", h1a: "The whole class.", h1b: "One date.", h1c: "Booked tonight.",
  heroSub: "Pick a trip, tell us how many are coming, and see which of our buses are free that day. You get the price straight away and lock the date with a 30% advance.",
  planTrip: "Plan a trip", whereTo: "Where to", anywhere: "Anywhere", travelDate: "Travel date", people: "People", seeTrips: "See trips and free buses",
  fleetWeeks: "Our fleet for the next three weeks", fullCalendar: "Full calendar", popular: "Trips colleges book with us most", allPackages: "All packages",
  checkDate: "Check your date", allDaysFree: "All {n} days must be free.", coloursShow: "Colours show how much of our fleet is free.",
  howMany: "How many people, including staff", pickDate: "Pick a date on the calendar.", checking: "Checking free buses…", busesForGroup: "Buses for your group",
  bookPay: "Book this, pay {amt} now", heldWhilePay: "Buses are held for you while you pay.", joinWaitlist: "Join the waitlist", customQuote: "Custom quote",
  pickupFrom: "Pickup city", pickupDefault: "Standard pickup", travelDays: "travel days", addInsurance: "Add travel insurance:", perPerson: "per person",
  hourByHour: "Hour by hour", included: "Included", notIncluded: "Not included", priceBySize: "Price by bus size", reviews: "What groups said",
  myBookings: "My bookings", signIn: "Sign in", language: "Language", trustLine: "Every date you see here is checked against the real calendar of our buses.",
};
type Dict = typeof en;

const ml: Dict = {
  packages: "പാക്കേജുകൾ", fleet: "വാഹനങ്ങൾ", calendar: "കലണ്ടർ", offers: "ഓഫറുകൾ", contact: "ബന്ധപ്പെടുക", bookNow: "ബുക്ക് ചെയ്യൂ", planner: "യാത്രാ പ്ലാനർ", stays: "താമസം",
  eyebrow: "ടൂറുകളും ഇൻഡസ്ട്രിയൽ വിസിറ്റുകളും · കേരളം, ഹൈദരാബാദ്", h1a: "ക്ലാസ് മുഴുവൻ.", h1b: "ഒരേ തീയതി.", h1c: "ഇന്ന് തന്നെ ബുക്ക് ചെയ്യാം.",
  heroSub: "ഒരു യാത്ര തിരഞ്ഞെടുക്കൂ, എത്ര പേർ വരുന്നു എന്ന് പറയൂ, ആ ദിവസം ഞങ്ങളുടെ ഏതൊക്കെ ബസുകൾ ഫ്രീ ആണെന്ന് കാണൂ. വില ഉടനെ അറിയാം, 30% അഡ്വാൻസ് നൽകി തീയതി ഉറപ്പിക്കാം.",
  planTrip: "യാത്ര പ്ലാൻ ചെയ്യൂ", whereTo: "എവിടേക്ക്", anywhere: "എവിടെയും", travelDate: "യാത്രാ തീയതി", people: "ആളുകൾ", seeTrips: "യാത്രകളും ഫ്രീ ബസുകളും കാണൂ",
  fleetWeeks: "അടുത്ത മൂന്ന് ആഴ്ചത്തെ ഞങ്ങളുടെ ബസുകൾ", fullCalendar: "മുഴുവൻ കലണ്ടർ", popular: "കോളേജുകൾ കൂടുതൽ ബുക്ക് ചെയ്യുന്ന യാത്രകൾ", allPackages: "എല്ലാ പാക്കേജുകളും",
  checkDate: "തീയതി പരിശോധിക്കൂ", allDaysFree: "{n} ദിവസവും ഫ്രീ ആയിരിക്കണം.", coloursShow: "ഞങ്ങളുടെ ബസുകളിൽ എത്രത്തോളം ഫ്രീ ആണെന്ന് നിറങ്ങൾ കാണിക്കുന്നു.",
  howMany: "സ്റ്റാഫ് ഉൾപ്പെടെ എത്ര പേർ", pickDate: "കലണ്ടറിൽ ഒരു തീയതി തിരഞ്ഞെടുക്കൂ.", checking: "ഫ്രീ ബസുകൾ പരിശോധിക്കുന്നു…", busesForGroup: "നിങ്ങളുടെ ഗ്രൂപ്പിനുള്ള ബസുകൾ",
  bookPay: "ബുക്ക് ചെയ്യൂ, ഇപ്പോൾ {amt} നൽകൂ", heldWhilePay: "പണമടയ്ക്കുമ്പോൾ ബസുകൾ നിങ്ങൾക്കായി മാറ്റിവയ്ക്കും.", joinWaitlist: "വെയിറ്റ്‌ലിസ്റ്റിൽ ചേരൂ", customQuote: "കസ്റ്റം ക്വോട്ട്",
  pickupFrom: "പിക്കപ്പ് നഗരം", pickupDefault: "സാധാരണ പിക്കപ്പ്", travelDays: "യാത്രാ ദിവസങ്ങൾ", addInsurance: "ട്രാവൽ ഇൻഷുറൻസ് ചേർക്കൂ:", perPerson: "ഒരാൾക്ക്",
  hourByHour: "മണിക്കൂർ തോറും", included: "ഉൾപ്പെടുന്നവ", notIncluded: "ഉൾപ്പെടാത്തവ", priceBySize: "ബസിന്റെ വലിപ്പം അനുസരിച്ച് വില", reviews: "ഗ്രൂപ്പുകൾ പറഞ്ഞത്",
  myBookings: "എന്റെ ബുക്കിംഗുകൾ", signIn: "സൈൻ ഇൻ", language: "ഭാഷ", trustLine: "ഇവിടെ കാണുന്ന ഓരോ തീയതിയും ഞങ്ങളുടെ ബസുകളുടെ യഥാർത്ഥ കലണ്ടറുമായി ഒത്തുനോക്കിയതാണ്.",
};
const ta: Dict = {
  packages: "பேக்கேஜ்கள்", fleet: "வாகனங்கள்", calendar: "நாள்காட்டி", offers: "சலுகைகள்", contact: "தொடர்பு", bookNow: "இப்போது புக் செய்", planner: "பயணத் திட்டம்", stays: "தங்குமிடம்",
  eyebrow: "சுற்றுலா மற்றும் தொழில்துறை பயணங்கள் · கேரளா, ஹைதராபாத்", h1a: "முழு வகுப்பும்.", h1b: "ஒரே தேதி.", h1c: "இன்றிரவே புக்.",
  heroSub: "ஒரு பயணத்தைத் தேர்ந்தெடுங்கள், எத்தனை பேர் வருகிறார்கள் என்று சொல்லுங்கள், அந்த நாளில் எங்கள் எந்த பேருந்துகள் காலியாக உள்ளன என்று பாருங்கள். விலை உடனே தெரியும், 30% முன்பணம் செலுத்தி தேதியை உறுதி செய்யலாம்.",
  planTrip: "பயணத்தைத் திட்டமிடுங்கள்", whereTo: "எங்கே", anywhere: "எங்கும்", travelDate: "பயண தேதி", people: "நபர்கள்", seeTrips: "பயணங்களும் காலி பேருந்துகளும்",
  fleetWeeks: "அடுத்த மூன்று வாரங்களுக்கான எங்கள் பேருந்துகள்", fullCalendar: "முழு நாள்காட்டி", popular: "கல்லூரிகள் அதிகம் புக் செய்யும் பயணங்கள்", allPackages: "அனைத்து பேக்கேஜ்கள்",
  checkDate: "தேதியைச் சரிபாருங்கள்", allDaysFree: "{n} நாட்களும் காலியாக இருக்க வேண்டும்.", coloursShow: "எங்கள் பேருந்துகள் எவ்வளவு காலியாக உள்ளன என்பதை நிறங்கள் காட்டுகின்றன.",
  howMany: "ஊழியர்கள் உட்பட எத்தனை பேர்", pickDate: "நாள்காட்டியில் ஒரு தேதியைத் தேர்ந்தெடுங்கள்.", checking: "காலி பேருந்துகளைச் சரிபார்க்கிறது…", busesForGroup: "உங்கள் குழுவுக்கான பேருந்துகள்",
  bookPay: "புக் செய்து இப்போது {amt} செலுத்துங்கள்", heldWhilePay: "நீங்கள் பணம் செலுத்தும் வரை பேருந்துகள் உங்களுக்காக வைக்கப்படும்.", joinWaitlist: "காத்திருப்புப் பட்டியலில் சேருங்கள்", customQuote: "தனிப்பயன் விலை",
  pickupFrom: "பிக்கப் நகரம்", pickupDefault: "வழக்கமான பிக்கப்", travelDays: "பயண நாட்கள்", addInsurance: "பயணக் காப்பீடு சேர்க்கவும்:", perPerson: "ஒருவருக்கு",
  hourByHour: "மணி நேர வாரியாக", included: "சேர்க்கப்பட்டவை", notIncluded: "சேர்க்கப்படாதவை", priceBySize: "பேருந்து அளவு வாரியாக விலை", reviews: "குழுக்கள் சொன்னவை",
  myBookings: "என் புக்கிங்குகள்", signIn: "உள்நுழை", language: "மொழி", trustLine: "இங்கே காணும் ஒவ்வொரு தேதியும் எங்கள் பேருந்துகளின் உண்மையான நாள்காட்டியுடன் சரிபார்க்கப்பட்டது.",
};
const te: Dict = {
  packages: "ప్యాకేజీలు", fleet: "వాహనాలు", calendar: "క్యాలెండర్", offers: "ఆఫర్లు", contact: "సంప్రదించండి", bookNow: "ఇప్పుడే బుక్ చేయండి", planner: "ట్రిప్ ప్లానర్", stays: "బస",
  eyebrow: "టూర్లు మరియు ఇండస్ట్రియల్ విజిట్లు · కేరళ, హైదరాబాద్", h1a: "మొత్తం క్లాస్.", h1b: "ఒకే తేదీ.", h1c: "ఈ రాత్రే బుక్.",
  heroSub: "ఒక ట్రిప్ ఎంచుకోండి, ఎంతమంది వస్తున్నారో చెప్పండి, ఆ రోజు మా ఏ బస్సులు ఖాళీగా ఉన్నాయో చూడండి. ధర వెంటనే తెలుస్తుంది, 30% అడ్వాన్స్‌తో తేదీని ఖరారు చేయవచ్చు.",
  planTrip: "ట్రిప్ ప్లాన్ చేయండి", whereTo: "ఎక్కడికి", anywhere: "ఎక్కడైనా", travelDate: "ప్రయాణ తేదీ", people: "వ్యక్తులు", seeTrips: "ట్రిప్‌లు, ఖాళీ బస్సులు చూడండి",
  fleetWeeks: "రాబోయే మూడు వారాలకు మా బస్సులు", fullCalendar: "పూర్తి క్యాలెండర్", popular: "కాలేజీలు ఎక్కువగా బుక్ చేసే ట్రిప్‌లు", allPackages: "అన్ని ప్యాకేజీలు",
  checkDate: "తేదీని చూడండి", allDaysFree: "{n} రోజులూ ఖాళీగా ఉండాలి.", coloursShow: "మా బస్సులు ఎంత ఖాళీగా ఉన్నాయో రంగులు చూపిస్తాయి.",
  howMany: "సిబ్బందితో కలిపి ఎంతమంది", pickDate: "క్యాలెండర్‌లో ఒక తేదీ ఎంచుకోండి.", checking: "ఖాళీ బస్సులను చూస్తోంది…", busesForGroup: "మీ గ్రూప్‌కు బస్సులు",
  bookPay: "బుక్ చేసి ఇప్పుడు {amt} చెల్లించండి", heldWhilePay: "మీరు చెల్లించే వరకు బస్సులు మీ కోసం ఉంచబడతాయి.", joinWaitlist: "వెయిట్‌లిస్ట్‌లో చేరండి", customQuote: "కస్టమ్ కోట్",
  pickupFrom: "పికప్ నగరం", pickupDefault: "సాధారణ పికప్", travelDays: "ప్రయాణ రోజులు", addInsurance: "ట్రావెల్ ఇన్సూరెన్స్ జోడించండి:", perPerson: "ఒక్కరికి",
  hourByHour: "గంట గంటకు", included: "కలిపి ఉన్నవి", notIncluded: "కలపనివి", priceBySize: "బస్సు సైజు వారీగా ధర", reviews: "గ్రూపులు చెప్పినది",
  myBookings: "నా బుకింగ్‌లు", signIn: "సైన్ ఇన్", language: "భాష", trustLine: "ఇక్కడ కనిపించే ప్రతి తేదీ మా బస్సుల అసలు క్యాలెండర్‌తో సరిచూసినది.",
};
const hi: Dict = {
  packages: "पैकेज", fleet: "गाड़ियाँ", calendar: "कैलेंडर", offers: "ऑफ़र", contact: "संपर्क", bookNow: "अभी बुक करें", planner: "ट्रिप प्लानर", stays: "ठहरने की जगह",
  eyebrow: "टूर और इंडस्ट्रियल विज़िट · केरल और हैदराबाद", h1a: "पूरी क्लास.", h1b: "एक तारीख.", h1c: "आज ही बुक.",
  heroSub: "ट्रिप चुनें, बताएँ कितने लोग आ रहे हैं, और देखें उस दिन हमारी कौन-सी बसें खाली हैं। कीमत तुरंत मिलती है और 30% एडवांस देकर तारीख पक्की कर सकते हैं।",
  planTrip: "ट्रिप प्लान करें", whereTo: "कहाँ", anywhere: "कहीं भी", travelDate: "यात्रा की तारीख", people: "लोग", seeTrips: "ट्रिप और खाली बसें देखें",
  fleetWeeks: "अगले तीन हफ़्तों के लिए हमारी बसें", fullCalendar: "पूरा कैलेंडर", popular: "कॉलेज सबसे ज़्यादा ये ट्रिप बुक करते हैं", allPackages: "सभी पैकेज",
  checkDate: "तारीख देखें", allDaysFree: "सभी {n} दिन खाली होने चाहिए।", coloursShow: "रंग बताते हैं कि हमारी कितनी बसें खाली हैं।",
  howMany: "स्टाफ़ सहित कितने लोग", pickDate: "कैलेंडर में तारीख चुनें।", checking: "खाली बसें देख रहे हैं…", busesForGroup: "आपके ग्रुप के लिए बसें",
  bookPay: "बुक करें, अभी {amt} दें", heldWhilePay: "भुगतान करते समय बसें आपके लिए रोकी जाती हैं।", joinWaitlist: "वेटलिस्ट में जुड़ें", customQuote: "कस्टम कोटेशन",
  pickupFrom: "पिकअप शहर", pickupDefault: "सामान्य पिकअप", travelDays: "यात्रा के दिन", addInsurance: "ट्रैवल इंश्योरेंस जोड़ें:", perPerson: "प्रति व्यक्ति",
  hourByHour: "घंटे-दर-घंटे", included: "शामिल", notIncluded: "शामिल नहीं", priceBySize: "बस के साइज़ के हिसाब से कीमत", reviews: "ग्रुप्स ने क्या कहा",
  myBookings: "मेरी बुकिंग", signIn: "साइन इन", language: "भाषा", trustLine: "यहाँ दिखने वाली हर तारीख हमारी बसों के असली कैलेंडर से जाँची गई है।",
};

const dicts: Record<Lang, Dict> = { en, ml, ta, te, hi };
export type T = Dict;

export async function getLang(): Promise<Lang> {
  const l = (await cookies()).get("lang")?.value;
  return l && l in LANGS ? (l as Lang) : "en";
}
export async function getT(): Promise<T> { return dicts[await getLang()]; }

/** Admin-entered translations of package title/summary, falling back to English. */
export function localize<P extends { title: string; summary: string | null; translations?: Record<string, { title?: string; summary?: string }> }>(p: P, lang: Lang): P {
  const tr = p.translations?.[lang];
  return tr ? { ...p, title: tr.title || p.title, summary: tr.summary || p.summary } : p;
}
