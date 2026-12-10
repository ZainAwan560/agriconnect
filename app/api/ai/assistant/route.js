import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Listing from "@/models/Listing";
import Warehouse from "@/models/Warehouse";
import Stock from "@/models/Stock";
import MandiRate from "@/models/MandiRate";
import WeatherAlert from "@/models/WeatherAlert";
import User from "@/models/User";
import Order from "@/models/Order";
import Bid from "@/models/Bid";

// POST /api/ai/assistant — AI Assistant USER KA MESSAGE parhta hai aur
// USI message ka jawab deta hai. Ye is ka ek hi usool hai:
//  - Salaam → sirf Walaikum Salam + "kya madad karoon?"
//  - "main kaun hoon?" → logged-in user ki apni pehchan (account se)
//  - "aap kaun hain?" → assistant ki pehchan
//  - "etc" → "etc" ke baare mein hi jawab (koi ghair-mutaliq stock dump nahi)
//  - Crop/stock sawal → LIVE Atlas data se: available hai ya NAHI, kitna,
//    price, freshness, kahan hai (sheher / farmer / warehouse), aur
//    khareedne ka tareeqa
//  - Mandi / weather / warehouse / loader / order / bid sawal → live data
//  - Aam sawal (duniya, maths, joke, koi bhi ek sentence) → USI ka jawab:
//    pehle deterministic aam jawab (maths, mashhoor aam sawal), phir agar
//    koi external AI API NAHI — har jawab local hai ya live Atlas data
//    karke USI ke baare mein ek wazeh sawal — kabhi bhi apni marzi ka
//    stock message nahi.
// Matching hamesha WORD BOUNDARY par hoti hai: "price" ke andar "rice"
// nahi dhoondha jata, aur "this"/"chahiye" ke andar "hi" salaam nahi banta.

// Warehouse model ko sirf REGISTER karne ke liye import kiya gaya hai:
// Mongoose populate("warehouse") usi model ko dhoondta hai, aur Next.js
// mein har route apna alag bundle hai — model wahan register nahi hota
// jahan wo import nahi hua. (Neeche HISSA 2 ke comment mein poori kahani.)
void Warehouse;

// ---------- language ----------
function detectLang(text) {
  if (/[؀-ۿ]/.test(text)) return "ur";
  const t = ` ${text.toLowerCase()} `;
  if (/( hai| hain| ho | mein| mujhe| mera| meri| mere| tum| aap| kaun| kon | batao| kitna| kitne| kitni| kya | chahiye| wala| wali| karo| nahi | ka hai| ki hai| fasal| gandum| gehu| chawal| tamatar| aloo| pyaz| makai| kahan| kab | kyun| milega| salaam| salam| assalam| alaikum| allah| hafiz| shukria| kaisa| kaise| haal| theek| acha| kuch| sakta| hoga| rahe| raha| liye| bhi | aur | se | par | ko | ne | ye | wo )/.test(t)) return "roman";
  return "en";
}

function words(raw) {
  return raw.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
}

/** Word-boundary match for Latin words, substring for Urdu script. */
function mentions(q, v) {
  if (/^[a-z0-9 ]+$/.test(v)) {
    const esc = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z])${esc}([^a-z]|$)`).test(q);
  }
  return q.includes(v);
}

// ---------- typo tolerance (ChatGPT-style samajh) ----------
// (1) MISSPELLING MAP: aam ghalat spellings pehle seedha kar di jati
// hain — "warehous" → warehouse, "kitny" → kitne, "hen" → hain,
// "prise" → price, "godown" → warehouse — taake intent regexes
// ghalat spelling par bhi wohi samjhein jo sahi spelling par
// samajhte hain.
// (2) LEVENSHTEIN fuzzy matching: fasal ke naam ki ghalat spelling
// ("weet", "rise", "tamato") live crops ke khilaf edit-distance se
// match hoti hai (neeche findCrop mein) — exact lafz na mile to bhi
// AI samajh jata hai ke kaun si fasal boli gayi hai.
const MISSPELLING_MAP = {
  warehous: "warehouse",
  warehose: "warehouse",
  wharehouse: "warehouse",
  warehoue: "warehouse",
  godown: "warehouse",
  godwon: "warehouse",
  godam: "warehouse",
  godaam: "warehouse",
  kitny: "kitne",
  kitni: "kitni",
  hen: "hain",
  hein: "hain",
  prise: "price",
  prce: "price",
  prisee: "price",
  qeemat: "price",
  qimat: "price",
  fasal: "fasal",
  fasil: "fasal",
  crope: "crop",
  croopes: "crops",
  stok: "stock",
  stck: "stock",
  availble: "available",
  availabe: "available",
  sastaa: "sasta",
  mehngaa: "mehnga",
  mahnga: "mehnga",
  ware: "warehouse",
};

/** Poore message par misspelling map lagata hai (word by word). */
function applyMisspellings(raw) {
  return raw
    .toLowerCase()
    .split(/(\s+)/)
    .map((part) => {
      const key = part.replace(/[^\p{L}\p{N}]/gu, "");
      const fixed = MISSPELLING_MAP[key];
      return fixed ? part.replace(key, fixed) : part;
    })
    .join("");
}

/** Classic Levenshtein edit distance — do lafzon ke darmiyan kitne
 * akshar badalne / jorne / hatane parte hain. */
function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

// ---------- crops ----------
const CROP_SYNONYMS = {
  wheat: ["gandum", "gandam", "gehun", "gehu", "genhu", "kanak", "گندم"],
  rice: ["chawal", "chaawal", "dhaan", "چاول"],
  corn: ["makai", "makkai", "makka", "maize", "مکئی"],
  maize: ["makai", "makkai", "makka", "corn", "مکئی"],
  tomatoes: ["tamatar", "tomato", "ٹماٹر"],
  tomato: ["tamatar", "tomatoes", "ٹماٹر"],
  potatoes: ["aloo", "aalu", "potato", "آلو"],
  potato: ["aloo", "aalu", "potatoes", "آلو"],
  onions: ["pyaz", "piyaz", "piyaaz", "onion", "پیاز"],
  onion: ["pyaz", "piyaz", "piyaaz", "onions", "پیاز"],
  sugarcane: ["ganna", "gana", "گنا"],
  cotton: ["kapas", "kapaas", "کپاس"],
  chillies: ["mirch", "mirchi", "chilli", "chili", "مرچ"],
  mustard: ["sarson", "sarso", "سرسوں"],
  mango: ["aam", "آم"],
  banana: ["kela", "keela", "کیلے"],
  apple: ["seb", "saib", "سیب"],
  orange: ["santra", "malta", "نارنگی"],
  lemon: ["nimbu", "lembu", "لیموں"],
  garlic: ["lehsan", "lahsun", "لہسن"],
  ginger: ["adrak", "ادرک"],
  barley: ["jau", "جو"],
  peas: ["matar", "مٹر"],
  chickpeas: ["chana", "channa", "چنا"],
  lentils: ["daal", "dal", "دال"],
  sunflower: ["surajmukhi", "سورج مکھی"],
};
const EXTRA_CROPS = ["Mango", "Banana", "Apple", "Orange", "Lemon", "Garlic", "Ginger", "Sugarcane", "Cotton", "Chillies", "Mustard", "Barley", "Peas", "Chickpeas", "Lentils", "Sunflower"];

function cropVariants(name) {
  const n = name.toLowerCase();
  const out = new Set([n]);
  if (n.endsWith("es")) out.add(n.slice(0, -2));
  if (n.endsWith("s")) out.add(n.slice(0, -1));
  const base = n.replace(/\(.*?\)/g, "").trim();
  if (base && base !== n) {
    out.add(base);
    if (base.endsWith("es")) out.add(base.slice(0, -2));
    if (base.endsWith("s")) out.add(base.slice(0, -1));
  }
  const inner = n.match(/\((.*?)\)/)?.[1];
  if (inner) out.add(inner);
  for (const v of CROP_SYNONYMS[n] || []) out.add(v);
  const singular = n.endsWith("es") ? n.slice(0, -2) : n.endsWith("s") ? n.slice(0, -1) : n;
  for (const v of CROP_SYNONYMS[singular] || []) out.add(v);
  for (const v of CROP_SYNONYMS[base] || []) out.add(v);
  return [...out];
}

// Ye aam lafz fuzzy crop match se bahar hain — warna "rate" ghalti
// se "rice" ban jata (levenshtein distance sirf 2 hai).
const FUZZY_STOP = new Set([
  "rate", "rates", "price", "prices", "loader", "order", "orders", "bids", "bid", "crop", "crops",
  "fasal", "faslein", "stock", "mandi", "kya", "hai", "hain", "kitna", "kitne", "kitni", "kaun",
  "kon", "batao", "available", "chahiye", "wala", "wali", "mein", "kahan", "kab", "kyun", "kaise",
  "user", "users", "total", "abhi", "sab", "acha", "warehouse", "city", "sheher", "live", "data",
]);

function findCrop(q, known) {
  for (const crop of known) {
    if (cropVariants(crop).some((v) => v.length >= 3 && mentions(q, v))) return crop;
  }
  // Fuzzy rasta: exact lafz na mile to har lafz ko live crops ke
  // variants se levenshtein distance par tol kar dekho — "weet"
  // Wheat se, "rise" Rice se aur "tamato" Tomatoes se sirf 1–2
  // aksharon ki doori par hain, is liye wahi fasal samjhi jayegi.
  for (const w of words(q)) {
    if (w.length < 4 || FUZZY_STOP.has(w) || !/^[a-z]+$/.test(w)) continue;
    let best = null;
    let bestD = 3;
    for (const crop of known) {
      for (const v of cropVariants(crop)) {
        if (v.length < 4 || !/^[a-z]+$/.test(v)) continue;
        const d = levenshtein(w, v);
        if (d < bestD) { bestD = d; best = crop; }
      }
    }
    if (best && bestD <= 2) return best;
  }
  return null;
}

function sameCrop(a, b) {
  const norm = (s) => {
    const n = s.toLowerCase().replace(/\(.*?\)/g, "").trim();
    return n.endsWith("es") ? n.slice(0, -2) : n.endsWith("s") ? n.slice(0, -1) : n;
  };
  return norm(a) === norm(b);
}

// ---------- chhote tay-shuda jawab (greeting / pehchan / etc) ----------
const GREETING_FILLER = new Set([
  "assalam", "assalamualaikum", "assalamu", "alaikum", "alaikom", "salam", "salaam", "aoa", "hello", "hi", "hey",
  "adaab", "adab", "walaikum", "wa", "o", "good", "morning", "afternoon", "evening", "bhai", "sir",
  "janab", "dost", "yaar", "warahmatullah", "warahmatullahi", "wabarakatuh", "barakatuh", "rahmatullah",
  "السلام", "علیکم", "عليكم", "سلام", "وعلیکم", "وعليكم", "ورحمة", "الله", "وبركاته",
  // Urdu-script salaam ke mukammal variants: السلام علیکم ورحمتہ اللہ
  // (وبرکاتہ) — ہ/ة aur ھ کی har shakl, taake poora salaam bhi sirf
  // salaam hi samjha jaye, koi aur sawal nahi.
  "ورحمتہ", "ورحمة", "اللہ", "اللّه", "وبرکاتہ", "وبركاتہ", "رحمتہ", "رحمة", "برکاتہ", "بركاتہ", "ورحمۃ",
]);

function isGreetingOnly(raw) {
  const ws = words(raw);
  if (ws.length === 0 || ws.length > 8) return false;
  const has = ws.some((w) => ["assalam", "assalamualaikum", "alaikum", "salam", "salaam", "aoa", "hello", "hi", "hey", "adaab", "السلام", "سلام"].includes(w));
  return has && ws.every((w) => GREETING_FILLER.has(w));
}

function isThanksOnly(raw) {
  const ws = words(raw);
  if (ws.length === 0 || ws.length > 5) return false;
  const fillers = ["thanks", "thank", "you", "shukria", "shukriya", "شکریہ", "bohat", "boht", "very", "much", "great", "nice", "ok", "okay", "acha", "achha", "theek", "hai", "so"];
  return ws.some((w) => ["thanks", "thank", "shukria", "shukriya", "شکریہ"].includes(w)) && ws.every((w) => fillers.includes(w));
}

function isEtcOnly(raw) {
  const ws = words(raw);
  if (ws.length === 0 || ws.length > 3) return false;
  const etcWords = new Set(["etc", "et", "cetera", "vagera", "vagaira", "wagera", "wagaira", "وغیرہ", "وغیره"]);
  return ws.every((w) => etcWords.has(w));
}

function isAckOnly(raw) {
  const ws = words(raw);
  if (ws.length === 0 || ws.length > 4) return false;
  const core = new Set(["ok", "okay", "acha", "achha", "theek", "thik", "good", "nice", "great", "perfect", "zabardast", "samajh", "ji", "jee", "han", "haan", "yes", "bilkul", "zaroor", "done", "alright", "fine", "wah", "ٹھیک", "اچھا", "جی", "ہاں", "سمجھ"]);
  const filler = new Set(["hai", "hain", "gaya", "gya", "aaya", "aagaya", "aa", "mujhe", "bohat", "boht"]);
  return ws.some((w) => core.has(w)) && ws.every((w) => core.has(w) || filler.has(w));
}

// ---------- aam sawal: maths + mashhoor aam maloomat ----------
/** "2 + 2", "5 x 3 kitna hota hai", "100 / 4" — sirf digits aur + - * / x
 * wale expression ko mehfooz tareeqe se hisaab karta hai. */
function tryArithmetic(raw) {
  const cleaned = raw.toLowerCase()
    .replace(/kitna hota hai|kitne hote hain|kitna hai|what is|what's|calculate|hisaab|jawab|batao|\?/g, " ")
    .replace(/×/g, "*").replace(/÷/g, "/").replace(/\bx\b/g, "*")
    .trim();
  if (!/^[\d\s+\-*/.()]+$/.test(cleaned) || !/\d\s*[+\-*/]\s*\d/.test(cleaned)) return null;
  try {
    const tokens = cleaned.replace(/([+\-*/()])/g, " $1 ").split(/\s+/).filter(Boolean);
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];
    function parseExpr() {
      let v = parseTerm();
      while (peek() === "+" || peek() === "-") { const op = next(); const r = parseTerm(); v = op === "+" ? v + r : v - r; }
      return v;
    }
    function parseTerm() {
      let v = parseFactor();
      while (peek() === "*" || peek() === "/") { const op = next(); const r = parseFactor(); v = op === "*" ? v * r : v / r; }
      return v;
    }
    function parseFactor() {
      const t = next();
      if (t === "(") { const v = parseExpr(); if (next() !== ")") throw new Error("paren"); return v; }
      if (t === "-") return -parseFactor();
      const n = Number(t);
      if (!Number.isFinite(n)) throw new Error("num");
      return n;
    }
    const value = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(value)) return null;
    const shown = Math.round(value * 100) / 100;
    return { expr: cleaned.replace(/\s+/g, " "), value: shown };
  } catch {
    return null;
  }
}

const GENERAL_FACTS = [
  [/capital of pakistan|pakistan (ka|ki) (capital|darul hukumat)|pakistan ka darul hukumat/, "The capital of Pakistan is Islamabad."],
  [/capital of india|india (ka|ki) capital/, "The capital of India is New Delhi."],
  [/largest city of pakistan|pakistan ka sab se bara sheher|biggest city of pakistan/, "Karachi is the largest city of Pakistan."],
  [/national language of pakistan|pakistan ki qaumi zaban/, "Urdu is the national language of Pakistan."],
  [/founder of pakistan|quaid.?e.?azam (kaun|kon)|bani.?e.?pakistan/, "Quaid-e-Azam Muhammad Ali Jinnah is the founder of Pakistan."],
  [/pakistan (kab|when) (bana|azad|independence)|independence day of pakistan/, "Pakistan came into being on 14 August 1947."],
  [/currency of pakistan|pakistan ki currency/, "Pakistan's currency is the Pakistani Rupee (PKR / Rs.)."],
];

const JOKES = [
  "Why did the scarecrow win an award? Because he was outstanding in his field! 😄",
  "Farmer ne apni murgi se kaha: 'Tum bohat anday deti ho!' Murgi boli: 'Shukria, ye to mera egg-xtra talent hai!' 😄",
  "What do you call a wheat field that tells jokes? A real corn-y comedian — sirf gandum wala version! 😄",
];

// ---------- main handler ----------
// ASAL BUG (live, 10 Dec 2026): purana handler SAB SE PEHLE connectDB()
// aur Listing/Stock/Mandi queries chalata tha — baghair kisi try/catch
// ke. Database se rabta ek baar bhi fail hota (Atlas / env / connection)
// to poora POST 500 ho jata, client ka r.json() fail hota, aur HAR
// message — salaam, "etc", pehchan, aam sawal, sab — ek hi
// "Network masla hai" ban jata, halanke un mein se zyada tar ko database
// chahiye hi nahi tha.
// NAYA TAREEQA — do hisse:
//  (1) LOCAL jawab: salaam, shukria, "etc", pehchan, alvida, maths, aam
//      maloomat (capital waghera) aur joke — ye baghair database aur
//      baghair kisi external AI API ke milte hain, is liye ye KABHI
//      fail nahi hote.
//  (2) LIVE DATA jawab: crop/stock/order/loader waghera Atlas se —
//      lekin hamesha try/catch ke andar; database fail ho to bhi jawab
//      JSON mein, ISI message ke baare mein aata hai — kabhi 500 nahi,
//      kabhi generic network error nahi.
export async function POST(req) {
  let message = "";
  let preferredLang = "";
  try {
    const body = await req.json().catch(() => ({}));
    message = String(body.message || "").trim();
    preferredLang = String(body.preferredLang || body.lang || "").trim().toLowerCase();
  } catch {
    message = "";
  }
  if (!message) return NextResponse.json({ reply: "Aap ne koi message nahi bheja — jo poochna hai, wo likh kar bhejein, main usi ka jawab doon ga." });
  // Typo tolerance: saari matching NORMALIZED message par hoti hai
  // (misspelling map laga kar) — asal message sirf jawab mein quote
  // karne ke liye mehfooz rehta hai.
  const normalized = applyMisspellings(message);
  const q = ` ${normalized} `;
  const qFlat = normalized;

  // Urdu mode: "mujhse Urdu mein baat karo" kaha jaye to jawab Urdu
  // script mein milta hai AUR mode chipak jata hai (sticky) — client
  // preferredLang bhejta hai, aur server cookie bhi set karta hai,
  // is liye baad wale messages bhi Urdu mein hi jawab pate hain jab
  // tak user English/Roman mein baat karne ko na kahe.
  const asksUrdu = /(urdu mein baat|urdu me baat|mujhse urdu|mujh se urdu|urdu mein jawab|urdu me jawab|urdu mein bolo|talk in urdu|speak in urdu|reply in urdu|اردو میں بات|اردو میں جواب|اردو میں بولو)/.test(qFlat) || /اردو/.test(message) && /(بات|جواب|بولو|بولیں)/.test(message);
  const asksOtherLang = /(english mein baat|english me baat|roman mein baat|roman urdu mein|talk in english|speak in english|انگریزی میں بات)/.test(qFlat);
  let cookieLang = "";
  try { cookieLang = req.cookies?.get?.("ai-lang")?.value || ""; } catch { cookieLang = ""; }
  const stickyUrdu = !asksOtherLang && (asksUrdu || preferredLang === "ur" || cookieLang === "ur");
  const lang = stickyUrdu ? "ur" : detectLang(message);

  const startsWithGreeting = ["assalam", "assalamualaikum", "alaikum", "salam", "salaam", "السلام"].includes(words(message)[0] || "");
  const done = (reply) => {
    const res = NextResponse.json({
      reply: startsWithGreeting && !/^(walaikum|وعلیکم)/i.test(reply) ? `${lang === "ur" ? "وعلیکم السلام! " : "Walaikum Salam! "}${reply}` : reply,
    });
    try {
      if (asksUrdu) res.cookies.set("ai-lang", "ur", { path: "/", maxAge: 60 * 60 * 24 * 30 });
      if (asksOtherLang) res.cookies.set("ai-lang", "", { path: "/", maxAge: 0 });
    } catch { /* cookie optional hai — client ka preferredLang hi kaafi hai */ }
    return res;
  };

  // Session sirf httpOnly cookie + JWT se milta hai — is ke liye database
  // NAHI chahiye, aur JWT ke andar user ka naam aur role pehle se hote
  // hain. Is liye pehchan wale jawab database ke baghair bhi mil sakte hain.
  let session = null;
  try { session = await getSessionUser(); } catch { session = null; }
  const sessionName = session?.name || "dost";

  // ---- HISSA 1: LOCAL jawab (koi database, koi external API nahi) ----
  if (isGreetingOnly(message)) {
    // Salaam ka jawab SIRF Walaikum Salam + "kya madad karoon?" hai —
    // is ke ilawa kuch nahi: na fasal ka sawal, na lambi pehchan.
    // Urdu script wala mukammal salaam (السلام علیکم ورحمتہ اللہ) bhi
    // yehi chhota jawab pata hai.
    return done(lang === "ur"
      ? "وعلیکم السلام! میں آپ کی کیا مدد کر سکتا ہوں؟"
      : lang === "roman"
        ? `Walaikum Salam, ${sessionName}! Main aap ki kya madad kar sakta hoon?`
        : `Walaikum Salam, ${sessionName}! How can I help you?`);
  }
  // "Mujhse Urdu mein baat karo" — jawab Urdu script mein, aur mode
  // chipak jata hai: done() cookie set karta hai aur client
  // preferredLang mehfooz kar leta hai, is liye aage ke messages bhi
  // Urdu mein jawab pate hain.
  if (asksUrdu) {
    return done("ٹھیک ہے! اب سے میں آپ سے اردو میں ہی بات کروں گا۔ جو پوچھنا ہو — کون سی فصلیں ہیں، کس کی قیمت کم یا زیادہ ہے، warehouse کون کون سے ہیں — بس اردو میں لکھ دیں، میں live data دیکھ کر اسی کا جواب دوں گا۔");
  }
  if (asksOtherLang) {
    return done(lang === "roman"
      ? "Theek hai! Ab se main aap se isi zabaan mein baat karoon ga jis mein aap likhein ge. Jo poochna hai, bas likh dein."
      : "Alright! From now on I will reply in the language you write in. Just write whatever you want to ask.");
  }
  if (isThanksOnly(message)) {
    return done(lang === "roman" || lang === "ur" ? "Khushi hui madad karke! Agar kisi aur cheez ke baare mein poochna ho to bas likh dein." : "You are welcome! If you want to ask about anything else, just write it.");
  }
  if (isEtcOnly(message)) {
    return done(lang === "ur"
      ? "آپ نے صرف \"وغیرہ\" (etc) لکھا ہے — یعنی \"اور اسی طرح کی باقی چیزیں\"۔ کون سی چیزوں کی بات ہو رہی ہے؟ جس فصل، rate یا بات کا ذکر تھا، وہ ایک جملے میں لکھ دیں — میں آپ کا message پڑھ کر اسی کا جواب دوں گا۔"
      : lang === "roman"
        ? "Aap ne sirf \"etc\" likha hai — matlab \"aur isi tarah ki baqi cheezein\". Kin cheezon ki baat ho rahi hai? Jis fasal, rate ya baat ka zikr tha, wo ek jumle mein likh dein — main aap ka message parh kar usi ka jawab doon ga."
        : "You wrote just \"etc\" — meaning \"and so on, and other similar things\". Which things did you mean? Write the crop, rate or topic you had in mind in one sentence — I read your message and answer exactly that.");
  }
  // "main kaun hoon?" — pehle database se poori pehchan (email/sheher) ki
  // koshish; database na mile to JWT wali pehchan (naam + role) hi jawab
  // hai; login hi na ho to imaandari se wahi kehna hai. Har soorat mein
  // jawab milta hai — error kabhi nahi.
  if (/(main kaun|mein kaun|mai kaun|main kon|mera naam|mera name|who am i|میں کون|میرا نام)/.test(qFlat)) {
    let full = null;
    try {
      await connectDB();
      if (session) full = await User.findById(session.sub).lean();
    } catch { full = null; }
    const roleLabel = { farmer: "Farmer / Seller", buyer: "Buyer / Customer", loader: "Loader / Transporter", warehouse: "Warehouse Manager", admin: "Admin" };
    if (full) {
      const rl = roleLabel[full.role] || full.role;
      return done(lang === "ur"
        ? `آپ ${full.name} ہیں — آپ یہاں ${rl} کے طور پر رجسٹرڈ ہیں${full.city ? `، ${full.city} سے` : ""}۔ Email: ${full.email}۔`
        : lang === "roman"
          ? `Aap ${full.name} hain — aap yahan ${rl} ke tor par registered hain${full.city ? `, ${full.city} se` : ""}. Email: ${full.email}.`
          : `You are ${full.name} — registered here as a ${rl}${full.city ? ` from ${full.city}` : ""}. Email: ${full.email}.`);
    }
    if (session) {
      const rl = roleLabel[session.role] || session.role;
      return done(lang === "roman" || lang === "ur"
        ? `Aap ${session.name} hain — aap yahan ${rl} ke tor par login hain. (Is waqt database se aap ki baqi tafseel — email/sheher — nahi parh saka, lekin aap ki pehchan yehi hai.)`
        : `You are ${session.name} — logged in here as a ${rl}. (I could not read the rest of your account details from the database just now, but this is your identity.)`);
    }
    return done(lang === "roman"
      ? "Aap abhi login nahi hain, is liye main aap ka naam ya account nahi dekh sakta. Login kar lein — phir yehi sawal poochein, main aap ke account se bata doon ga."
      : "You are not logged in right now, so I cannot see your name or account. Log in first, then ask this again and I will answer from your account.");
  }
  if (/(aap kaun|tum kaun|tum kon|aap kon|who are you|tumhara naam|aap ka naam|your name|آپ کون|تم کون)/.test(qFlat)) {
    return done(lang === "ur"
      ? `میں AgriConnect کا AI Assistant ہوں، ${sessionName}۔ میرا کام ہے آپ کا message پڑھ کر اسی کا جواب دینا — لائیو اسٹاک سے کسی فصل کی مقدار، قیمت، تازگی اور جگہ، loader کے rates، آپ کے order کی حالت، یا کوئی بھی سوال جو آپ پوچھیں۔`
      : lang === "roman"
        ? `Main AgriConnect ka AI Assistant hoon, ${sessionName}. Mera kaam hai aap ka message parh kar usi ka jawab dena — live stock se kisi fasal ki quantity, price, freshness aur jagah, loader ke rates, aap ke order ki halat, ya koi bhi sawal jo aap poochein. Batayein, kya poochna hai?`
        : `I am the AgriConnect AI Assistant, ${sessionName}. My job is to read your message and answer exactly that — from the live stock: a crop's quantity, price, freshness and where it is, loader rates, your order's status, or any other question you ask.`);
  }
  if (/\b(bye|goodbye)\b/.test(qFlat) || /(allah hafiz|khuda hafiz|alvida|good night|shab bakhair|اللہ حافظ|خدا حافظ|شب بخیر|الوداع)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Allah Hafiz, ${sessionName}! Apna khayal rakhein — jab bhi kisi cheez ki zaroorat ho, bas wapas aa kar yahan likh dein.`
      : `Allah Hafiz, ${sessionName}! Take care — whenever you need anything, just come back and write here.`);
  }
  if (isAckOnly(message)) {
    return done(lang === "roman" || lang === "ur"
      ? "Theek hai! Agar aur kuch zehen mein aaye — koi fasal, aap ka order, ya koi bhi sawal — bas yahan likh dein, main usi ka jawab doon ga."
      : "Alright! If anything else comes to mind — a crop, your order, or any question at all — just write it here and I will answer that.");
  }
  if (/(kya kar rahe|kya kar raha|what are you doing)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Main yahin hoon, ${sessionName} — aap jo bhi likhein, us ka jawab dene ke liye hazir hoon. Bas likh dein.`
      : `I am right here, ${sessionName} — ready to answer whatever you write. Just write it.`);
  }
  if (/(kya haal|kya hal|haal hai|hal hai|kaise ho|kese ho|how are you|کیسے ہو|کیا حال)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Main bilkul theek hoon, shukria ${sessionName}! Aap batayein, main aap ki kya madad karoon?`
      : `I am doing well, thank you ${sessionName}! How can I help you?`);
  }
  // Maths, aam maloomat aur joke bhi LOCAL hain — database se pehle.
  {
    const arith = tryArithmetic(message);
    if (arith) return done(`${arith.expr} = ${arith.value}`);
    for (const [re, fact] of GENERAL_FACTS) {
      if (re.test(qFlat)) return done(fact);
    }
    if (/(joke|lateefa|latifa|hansi|funny|مزاح|لطیفہ)/.test(qFlat)) {
      return done(JOKES[message.length % JOKES.length]);
    }
  }

  // ---- HISSA 2: LIVE DATA (Atlas) — hamesha try/catch ke andar ----
  // LIVE BUG (10 Dec 2026, dusri baar): dashboard aur /api/listings par
  // data aa raha tha, lekin AI ke HAR stock sawal par "database se rabta
  // nahi ho raha" aata tha. Asal wajah connection NAHI thi — is route ki
  // listings query `.populate("warehouse", …)` karti thi, lekin Warehouse
  // model is file mein import hi nahi tha. Next.js mein har route ek
  // alag serverless bundle hai: jo model import nahi hua, wo is function
  // ki Mongoose registry mein hota hi nahi, aur populate chalti hi
  // "Schema hasn't been registered for model \"Warehouse\"" throw kar
  // deti thi. /api/listings sirf seller populate karta hai (User har
  // jagah registered hai), is liye wahan sab theek tha; yahan ek hi
  // bada try/catch teeno queries (listings + stock + mandi) ko bandhe
  // hue tha, is liye ek populate ki ghalti poora live-data hissa maar
  // kar jhooti "database unreachable" report ban jati thi.
  // FIX: (1) Warehouse model upar import karke register kar diya;
  // (2) data ab LAYER BY LAYER load hota hai — pehle WOHI query jo
  // /api/listings (marketplace) chalata hai (sirf seller populate,
  // createdAt desc) — yehi is route ka asal data rasta hai; warehouse
  // ke naam us ke UPAR ek alag, optional enrichment hai jo fail ho to
  // listings phir bhi jawab deti hain; stock aur mandi bhi apne apne
  // try/catch mein hain taake ek query ki nakami baqi ko na mare.
  // "Database unreachable" wala jawab ab SIRF tab aata hai jab
  // marketplace wali asal query bhi kuch na la sake.
  let me = null;
  let listings = [];
  let stock = [];
  let mandi = [];
  let liveDataOk = false;
  try { await connectDB(); } catch { /* neeche liveDataOk false rahega */ }
  {
    try { me = session ? await User.findById(session.sub).lean() : null; } catch { me = null; }
    // ASAL QUERY — bilkul /api/listings wali: yehi dashboard/marketplace
    // par chalti hai aur yehi yahan stock ka jawab banati hai.
    try {
      listings = await Listing.find({ status: "active" })
        .populate("seller", "name city rating ratingCount verified")
        .sort({ createdAt: -1 })
        .lean();
      liveDataOk = true;
    } catch { listings = []; }
    // ENRICHMENT (optional): jin listings ka crop kisi warehouse mein
    // stored hai, un par warehouse ka naam sheher ke saath laga do.
    // Ye fail ho jaye to bhi upar wali listings bilkul kaam ki hain —
    // listingLine sirf naam na hone par "at the farm" kehti hai.
    if (liveDataOk) {
      try {
        const stored = await Listing.find({ status: "active", warehouse: { $ne: null } })
          .populate("warehouse", "name city")
          .select("warehouse")
          .lean();
        const whById = new Map(
          stored.filter((r) => r.warehouse).map((r) => [String(r._id), r.warehouse])
        );
        if (whById.size) {
          listings = listings.map((l) => {
            const w = whById.get(String(l._id));
            return w ? { ...l, warehouse: w } : l;
          });
        }
      } catch { /* warehouse ke naam optional hain */ }
      try {
        stock = await Stock.find({}).populate("warehouse", "name city").populate("owner", "name").lean();
      } catch {
        try { stock = await Stock.find({}).populate("owner", "name").lean(); } catch { stock = []; }
      }
      try { mandi = await MandiRate.find({}).lean(); } catch { mandi = []; }
    }
  }
  if (!liveDataOk) {
    // Database se rabta nahi hua — phir bhi jawab ISI message ke baare
    // mein, JSON mein, baghair kisi generic network error ke. Ghalat
    // number dene se behtar hai imaandari se ye kehna.
    return done(lang === "roman" || lang === "ur"
      ? `Aap ka message parh liya hai: "${message}" — is ka jawab live data (stock / rates / aap ke account) se aata hai, aur is waqt database se rabta nahi ho raha, is liye main andazay se koi number nahi doon ga. Thodi der baad yehi message dobara bhejein. Aur haan — salaam, pehchan, maths ya aam sawal (jaise Pakistan ka capital) ho to wo main baghair database ke bhi foran bata deta hoon.`
      : `I read your message: "${message}" — its answer comes from the live data (stock / rates / your account), and the database cannot be reached right now, so I will not guess a number. Please send the same message again in a little while. And yes — a greeting, who you are, maths, or a general question (like the capital of Pakistan) I can answer right away without the database.`);
  }
  const myName = me?.name || sessionName;

  try {

  // 1) Salaam → sirf salaam ka jawab.
  if (isGreetingOnly(message)) {
    return done(lang === "ur"
      ? "وعلیکم السلام! میں آپ کی کیا مدد کر سکتا ہوں؟"
      : lang === "roman"
        ? `Walaikum Salam, ${myName}! Main aap ki kya madad kar sakta hoon?`
        : `Walaikum Salam, ${myName}! How can I help you?`);
  }
  if (asksUrdu) {
    return done("ٹھیک ہے! اب سے میں آپ سے اردو میں ہی بات کروں گا۔ جو پوچھنا ہو — کون سی فصلیں ہیں، کس کی قیمت کم یا زیادہ ہے، warehouse کون کون سے ہیں — بس اردو میں لکھ دیں، میں live data دیکھ کر اسی کا جواب دوں گا۔");
  }
  if (isThanksOnly(message)) {
    return done(lang === "roman" || lang === "ur" ? "Khushi hui madad karke! Agar kisi aur cheez ke baare mein poochna ho to bas likh dein." : "You are welcome! If you want to ask about anything else, just write it.");
  }
  // 2) "etc" → usi lafz ke baare mein jawab.
  if (isEtcOnly(message)) {
    return done(lang === "ur"
      ? "آپ نے صرف \"وغیرہ\" (etc) لکھا ہے — یعنی \"اور اسی طرح کی باقی چیزیں\"۔ کون سی چیزوں کی بات ہو رہی ہے؟ جس فصل، rate یا بات کا ذکر تھا، وہ ایک جملے میں لکھ دیں — میں آپ کا message پڑھ کر اسی کا جواب دوں گا۔"
      : lang === "roman"
        ? "Aap ne sirf \"etc\" likha hai — matlab \"aur isi tarah ki baqi cheezein\". Kin cheezon ki baat ho rahi hai? Jis fasal, rate ya baat ka zikr tha, wo ek jumle mein likh dein — main aap ka message parh kar usi ka jawab doon ga."
        : "You wrote just \"etc\" — meaning \"and so on, and other similar things\". Which things did you mean? Write the crop, rate or topic you had in mind in one sentence — I read your message and answer exactly that.");
  }
  // 3) "main kaun hoon?" — PEHLE check karo, kyunke is mein "kaun" bhi
  // hai aur ye "aap kaun hain" se pehle aana chahiye.
  if (/(main kaun|mein kaun|mai kaun|main kon|mera naam|mera name|who am i|میں کون|میرا نام)/.test(qFlat)) {
    if (me) {
      const roleLabel = { farmer: "Farmer / Seller", buyer: "Buyer / Customer", loader: "Loader / Transporter", warehouse: "Warehouse Manager", admin: "Admin" }[me.role] || me.role;
      return done(lang === "ur"
        ? `آپ ${me.name} ہیں — آپ یہاں ${roleLabel} کے طور پر رجسٹرڈ ہیں${me.city ? `، ${me.city} سے` : ""}۔ Email: ${me.email}۔`
        : lang === "roman"
          ? `Aap ${me.name} hain — aap yahan ${roleLabel} ke tor par registered hain${me.city ? `, ${me.city} se` : ""}. Email: ${me.email}.`
          : `You are ${me.name} — registered here as a ${roleLabel}${me.city ? ` from ${me.city}` : ""}. Email: ${me.email}.`);
    }
    return done(lang === "roman"
      ? "Aap abhi login nahi hain, is liye main aap ka naam ya account nahi dekh sakta. Login kar lein — phir yehi sawal poochein, main aap ke account se bata doon ga."
      : "You are not logged in right now, so I cannot see your name or account. Log in first, then ask this again and I will answer from your account.");
  }
  // 4) "aap kaun hain?" — assistant ki pehchan.
  if (/(aap kaun|tum kaun|tum kon|aap kon|who are you|tumhara naam|aap ka naam|your name|آپ کون|تم کون)/.test(qFlat)) {
    return done(lang === "ur"
      ? `میں AgriConnect کا AI Assistant ہوں، ${myName}۔ میرا کام ہے آپ کا message پڑھ کر اسی کا جواب دینا — لائیو اسٹاک سے کسی فصل کی مقدار، قیمت، تازگی اور جگہ، loader کے rates، آپ کے order کی حالت، یا کوئی بھی سوال جو آپ پوچھیں۔`
      : lang === "roman"
        ? `Main AgriConnect ka AI Assistant hoon, ${myName}. Mera kaam hai aap ka message parh kar usi ka jawab dena — live stock se kisi fasal ki quantity, price, freshness aur jagah, loader ke rates, aap ke order ki halat, ya koi bhi sawal jo aap poochein. Batayein, kya poochna hai?`
        : `I am the AgriConnect AI Assistant, ${myName}. My job is to read your message and answer exactly that — from the live stock: a crop's quantity, price, freshness and where it is, loader rates, your order's status, or any other question you ask.`);
  }
  // 5) Allah Hafiz / bye.
  if (/\b(bye|goodbye)\b/.test(qFlat) || /(allah hafiz|khuda hafiz|alvida|good night|shab bakhair|اللہ حافظ|خدا حافظ|شب بخیر|الوداع)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Allah Hafiz, ${myName}! Apna khayal rakhein — jab bhi kisi cheez ki zaroorat ho, bas wapas aa kar yahan likh dein.`
      : `Allah Hafiz, ${myName}! Take care — whenever you need anything, just come back and write here.`);
  }
  if (isAckOnly(message)) {
    return done(lang === "roman" || lang === "ur"
      ? "Theek hai! Agar aur kuch zehen mein aaye — koi fasal, aap ka order, ya koi bhi sawal — bas yahan likh dein, main usi ka jawab doon ga."
      : "Alright! If anything else comes to mind — a crop, your order, or any question at all — just write it here and I will answer that.");
  }
  // 6) Kya haal / kya kar rahe ho — smalltalk, koi stock nahi.
  if (/(kya kar rahe|kya kar raha|what are you doing)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Main yahin hoon, ${myName} — aap jo bhi likhein, us ka jawab dene ke liye hazir hoon. Bas likh dein.`
      : `I am right here, ${myName} — ready to answer whatever you write. Just write it.`);
  }
  if (/(kya haal|kya hal|haal hai|hal hai|kaise ho|kese ho|how are you|کیسے ہو|کیا حال)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Main bilkul theek hoon, shukria ${myName}! Aap batayein, main aap ki kya madad karoon?`
      : `I am doing well, thank you ${myName}! How can I help you?`);
  }

  // ---------- live data ki tayyari ----------
  const knownCrops = [...new Set([...listings.map((l) => l.crop), ...stock.map((s) => s.crop), ...mandi.map((r) => r.crop), ...EXTRA_CROPS])];
  const knownCities = [...new Set([...listings.map((l) => l.city), ...mandi.map((r) => r.city)])];
  const crop = findCrop(qFlat, knownCrops);
  const city = knownCities.find((c) => mentions(qFlat, c.toLowerCase())) || null;
  const knowledgeAsk = /(uga|ugay|ugana|kasht|beej|bona|grow|growing|cultivat|recipe|pakay|pakana|cook|sehat|health|fayd|faida|benefit|vitamin|protein|calorie|history|origin|matlab|meaning|kya hota|kya hoti)/.test(qFlat);
  const qtyMatch = qFlat.match(/(\d[\d,]*)\s*(kg|kilo|kilogram)/);
  const requestedKg = qtyMatch ? parseInt(qtyMatch[1].replace(/,/g, ""), 10) : null;

  const listingLine = (l) => `• ${l.quantityKg.toLocaleString()} kg at Rs. ${l.pricePerKg}/kg — ${l.city}, farmer ${l.seller?.name || "Farmer"}, freshness ${l.freshness}%${l.warehouse ? `, stored at ${l.warehouse.name}` : ", at the farm"}${l.urgent ? " — URGENT SALE" : ""}`;

  // 6A) Kitne users / orders / bids hain — LIVE counts, Atlas se gin
  // kar. "Meri boli" jaisi zaati baat is se bahar hai (wo section 8
  // mein hai), ye sirf kul tadaad ka sawal hai.
  if (!knowledgeAsk && !crop && /(kitne|kitni|kitna|how many|total|count|کتنے)/.test(qFlat)
    && /(user|users|order|orders|bid|bids|boli|farmer|farmers|buyer|buyers|loader|loaders|manager)/.test(qFlat)
    && !/(meri|mera|mere|my )/.test(qFlat)) {
    let userCount = 0, farmerCount = 0, buyerCount = 0, loaderCount = 0, whCount = 0, orderCount = 0, bidCount = 0;
    try { userCount = await User.countDocuments({}); } catch { userCount = 0; }
    try { farmerCount = await User.countDocuments({ role: "farmer" }); } catch { farmerCount = 0; }
    try { buyerCount = await User.countDocuments({ role: "buyer" }); } catch { buyerCount = 0; }
    try { loaderCount = await User.countDocuments({ role: "loader" }); } catch { loaderCount = 0; }
    try { whCount = await User.countDocuments({ role: "warehouse" }); } catch { whCount = 0; }
    try { orderCount = await Order.countDocuments({}); } catch { orderCount = 0; }
    try { bidCount = await Bid.countDocuments({}); } catch { bidCount = 0; }
    const lines = [
      `• Kul users: ${userCount} (Farmer: ${farmerCount}, Buyer: ${buyerCount}, Loader: ${loaderCount}, Warehouse Manager: ${whCount})`,
      `• Kul orders: ${orderCount}`,
      `• Kul bids (boliyan): ${bidCount}`,
      `• Live crop listings: ${listings.length}`,
    ];
    return done(lang === "ur"
      ? `اس وقت live data کے مطابق:\n${lines.join("\n")}`
      : lang === "roman"
        ? `Is waqt live data ke mutabiq:\n${lines.join("\n")}`
        : `Right now, from the live data:\n${lines.join("\n")}`);
  }

  // 6B) "Kaun kaun si fasal hai" / "Abhi kitne crops hain" — AI KHUD
  // ja kar live stock dekhta hai: kul tadaad + har fasal ki list
  // (naam, quantity, price, sheher, freshness). Naam pooch kar wapas
  // nahi bhejna.
  if (!knowledgeAsk && !crop && /(fasal|crop|crops|listing)/.test(qFlat)
    && /(kaun|kon|kitne|kitni|list|batao|dikhao|hai|hain|available|abhi|saari|sari|sab|which|what|show|konsi|kaunsi)/.test(qFlat)
    && !/(cheapest|sasta|sasti|kam price|price kam|sab se kam|mehnga|mehngi|zyada price|price zyada|highest|best|behtareen|sab se achi|sab se achhi)/.test(qFlat)) {
    if (!listings.length) return done(lang === "ur"
      ? "اس وقت کوئی فصل live نہیں ہے — Marketplace خالی ہے۔ جیسے ہی کوئی farmer فصل list کرے گا، وہ یہاں نظر آئے گی۔"
      : lang === "roman"
        ? "Is waqt koi fasal live nahi hai — Marketplace khaali hai. Jaise hi koi farmer fasal list karega, wo yahan nazar aayegi."
        : "No crop is live right now — the Marketplace is empty. As soon as a farmer lists a crop, it will show here.");
    const byCrop = new Map();
    for (const l of listings) {
      const c = byCrop.get(l.crop) || { kg: 0, n: 0, min: l.pricePerKg, max: l.pricePerKg, cities: new Set(), fresh: 0 };
      c.kg += l.quantityKg; c.n += 1;
      c.min = Math.min(c.min, l.pricePerKg); c.max = Math.max(c.max, l.pricePerKg);
      c.cities.add(l.city); c.fresh = Math.max(c.fresh, l.freshness);
      byCrop.set(l.crop, c);
    }
    const totalKg = listings.reduce((s, l) => s + l.quantityKg, 0);
    const lines = [...byCrop.entries()].map(([c, t]) => `• ${c}: ${t.kg.toLocaleString()} kg, ${t.min === t.max ? `Rs. ${t.min}/kg` : `Rs. ${t.min}–${t.max}/kg`}, ${t.n} listing(s) — ${[...t.cities].join(", ")}, freshness up to ${t.fresh}%`);
    return done(lang === "ur"
      ? `اس وقت کل ${byCrop.size} طرح کی فصلیں live ہیں (${listings.length} listings، کل ${totalKg.toLocaleString()} kg):\n${lines.join("\n")}\n\nکسی ایک فصل کی پوری تفصیل چاہیے تو بس اس کا نام لکھ دیں۔`
      : lang === "roman"
        ? `Is waqt kul ${byCrop.size} tarah ki faslein live hain (${listings.length} listings, kul ${totalKg.toLocaleString()} kg):\n${lines.join("\n")}\n\nKisi ek fasal ki poori tafseel chahiye to bas us ka naam likh dein.`
        : `Right now ${byCrop.size} kinds of crops are live (${listings.length} listings, ${totalKg.toLocaleString()} kg in total):\n${lines.join("\n")}\n\nFor full details of one crop, just write its name.`);
  }

  // 6C) Sab se kam price / sab se zyada price / sab se achi fasal —
  // teeno LIVE listings se hisaab karke: cheapest = sab se kam
  // pricePerKg, mehngi = sab se zyada pricePerKg, best = sab se
  // zyada freshness, phir sab se zyada quantity.
  {
    const cheapestIntent = /(cheapest|sasta|sasti|saste|kam price|price kam|sab se kam|lowest price|سستا|سستی|کم قیمت)/.test(qFlat);
    const expensiveIntent = /(expensive|mehnga|mehngi|mehnge|zyada price|price zyada|highest price|sab se mehnga|مہنگا|مہنگی)/.test(qFlat)
      || (/(sab se zyada|sab se ziada)/.test(qFlat) && !/(fresh|taaza|taza)/.test(qFlat));
    const bestIntent = /(best|behtareen|sab se achi|sab se achhi|sab se acha|sab se achha|achi fasal|achhi fasal|بہترین|اچھی فصل)/.test(qFlat);
    if (!knowledgeAsk && (cheapestIntent || expensiveIntent || bestIntent)) {
      if (!listings.length) return done(lang === "roman" || lang === "ur"
        ? "Is waqt Marketplace par koi fasal listed nahi hai — live stock khaali hai, is liye price ka muqabla nahi ho sakta."
        : "No crop is listed on the Marketplace right now — the live stock is empty, so prices cannot be compared.");
      if (bestIntent && !cheapestIntent && !expensiveIntent) {
        const best = [...listings].sort((a, b) => (b.freshness - a.freshness) || (b.quantityKg - a.quantityKg)).slice(0, 3);
        return done(lang === "ur"
          ? `تازگی (freshness) اور مقدار کے حساب سے اس وقت سب سے اچھی فصل ہے:\n${best.map(listingLine).join("\n")}`
          : lang === "roman"
            ? `Freshness aur quantity ke hisaab se is waqt sab se achi fasal ye hai:\n${best.map(listingLine).join("\n")}`
            : `By freshness and quantity, the best crop right now is:\n${best.map(listingLine).join("\n")}`);
      }
      if (expensiveIntent && !cheapestIntent) {
        const top = [...listings].sort((a, b) => b.pricePerKg - a.pricePerKg).slice(0, 3);
        return done(lang === "ur"
          ? `اس وقت سب سے زیادہ قیمت والی فصل ہے:\n${top.map(listingLine).join("\n")}`
          : lang === "roman"
            ? `Is waqt sab se zyada price wali fasal ye hai:\n${top.map(listingLine).join("\n")}`
            : `The most expensive crop right now is:\n${top.map(listingLine).join("\n")}`);
      }
      const cheap = [...listings].sort((a, b) => a.pricePerKg - b.pricePerKg).slice(0, 3);
      return done(lang === "ur"
        ? `اس وقت سب سے کم قیمت والی فصل ہے:\n${cheap.map(listingLine).join("\n")}`
        : lang === "roman"
          ? `Is waqt sab se kam price wali fasal ye hai:\n${cheap.map(listingLine).join("\n")}`
          : `The cheapest crop right now is:\n${cheap.map(listingLine).join("\n")}`);
    }
  }

  // 6D) "Kaun kaun se warehouse hain" — LIVE warehouses ki list:
  // naam, sheher, capacity aur is waqt stored kg (live stock se).
  if (!knowledgeAsk && !crop && /(warehouse)/.test(qFlat)
    && /(kaun|kon|kitne|kitni|list|batao|dikhao|kahan|hain|hai|which|show|available)/.test(qFlat)
    && !/(mein kya|kya para|andar kya)/.test(qFlat)) {
    let warehouses = [];
    try { warehouses = await Warehouse.find({}).sort({ city: 1 }).lean(); } catch { warehouses = []; }
    const storedByWh = new Map();
    for (const r of stock) {
      const key = r.warehouse?.name || "Warehouse";
      storedByWh.set(key, (storedByWh.get(key) || 0) + r.quantityKg);
    }
    if (!warehouses.length && storedByWh.size) {
      const lines = [...storedByWh.entries()].map(([nm, kg]) => `• ${nm}: ${kg.toLocaleString()} kg stored`);
      return done(lang === "roman" || lang === "ur"
        ? `Is waqt in warehouses mein stock para hai:\n${lines.join("\n")}`
        : `Stock is currently stored in these warehouses:\n${lines.join("\n")}`);
    }
    if (!warehouses.length) return done(lang === "ur"
      ? "اس وقت کوئی warehouse رجسٹرڈ نہیں ہے — میں نے ابھی live data چیک کیا ہے۔"
      : lang === "roman"
        ? "Is waqt koi warehouse registered nahi hai — maine abhi live data check kiya hai."
        : "No warehouse is registered right now — I checked the live data just now.");
    const lines = warehouses.map((w) => {
      const storedKg = storedByWh.get(w.name) || 0;
      const freeKg = Math.max(0, (w.capacityKg || 0) - storedKg);
      return `• ${w.name} — ${w.city}${w.address ? `, ${w.address}` : ""}: capacity ${(w.capacityKg || 0).toLocaleString()} kg, abhi stored ${storedKg.toLocaleString()} kg, khaali ${freeKg.toLocaleString()} kg`;
    });
    return done(lang === "ur"
      ? `اس وقت کل ${warehouses.length} warehouses ہیں:\n${lines.join("\n")}`
      : lang === "roman"
        ? `Is waqt kul ${warehouses.length} warehouses hain:\n${lines.join("\n")}`
        : `There are ${warehouses.length} warehouses right now:\n${lines.join("\n")}`);
  }

  // 7) Mera order — sirf logged-in user ke apne orders.
  if (/(mera order|mere order|my order|order kahan|order ka status|order status|meri delivery|my delivery|میرا آرڈر)/.test(qFlat)) {
    if (!me) return done("Ye aap ke account ki baat hai — pehle login karein, phir apne portal mein yehi sawal poochein, main aap ke apne orders se jawab doon ga.");
    const mine = me.role === "farmer"
      ? await Order.find({ seller: me._id }).sort({ createdAt: -1 }).limit(3).lean()
      : await Order.find({ buyer: me._id }).sort({ createdAt: -1 }).limit(3).lean();
    if (!mine.length) return done(lang === "roman" || lang === "ur"
      ? "Aap ka abhi tak koi order nahi hai — maine check kiya hai. Pehla order karne ke liye Marketplace kholein, fasal choose karein aur Buy Now dabayein."
      : "You have no orders yet — I checked. To place your first order, open the Marketplace, pick a crop and tap Buy Now.");
    const lines = mine.map((o) => `• ${o.crop} ${o.quantityKg.toLocaleString()} kg, Rs. ${o.totalAmount.toLocaleString()} — status: ${o.status}, payment: ${o.paymentStatus === "released" ? "farmer ko release ho chuki" : o.paymentStatus === "refunded" ? "refund ho gayi" : "AgriConnect ke paas held (mehfooz)"}`);
    return done(`${lang === "roman" || lang === "ur" ? "Aap ke latest orders ye hain:" : "Your latest orders are:"}\n${lines.join("\n")}\n\n${lang === "roman" || lang === "ur" ? "Poori detail ke liye My Orders → View Full Order Details kholein." : "For full details, open My Orders → View Full Order Details."}`);
  }

  // 8) Meri boli / bids — role ke hisaab se.
  if (/(meri boli|mera bid|my bid|boli aayi|boli aai|kitni boli|bid ka status|میری بولی)/.test(qFlat) || (me?.role === "farmer" && /(boli|bid|بولی)/.test(qFlat) && !/(lagani|lagana|how to|kaise lag)/.test(qFlat))) {
    if (!me) return done("Ye aap ke account ki baat hai — pehle login karein, phir apne portal mein yehi sawal poochein.");
    if (me.role === "farmer") {
      const myListings = await Listing.find({ seller: me._id }).lean();
      const ids = myListings.map((l) => l._id);
      let received = await Bid.find({ listing: { $in: ids } }).sort({ createdAt: -1 }).populate("buyer", "name").lean();
      if (crop) received = received.filter((b) => { const l = myListings.find((x) => String(x._id) === String(b.listing)); return l ? sameCrop(l.crop, crop) : false; });
      if (!received.length) return done(lang === "roman" || lang === "ur"
        ? "Aap ki listing par abhi tak koi boli nahi aayi — maine abhi check kiya hai. Jaise hi koi buyer boli lagayega, wo Active Bids mein nazar aayegi."
        : "No buyer has bid on your listing yet — I checked just now. When a buyer bids, it will show in Active Bids.");
      const lines = received.slice(0, 5).map((b) => {
        const l = myListings.find((x) => String(x._id) === String(b.listing));
        return `• ${l?.crop || "Crop"}: ${b.buyer?.name || "Buyer"} — Rs. ${b.amountPerKg}/kg (total Rs. ${b.totalAmount.toLocaleString()}) — ${b.status}`;
      });
      return done(`Aap ki listings par total ${received.length} boli(yan) aayi hain:\n${lines.join("\n")}\n\nAccept ya reject karne ke liye Farmer portal mein Active Bids kholein.`);
    }
    const myBids = await Bid.find({ buyer: me._id }).sort({ createdAt: -1 }).limit(4).populate("listing", "crop").lean();
    if (!myBids.length) return done(lang === "roman" || lang === "ur"
      ? "Aap ne abhi tak koi boli nahi lagayi — maine check kiya hai. Marketplace mein kisi fasal ki listing khol kar Place Bid se apni price laga sakte hain."
      : "You have not placed any bid yet — I checked. Open any crop listing in the Marketplace and use Place Bid.");
    const lines = myBids.map((b) => `• ${b.listing?.crop || "Crop"}: Rs. ${b.amountPerKg}/kg (total Rs. ${b.totalAmount.toLocaleString()}) — ${b.status}`);
    return done(`${lang === "roman" || lang === "ur" ? "Aap ki latest boliyan:" : "Your latest bids:"}\n${lines.join("\n")}`);
  }

  // 9) Loaders — asal registered loaders, un ke apne rates.
  if (!knowledgeAsk && /(loader|truck|gaari|gari|transport|kiraya|گاڑی|لوڈر)/.test(qFlat)) {
    const loaders = await User.find({ role: "loader", status: "active" }).sort({ ratePerKg: 1 }).lean();
    if (!loaders.length) return done(lang === "roman" || lang === "ur"
      ? "Is waqt koi loader registered nahi hai — maine abhi check kiya hai."
      : "No loader is registered right now — I checked just now.");
    const lines = loaders.slice(0, 5).map((l) => `• ${l.name} (${l.city}) — ${[l.vehicleType || null, l.vehicleCapacityKg > 0 ? `capacity ${l.vehicleCapacityKg.toLocaleString()} kg` : null, l.ratePerKg > 0 ? `rate Rs. ${l.ratePerKg}/kg` : "rate abhi set nahi kiya"].filter(Boolean).join(", ")}`);
    return done(`${lang === "roman" || lang === "ur" ? `Is waqt ${loaders.length} loader available hain, har ek ka apna rate hai:` : `There are ${loaders.length} loaders available right now:`}\n${lines.join("\n")}\n\nLoader choose karne ke liye: My Orders → View Full Order Details kholein, wahan rates compare karke loader chun lein.`);
  }

  // 10) Payment ka tareeqa.
  if (!crop && /(payment|paisay|paise|pesa|raqam|jazzcash|easypaisa|ادائیگی|رقم|پیسے)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? "Payment is tarah hoti hai:\n• Buy Now ke waqt aap JazzCash, Easypaisa, Bank Transfer, Card ya Cash on Delivery choose karte hain\n• Aap ki raqam AgriConnect ke paas mehfooz (held) rehti hai — farmer ko foran nahi jati\n• Jab loader fasal pohncha deta hai aur delivery complete ho jati hai, tab hi raqam farmer ko release hoti hai\nApne order ki payment status dekhne ke liye My Orders → View Full Order Details kholein."
      : "Payment works like this:\n• At Buy Now you choose JazzCash, Easypaisa, Bank Transfer, Card or Cash on Delivery\n• Your money stays safely HELD with AgriConnect — it does not go to the farmer straight away\n• Only when the loader delivers the crop and the delivery is complete is the payment RELEASED to the farmer\nTo see your order's payment status, open My Orders → View Full Order Details.");
  }

  // 11) Mandi rates — agar ek crop poochha hai to sirf usi ke rates.
  if (/(mandi|منڈی)/.test(qFlat)) {
    if (crop) {
      const mine = mandi.filter((r) => sameCrop(r.crop, crop));
      if (!mine.length) return done(lang === "roman" || lang === "ur"
        ? `${crop} ka mandi rate is waqt board par maujood nahi hai — maine abhi live board check kiya hai.`
        : `There is no mandi rate for ${crop} on the board right now — I checked the live board just now.`);
      const ls = listings.filter((l) => sameCrop(l.crop, crop));
      const marketLine = ls.length
        ? `\nCompare karne ke liye: AgriConnect Marketplace par ${crop} is waqt Rs. ${Math.min(...ls.map((l) => l.pricePerKg))}–${Math.max(...ls.map((l) => l.pricePerKg))}/kg mein mil rahi hai.`
        : `\nAlbata ${crop} is waqt AgriConnect Marketplace par sale ke liye list nahi hai.`;
      return done(`${lang === "roman" || lang === "ur" ? `Aaj ${crop} ka mandi rate ye hai:` : `Today's mandi rate for ${crop}:`}\n${mine.map((r) => `• ${r.city}: Rs. ${r.ratePerKg}/kg`).join("\n")}${marketLine}`);
    }
    if (!mandi.length) return done("Abhi mandi rates available nahi hain — board khaali hai.");
    const byCrop = new Map();
    for (const r of mandi) { const a = byCrop.get(r.crop) || []; a.push(r); byCrop.set(r.crop, a); }
    const lines = [...byCrop.entries()].map(([c, rs]) => `• ${c}: ${rs.map((r) => `${r.city} Rs. ${r.ratePerKg}`).join(", ")}/kg`);
    return done(`${lang === "roman" || lang === "ur" ? "Aaj ke live mandi rates ye hain (Rs. per kg):" : "Today's live mandi rates (Rs. per kg):"}\n${lines.join("\n")}`);
  }

  // 12) Mausam — live weather advisories.
  if (/(mausam|weather|barish|baarish|rain|dhund|fog|temperature|موسم|بارش|دھند)/.test(qFlat)) {
    const alerts = await WeatherAlert.find({}).sort({ createdAt: -1 }).lean();
    if (!alerts.length) return done(lang === "roman" || lang === "ur"
      ? "Is waqt koi weather advisory maujood nahi hai — maine abhi check kiya hai. Mausam normal lag raha hai."
      : "There is no weather advisory right now — I checked just now. Conditions look normal.");
    const mine = city ? alerts.filter((a) => a.city.toLowerCase() === city.toLowerCase()) : [];
    const general = alerts.filter((a) => a.city === "All");
    const show = (city ? [...mine, ...general] : alerts).slice(0, 4);
    return done(`${city ? `${city} ke mausam ki taza advisory:` : "Mausam ki taza advisories:"}\n${show.map((a) => `• ${a.city === "All" ? "Everywhere" : a.city}: ${a.title}${a.message ? ` — ${a.message}` : ""}`).join("\n")}`);
  }

  // 13) Ek crop ka sawal — sirf usi crop ka live jawab: hai ya NAHI,
  // kitna, price, freshness, kahan (sheher/farmer/warehouse), khareed guide.
  if (crop && !knowledgeAsk) {
    const all = listings.filter((l) => sameCrop(l.crop, crop));
    const storedOfCrop = stock.filter((s) => sameCrop(s.crop, crop) && !(s.listing && all.some((l) => String(l._id) === String(s.listing))));
    const storedKg = storedOfCrop.reduce((s, r) => s + r.quantityKg, 0);
    const canonical = all[0]?.crop || storedOfCrop[0]?.crop || crop;
    const guide = lang === "roman" || lang === "ur"
      ? `Khareedne ke liye: Marketplace kholein, "${canonical}" search karein, phir listing par Buy Now dabayein — ya wahan apni boli (bid) laga dein.`
      : `To buy it: open the Marketplace, search "${canonical}", then tap Buy Now on the listing — or place your bid there.`;
    if (!all.length) {
      const storedNote = storedKg > 0 ? `\nAlbata ${storedKg.toLocaleString()} kg ${canonical} ${storedOfCrop[0]?.warehouse?.name || "warehouse"} mein pari hai, lekin abhi wo sale ke liye list nahi hai.` : "";
      return done(lang === "roman" || lang === "ur"
        ? `${canonical} is waqt AgriConnect par sale ke liye available NAHI hai — maine abhi live stock check kiya hai, is ki koi listing nahi hai.${storedNote}\n\nAap ye kar sakte hain: Buyer portal mein "Favourites & Alerts" khol kar ${canonical} ka price alert laga dein — jaise hi koi farmer ${canonical} list karega, aap ko notification mil jayega.`
        : `${canonical} is NOT available for sale on AgriConnect right now — I checked the live stock just now and there is no ${canonical} listing.${storedNote}\n\nWhat you can do: open "Favourites & Alerts" in your Buyer portal and set a price alert for ${canonical}.`);
    }
    const inCity = city ? all.filter((l) => l.city.toLowerCase() === city.toLowerCase()) : all;
    if (city && !inCity.length) {
      const cities = [...new Set(all.map((l) => l.city))].join(", ");
      const totalKg = all.reduce((s, l) => s + l.quantityKg, 0);
      return done(`${canonical} ${city} mein is waqt available nahi hai. Albata ${canonical} in shehron mein mil rahi hai: ${cities} — total ${totalKg.toLocaleString()} kg.\n${all.slice(0, 4).map(listingLine).join("\n")}\n\n${guide}`);
    }
    const totalKg = inCity.reduce((s, l) => s + l.quantityKg, 0);
    const minP = Math.min(...inCity.map((l) => l.pricePerKg));
    const maxP = Math.max(...inCity.map((l) => l.pricePerKg));
    const qtyNote = requestedKg
      ? (totalKg >= requestedKg
          ? `\nAap ko ${requestedKg.toLocaleString()} kg chahiye — ji haan, itna mil jayega, total ${totalKg.toLocaleString()} kg available hai.`
          : `\nAlbata aap ko ${requestedKg.toLocaleString()} kg chahiye aur is waqt total ${totalKg.toLocaleString()} kg hi available hai — poora nahi milega, jitna hai wo le sakte hain.`)
      : "";
    const storedNote = storedKg > 0 ? `\nIs ke ilawa ${storedKg.toLocaleString()} kg ${canonical} ${storedOfCrop[0]?.warehouse?.name || "warehouse"} mein bhi pari hai.` : "";
    return done(`${lang === "roman" || lang === "ur" ? `Ji haan, ${canonical} available hai${city ? ` ${city} mein` : ""} — total ${totalKg.toLocaleString()} kg, price ${minP === maxP ? `Rs. ${minP}/kg` : `Rs. ${minP}–${maxP}/kg`}:` : `Yes — ${canonical} is available${city ? ` in ${city}` : ""}: ${totalKg.toLocaleString()} kg in total at ${minP === maxP ? `Rs. ${minP}/kg` : `Rs. ${minP}–${maxP}/kg`}:`}\n${inCity.slice(0, 5).map(listingLine).join("\n")}${qtyNote}${storedNote}\n\n${guide}`);
  }

  // 14) Ek sheher ka sawal.
  if (city && !knowledgeAsk) {
    const inCity = listings.filter((l) => l.city.toLowerCase() === city.toLowerCase());
    if (!inCity.length) return done(lang === "roman" || lang === "ur"
      ? `${city} mein is waqt koi fasal sale ke liye available nahi hai — maine abhi live stock check kiya hai.`
      : `There is nothing for sale in ${city} right now — I checked the live stock just now.`);
    const byCrop = new Map();
    for (const l of inCity) { const c = byCrop.get(l.crop) || { kg: 0, min: l.pricePerKg, max: l.pricePerKg }; c.kg += l.quantityKg; c.min = Math.min(c.min, l.pricePerKg); c.max = Math.max(c.max, l.pricePerKg); byCrop.set(l.crop, c); }
    const lines = [...byCrop.entries()].map(([c, t]) => `• ${c}: ${t.kg.toLocaleString()} kg, ${t.min === t.max ? `Rs. ${t.min}/kg` : `Rs. ${t.min}–${t.max}/kg`}`);
    return done(`${city} mein is waqt ye faslein available hain:\n${lines.join("\n")}\n\nKhareedne ke liye Marketplace mein "${city}" search karein.`);
  }

  // 15) Warehouse mein kya para hai.
  if (!knowledgeAsk && /(warehouse|godam|godaam|storage|گودام)/.test(qFlat)) {
    if (!stock.length) return done(lang === "roman" || lang === "ur"
      ? "Is waqt kisi warehouse mein koi fasal pari nahi hai — maine abhi live stock check kiya hai."
      : "Nothing is stored in any warehouse right now — I checked the live stock just now.");
    const byWh = new Map();
    for (const r of stock) { const a = byWh.get(r.warehouse?.name || "Warehouse") || []; a.push(r); byWh.set(r.warehouse?.name || "Warehouse", a); }
    const totalKg = stock.reduce((s, r) => s + r.quantityKg, 0);
    const parts = [`Is waqt warehouses mein total ${totalKg.toLocaleString()} kg para hai:`];
    for (const [wh, rs] of byWh) {
      parts.push(`🏭 ${wh} — ${rs.reduce((s, r) => s + r.quantityKg, 0).toLocaleString()} kg:`);
      for (const r of rs.slice(0, 6)) parts.push(`• ${r.crop}: ${r.quantityKg.toLocaleString()} kg, freshness ${r.freshness}%, owner ${r.owner?.name || "Farmer"}`);
    }
    return done(parts.join("\n"));
  }

  // 16) Urgent / sab se sasta / sab se taza / poori report.
  if (!knowledgeAsk && /(urgent|jaldi|fori|fauri|جلدی|فوری)/.test(qFlat)) {
    const urgent = listings.filter((l) => l.urgent);
    if (!urgent.length) return done(lang === "roman" || lang === "ur"
      ? "Is waqt koi Urgent Sale live nahi hai — maine abhi live stock check kiya hai."
      : "There is no Urgent Sale live right now — I checked the live stock just now.");
    return done(`Is waqt ${urgent.length} Urgent Sale(s) live hain:\n${urgent.slice(0, 6).map((l) => `${listingLine(l)}${l.autoAcceptTotal ? ` — auto-accept at total Rs. ${l.autoAcceptTotal.toLocaleString()}` : ""}`).join("\n")}\n\nYe faslein jaldi bik rahi hain — Marketplace mein Urgent wali listing khol kar foran Buy Now kar dein.`);
  }
  if (!knowledgeAsk && /(cheapest|sasta|sasti|saste|sab se kam|kam rate|kam qeemat|low(est)? price|سستا|سستی)/.test(qFlat)) {
    const cheapest = [...listings].sort((a, b) => a.pricePerKg - b.pricePerKg).slice(0, 5);
    if (!cheapest.length) return done("Is waqt Marketplace par koi fasal listed nahi hai — live stock khaali hai.");
    return done(`Is waqt sab se sasti faslein ye hain:\n${cheapest.map(listingLine).join("\n")}\n\nKhareedne ke liye Marketplace mein fasal search karke Buy Now dabayein.`);
  }
  if (!knowledgeAsk && /(fresh|taaza|taza|تازہ)/.test(qFlat)) {
    const fresh = [...listings].sort((a, b) => b.freshness - a.freshness).slice(0, 5);
    if (!fresh.length) return done("Is waqt Marketplace par koi fasal listed nahi hai — live stock khaali hai.");
    return done(`Is waqt sab se taaza faslein ye hain:\n${fresh.map(listingLine).join("\n")}`);
  }
  if (!knowledgeAsk && /(full report|stock report|sab kuch|sara stock|saara stock|sari faslein|poora stock|pura stock|kya kya hai|kya kya available|everything|all stock|total stock)/.test(qFlat)) {
    const byCrop = new Map();
    for (const l of listings) { const c = byCrop.get(l.crop) || { kg: 0, n: 0, min: l.pricePerKg, max: l.pricePerKg }; c.kg += l.quantityKg; c.n += 1; c.min = Math.min(c.min, l.pricePerKg); c.max = Math.max(c.max, l.pricePerKg); byCrop.set(l.crop, c); }
    const lines = [...byCrop.entries()].map(([c, t]) => `• ${c}: ${t.kg.toLocaleString()} kg in ${t.n} listing(s), ${t.min === t.max ? `Rs. ${t.min}/kg` : `Rs. ${t.min}–${t.max}/kg`}`);
    if (!lines.length) return done("Is waqt live stock khaali hai — Marketplace par koi fasal listed nahi hai.");
    return done(`Current live stock — total ${listings.reduce((s, l) => s + l.quantityKg, 0).toLocaleString()} kg Marketplace par:\n${lines.join("\n")}`);
  }

  // 17) How-to: bid lagana / order karna / ye app kya hai.
  if (/(bid|boli|بولی)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? "Boli (bid) is tarah lagti hai:\n1. Marketplace mein fasal ki listing kholein\n2. \"Place Bid\" mein apni per-kg price likhein aur bid bhej dein\n3. Farmer aap ki boli dekhega — accept kare to order khud ban jayega aur aap ko notification milegi\n4. Phir My Orders mein ja kar address aur loader choose karein\nKis fasal par boli lagani hai? Naam likhein, main us ki current price bata deta hoon."
      : "Bidding works like this:\n1. Open the crop's listing in the Marketplace\n2. In \"Place Bid\", write your price per kg and send the bid\n3. The farmer sees your bid — if he accepts, the order is created and you get a notification\n4. Then go to My Orders to add your address and choose a loader\nWhich crop do you want to bid on? Write its name and I will tell you its current price.");
  }
  if (/(order kaise|order karna|khareed|buy kaise|kaise khareed|kaise order|خرید|آرڈر کیسے)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? "Order is tarah hota hai:\n1. Marketplace kholein aur fasal search karein\n2. Listing khol kar Buy Now dabayein — ya apni price ki boli (bid) laga dein\n3. Payment method choose karein — raqam delivery tak AgriConnect ke paas mehfooz rehti hai\n4. My Orders → View Full Order Details mein apna poora address likhein aur loader choose karein\n5. Loader fasal utha kar aap ke darwaze tak pohnchayega\nKis fasal ka order karna hai? Naam likhein, main us ki live quantity aur price bata deta hoon."
      : "Ordering works like this:\n1. Open the Marketplace and search the crop\n2. Open the listing and tap Buy Now — or place your own bid\n3. Choose a payment method — the money stays safely held with AgriConnect until delivery\n4. In My Orders → View Full Order Details, write your full address and choose a loader\n5. The loader picks the crop up and delivers it to your door\nWhich crop do you want to order? Write its name and I will tell you its live quantity and price.");
  }
  if (/(kya kar sakte|kya kar sakti|kya kya kar|tum kya kar|aap kya kar|kya hai ye|ye kya hai|ye app|yeh app|madad|help|مدد)/.test(qFlat)) {
    return done("Main AgriConnect ka AI Assistant hoon. Aap mujh se ye pooch sakte hain:\n• Kisi bhi fasal ke baare mein — \"Gandum kitni hai?\" — main live stock dekh kar quantity, price, freshness aur jagah bataoon ga\n• Aaj ka mandi rate — kisi bhi fasal ka, sheher ke hisaab se\n• Warehouse mein kya para hai\n• Mausam ki advisory\n• Urgent Sale ya sab se sasti fasal\n• Loader ke rates aur vehicles\n• Aap ke apne order ya boli ki halat (login ke baad)\n• Ya koi bhi aam sawal ya baat — main aap ka message parh kar usi ka jawab doon ga\nBas jo janna hai wo likh dein — main usi ka jawab doon ga.");
  }

  // 18) Aam sawal / aam sentence — USI ka jawab.
  // (a) Maths.
  const arith = tryArithmetic(message);
  if (arith) {
    return done(lang === "roman" || lang === "ur" ? `${arith.expr} = ${arith.value}` : `${arith.expr} = ${arith.value}`);
  }
  // (b) Mashhoor aam maloomat.
  for (const [re, fact] of GENERAL_FACTS) {
    if (re.test(qFlat)) return done(fact);
  }
  // (c) Joke ki farmaish.
  if (/(joke|lateefa|latifa|hansi|funny|مزاح|لطیفہ)/.test(qFlat)) {
    return done(JOKES[message.length % JOKES.length]);
  }
  // (d) Koi external AI API NAHI hai — jaan boojh kar. Pehle yahan ek
  // optional OpenAI call tha; wahi is assistant ki sab se kamzor kadi
  // thi (key missing / API down = jawab gayab). Ab har aam sawal ka
  // jawab ya to upar wale LOCAL hisse se aata hai, ya neeche wale
  // message-specific jawab se — hamesha isi server par, Atlas ke live
  // data ke saath ya baghair data ke. User ka message aur farmers ka
  // data kisi bahar ki service ko NAHI bheja jata.
  // (e) Aakhri rasta — kabhi bhi apni marzi ka stock message NAHI.
  // User ke APNE message ko quote karke usi ke baare mein jawab/sawal:
  // ek statement par usi statement ka iqraar, sawal par usi sawal ke
  // baare mein wazahat ki darkhwast.
  const ws = words(message);
  const fillerOnly = new Set(["hmm", "hm", "umm", "um", "uh", "huh", "test", "testing", "check", "mic"]);
  if (ws.length === 0 || (ws.length <= 3 && ws.every((w) => fillerOnly.has(w)))) {
    return done(lang === "roman" || lang === "ur"
      ? "Main aap ki kya madad karoon? Kisi fasal ka naam likhein, jaise Wheat, Rice ya Potatoes — main live stock dekh kar sirf usi ke baare mein bataoon ga. Ya koi bhi sawal ek jumle mein likh dein, main usi ka jawab doon ga."
      : "What would you like to know? Write the name of a crop — for example Wheat, Rice or Potatoes — and I will check the live stock and tell you about that crop only. Or write any question in one sentence and I will answer exactly that.");
  }
  const looksLikeQuestion = message.includes("?") || /^(kya|kitn|kahan|kab|kyun|kiun|kaise|kaun|kon|what|why|when|where|which|who|how|is|are|do|does|can|could|would|should|batao|bata)\b/i.test(message.trim());
  if (looksLikeQuestion) {
    return done(lang === "roman" || lang === "ur"
      ? `Aap ka sawal hai: "${message}" — is sawal ka jawab main pakki taur par nahi de sakta ke kahin ghalat maloomat na de doon. Thora aur wazeh karke yehi sawal ek jumle mein likh dein, main usi ka jawab doon ga. Aur agar ye AgriConnect ke baare mein hai — kisi fasal ka naam, mandi rate, loader ya apna order — to wo lafz likh dein, main live data se foran bata doon ga.`
      : `Your question is: "${message}" — I do not want to guess and give you wrong information on this one. Please write the same question a little more clearly in one sentence and I will answer exactly that. And if it is about AgriConnect — a crop's name, a mandi rate, a loader, or your own order — write that word and I will answer from the live data right away.`);
  }
  return done(lang === "ur"
    ? `میں نے آپ کا message پڑھ لیا ہے: "${message}" — اس پر میرا جواب یہ ہے کہ اس بات کو تھوڑا اور واضح کر دیں: آپ اس کے بارے میں اصل میں کیا جاننا چاہتے ہیں؟ ایک جملے میں لکھ دیں — یا کسی فصل کا نام لکھیں، میں live stock دیکھ کر اسی کے بارے میں بتاؤں گا۔`
    : lang === "roman"
      ? `Main ne aap ka message parh liya hai: "${message}" — is par mera jawab ye hai ke is baat ko thora aur wazeh kar dein: aap is ke baare mein asal mein kya janna chahte hain? Ek jumle mein likh dein — ya kisi fasal ka naam likhein, main live stock dekh kar usi ke baare mein bataoon ga.`
      : `I read your message: "${message}" — my answer is to ask you to make it a little clearer: what exactly would you like to know about it? Write it in one sentence — or write the name of a crop and I will check the live stock and tell you about that crop.`);
  } catch {
    // Live-data wale hisse mein koi bhi exception aaye — jawab phir bhi
    // JSON mein, ISI message ke baare mein aata hai. Kabhi 500 nahi,
    // kabhi generic network error nahi.
    return done(lang === "roman" || lang === "ur"
      ? `Aap ka message parh liya hai: "${message}" — is par live data wala jawab is waqt nahi ban saka. Yehi message ek baar phir bhejein, ya kisi fasal ka naam likh kar bhejein — main usi ka jawab doon ga. Salaam, pehchan, maths ya aam sawal ho to wo main baghair data ke bhi foran bata deta hoon.`
      : `I read your message: "${message}" — I could not build the live-data answer for it just now. Send the same message once more, or write the name of a crop — I will answer exactly that. A greeting, who you are, maths or a general question I can answer right away without any data.`);
  }
}
