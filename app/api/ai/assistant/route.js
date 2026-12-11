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
//  - Aam sawal / casual / random baat (duniya, maths, joke, koi bhi
//    ek sentence) → USI ka jawab, fitri andaaz mein.
// ROUTING: GEMINI_API_KEY (ya OPENAI_API_KEY) configured ho to HAR
// message sab se pehle Gemini/OpenAI ko jata hai — live Atlas
// context, history aur exact-language rule ke saath. Neeche wali
// saari local logic sirf FALLBACK hai: koi key na ho ya API fail
// ho jaye to wahi jawab deti hai, kabhi khaamoshi nahi.
// Matching hamesha WORD BOUNDARY par hoti hai: "price" ke andar "rice"
// nahi dhoondha jata, aur "this"/"chahiye" ke andar "hi" salaam nahi banta.

// Warehouse model ko sirf REGISTER karne ke liye import kiya gaya hai:
// Mongoose populate("warehouse") usi model ko dhoondta hai, aur Next.js
// mein har route apna alag bundle hai — model wahan register nahi hota
// jahan wo import nahi hua. (Neeche HISSA 2 ke comment mein poori kahani.)
void Warehouse;

// ---------- language ----------
// Automatic language detection: Urdu script, Roman Urdu, English,
// ya mixed. Hamesha NORMALIZED text par chalti hai (misspelling map
// ke baad) — "kitny crops hen" mein kitny→kitne aur hen→hain ho
// chuke hote hain, is liye ghalat spelling par bhi zabaan sahi
// pehchani jati hai aur jawab USI zabaan mein aata hai.
const ROMAN_URDU_WORDS = new Set([
  "hai", "hain", "ho", "mein", "mujhe", "mera", "meri", "mere", "tum", "aap", "kaun", "kon",
  "batao", "bataein", "bataiye", "kitna", "kitne", "kitni", "kya", "chahiye", "wala", "wali", "karo",
  "karna", "nahi", "nahin", "ka", "ki", "ke", "fasal", "faslein", "gandum", "gehu", "gehun", "chawal",
  "tamatar", "aloo", "pyaz", "makai", "kahan", "kab", "kyun", "kiun", "milega", "mil", "salaam", "salam",
  "assalam", "assalamualaikum", "alaikum", "aoa", "walaikum", "allah", "hafiz", "shukria", "shukriya", "kaisa", "kaise", "haal", "hal", "theek",
  "acha", "achha", "kuch", "sakta", "sakti", "hoga", "hogi", "rahe", "raha", "rahi", "liye", "bhi", "aur",
  "se", "par", "ko", "ne", "ye", "yeh", "wo", "woh", "bare", "baare", "bech", "bechna", "kharid", "khareed",
  "khareedna", "boliye", "bol", "sawal", "apse", "aapko", "mujh", "ham", "hum", "kabhi", "abhi", "bhai",
  "yaar", "dost", "zaroor", "bilkul", "samajh", "samjhao", "samjhayen", "bhej", "likh", "likhein", "poochna",
  "poochein", "madad", "kheti", "khet", "faslon", "qeemat", "sasta", "mehnga", "taaza",
  "naam", "bas", "bata", "maal", "konsa", "konsi", "kaunsi", "kaunsa", "sasti", "saste",
  "mehngi", "mehnge", "pari", "para", "dikhao", "dikha", "sirf", "godam", "fasalain",
  "faslain", "scene", "lagaoon", "lagana", "karun", "karoon", "batao", "bataein",
]);

// MAZBOOT (strong) Roman Urdu nishaniyan — ye alfaz English mein
// kabhi istemal nahi hote, is liye in mein se EK bhi mil jaye to
// message Roman Urdu hai. Ye bilkul waisa hi usool hai jaisa
// preview (pre-live) assistant ka tha: wahan bhi sirf khaas
// nishaniyan (mein / mujhe / batao / hai / kitna / fasal …) Roman
// Urdu ka faisla karti theen — aam English lafz "me" NAHI. Purani
// Next.js ghalti yehi thi: "me" ko Roman Urdu lafz gin liya gaya
// tha aur chhote jumle ka usool (1 hit + ≤4 alfaz = Roman) chal
// para tha, is liye "Tell me about corn" ka jawab Roman Urdu mein
// aa gaya. Ab: ek mazboot nishani, ya do aam Roman alfaz, lazmi
// hain — warna English.
const ROMAN_STRONG_WORDS = new Set([
  "hai", "hain", "mein", "mujhe", "mera", "meri", "mere", "aap", "kaun", "kon",
  "batao", "bataein", "bataiye", "kitna", "kitne", "kitni", "kya", "chahiye",
  "fasal", "faslein", "gandum", "gehu", "gehun", "chawal", "tamatar", "aloo",
  "pyaz", "makai", "kahan", "kab", "kyun", "kiun", "milega", "salaam", "salam",
  "assalam", "assalamualaikum", "alaikum", "aoa", "walaikum", "ap", "kia", "allah", "hafiz", "shukria", "shukriya", "kaisa", "kaise",
  "haal", "theek", "acha", "achha", "kuch", "sakta", "sakti", "hoga", "hogi",
  "liye", "bare", "baare", "bechna", "khareedna", "sawal", "apse", "aapko",
  "kabhi", "abhi", "zaroor", "bilkul", "samajh", "samjhao", "samjhayen",
  "poochna", "poochein", "madad", "kheti", "khet", "qeemat", "sasta", "mehnga",
  "taaza", "sab", "nahi", "nahin", "karo", "karna", "wala", "wali",
  "naam", "bas", "bata", "maal", "konsa", "konsi", "kaunsi", "sasti", "mehngi",
  "dikhao", "sirf", "fasalain", "faslain",
  // Slang / short / typo-ish Roman Urdu jo roz ki chat mein aata hai.
  // "Pakistan ka capital" mein sirf "ka" hai — ye English lafz nahi
  // hai, is liye jawab Roman Urdu mein hi aana chahiye, English mein
  // nahi. "yr scene kya hai", "bid kese lagti hai", "500 kg gehu ke
  // kitne paisay" — ye sab isi list se sahi zabaan pakarte hain.
  "ka", "ki", "ke", "ko", "se", "yr", "yar", "kese", "kesy", "kaisay",
  "kaisy", "paisay", "paise", "paisa", "asal", "asaan", "asan", "lagti",
  "lagta", "hota", "hoti", "hote", "boli", "btao", "btado", "kr", "kro",
  "krna", "karde", "scene", "gehu", "gehun", "gandum", "chawal", "tamatar",
  "aloo", "pyaz", "makai", "faslein", "wala", "wali", "walay", "raha",
  "rahi", "rahe", "gaya", "gayi", "aaya", "aayi", "dena", "lena", "chalo",
  "matlab", "wese", "wesay", "phir", "toh", "bhi", "na", "han", "haan",
]);

function detectLang(text) {
  const raw = String(text || "");
  // Urdu script (Arabic block) kahin bhi ho to jawab Urdu script mein.
  if (/[؀-ۿݐ-ݿ]/.test(raw)) return "ur";
  const ws = words(raw);
  if (!ws.length) return "en";
  let strongHits = 0;
  let romanHits = 0;
  for (const w of ws) {
    if (ROMAN_URDU_WORDS.has(w)) romanHits += 1;
    if (ROMAN_STRONG_WORDS.has(w)) strongHits += 1;
  }
  // Roman Urdu SIRF tab: kam az kam ek mazboot nishani, ya kam az
  // kam do aam Roman Urdu alfaz. "Tell me about corn" / "Tell me
  // about wheat" mein ek bhi nishani nahi — wo English hain aur un
  // ka jawab English mein hi aayega. "Mujhe makai ke bare mein
  // batao" mein mujhe / makai / bare / batao — Roman Urdu.
  if (strongHits >= 1 || romanHits >= 2) return "roman";
  return "en";
}

/** Client se aayi conversation history ko mehfooz, saaf shakal mein
 * badalta hai: sirf pichli 12 baatein, har ek 1000 akshar tak,
 * role sirf "user" ya "assistant". History DATA hai, instruction
 * nahi — system prompt isey kabhi usool nahi banata. */
// Purane LOCAL template / deflection jawab history se hata diye jate
// hain jab history Gemini ko bheji jati hai. Warna Gemini unhi
// template jumlon ko apni pichli baat samajh kar unhi ki nakal karta
// tha ("samajh nahi aaya", menu, "message parh kar usi ka jawab doon
// ga") aur jawab ChatGPT/Gemini jaisa lagta hi nahi tha. User ke
// messages hamesha rehte hain — context wahi hai; sirf assistant ke
// woh purane template girte hain jo asal guftagu nahi the.
const TEMPLATE_REPLY_PATTERNS = [
  /samajh nahi (aaya|aayi|aya)/i,
  /pakki maloomat maujood nahi/i,
  /which part shall i go into/i,
  /kis cheez ki tafseel chahiye/i,
  /you said "[^"]*" — which part/i,
  /andazay se (jawab|kuch) nahi/i,
  /aap mujh se ye pooch sakte hain/i,
  /message parh kar usi ka jawab/i,
  /main aap ka message parh/i,
  /network masla/i,
  /koi boli nahi aayi/i,
  /aap ne sirf .* likha hai/i,
  /jo poochna hai,? (wo|bas) likh dein/i,
  /what would you like to know/i,
  /(write|likh).{0,20}(your question|apna sawal|sawal likh)/i,
  /ji,? boliye/i,
  /kya poochna hai/i,
  /sawal likh (dein|kar)/i,
  /bas jo janna hai wo likh dein/i,
  /assalamualaikum.*main agri ?connect ka ai assistant/i,
  /welcome to agri ?connect/i,
];
function isTemplateAssistantReply(content) {
  const text = String(content || "");
  return TEMPLATE_REPLY_PATTERNS.some((re) => re.test(text));
}

function cleanHistory(body) {
  const h = Array.isArray(body?.history) ? body.history : [];
  const out = [];
  for (const m of h.slice(-16)) {
    const roleRaw = String(m?.role || m?.from || "").toLowerCase();
    const role = roleRaw === "user" || roleRaw === "me" ? "user" : roleRaw === "assistant" || roleRaw === "ai" ? "assistant" : null;
    const content = String(m?.content || m?.text || "").trim().slice(0, 1500);
    if (!role || !content) continue;
    if (role === "assistant" && isTemplateAssistantReply(content)) continue;
    out.push({ role, content });
  }
  return out;
}

/** History se aakhri zikr-shuda fasal nikalta hai — follow-up sawalon
 * ("What about its price?", "uski qeemat kya hai?") mein "its/uski"
 * ka matlab yehi fasal hai. Sirf USER ke messages dekhe jate hain. */
function cropFromHistory(history, known) {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role !== "user") continue;
    const found = findCrop(applyMisspellings(history[i].content), known);
    if (found) return found;
  }
  return null;
}

/** Follow-up hai ya nahi: "its / it / that / uski / iski / us" jaisi
 * ishara-alfaz, ya "what about …", ya sirf "aur price?" jaisi aadhi
 * baat — jab asal fasal is message mein na ho. */
function isFollowUp(qFlat) {
  return /\b(its|it|that one|this one|the same)\b/.test(qFlat)
    || /(uski|iski|us ka|is ka|uski qeemat|iski qeemat|us ka rate|is ka rate)/.test(qFlat)
    || /^(what about|how about|aur|phir|اور)/.test(qFlat.trim())
    || /(growing season|season|mosam|mausam) (kya|kab|hai)/.test(qFlat);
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
  faslain: "faslein",
  fasalain: "faslein",
  faslon: "faslein",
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
  kese: "kaise", kesy: "kaise", kaisay: "kaise", kaisy: "kaise",
  btao: "batao", btado: "batao", bataoo: "batao",
  kr: "kar", kro: "karo", krna: "karna", krdo: "kardo",
  paisay: "paise", pysay: "paise", rupay: "rupaye",
  asaan: "asan", lagtii: "lagti", chahye: "chahiye", chaye: "chahiye",
  hy: "hai", h: "hai", hn: "hain", nhi: "nahi", nai: "nahi",
  yr: "yaar", scenee: "scene", projct: "project", proect: "project",
  ap: "aap", kia: "kya",
  asslamualaikum: "assalamualaikum", assalamualikum: "assalamualaikum",
  asalamoalaikum: "assalamualaikum", salamualaikum: "assalamualaikum",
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
// Database ke baghair bhi pehchani jaane wali faslein — aam maloomat
// wale sawal (masalan اردو میں "مجھے گندم کے بارے میں معلومات دیں")
// HISSA 1 mein hi jawab pate hain, chahe live data us waqt na mile.
const STATIC_KNOWN_CROPS = ["Wheat", "Rice", "Corn", "Tomatoes", "Potatoes", "Onions", ...EXTRA_CROPS];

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
  "what", "when", "where", "which", "who", "how", "mera", "meri", "mere", "sawal", "apse", "aik", "ek",
  "hmm", "gg", "blk", "btaye", "bataein", "or", "aur", "boliye", "bolo", "kuch", "bhi", "tum", "mujhe", "please",
  "nice", "good", "love", "like", "want", "need", "know", "think", "very", "much", "just", "also", "well",
  "yeah", "wow", "cool", "great", "bhai", "dost", "yaar", "zaroor", "bilkul", "shukria", "thanks", "sorry",
  // Sawal wale aam alfaz bhi fuzzy se bahar hain: "season" ghalti se
  // Mustard ke "sarson" se distance-2 par ja milta tha, is liye
  // "What is its growing season?" ka jawab Wheat ki bajaye Mustard
  // ban sakta tha — ye alfaz kabhi fasal ke naam nahi hote.
  "season", "seasons", "growing", "grow", "about", "tell", "give", "show", "information", "details", "detail",
  "purchase", "buying", "selling", "please", "today", "tomorrow", "production", "improve", "better", "farming",
  "question", "answer", "something", "anything", "everything", "really", "little", "other", "another", "first",
  "learn", "study", "school", "student", "teacher", "morning", "evening", "yesterday", "nothing", "where",
  // "bare" (کے بارے میں = about) Barley se distance-2 par milta tha —
  // har "ke bare mein batao" wali baat ghalti se Barley ban sakti thi.
  "bare", "baare",
  // Comprehension-check alfaz ("tum samajh gaye main kya keh raha
  // hoon") kabhi fasal nahi hote: "raha" / "samajh" / "gaye" jaise
  // alfaz fuzzy match mein kisi fasal (masalan Sugarcane ke kisi
  // variant) se ja mil sakte the — ye hamesha stop rahen ge, aur
  // comprehension-check ka apna alag handler bhi hai (neeche dekho).
  "samajh", "samjh", "samjhe", "samjha", "gaye", "gaya", "gayee", "raha", "rahe", "rahi",
  "hoon", "hun", "keh", "kehte", "understand", "understood", "saying", "mean", "meant",
  // Urgent / kharab wali baat ke alfaz bhi fasal nahi hote.
  "kharab", "jaldi", "urgent", "spoiling", "spoiled",
  // "ugane" (اگانے = to grow) bhi sawal ka lafz hai, fasal ka naam nahi.
  "ugane", "ugana", "ugaane", "ugayein", "bonaai", "bonai",
  // Roz-marra ke sawal wale alfaz: "maal" (acha wala maal) fuzzy mein
  // "daal" (Lentils) se distance-1 par tha aur "many" (how many
  // crops) "mango" se distance-2 par — user ne fasal boli hi nahi
  // aur AI Lentils/Mango ka jawab de deta tha. Ye alfaz kabhi
  // fasal ke naam nahi hote.
  "maal", "many", "more", "most", "least", "fresh", "freshness", "quantity",
  "konsa", "konsi", "kaunsi", "kaunsa", "naam", "name", "names", "only",
  "bata", "sasti", "saste", "mehngi", "mehnge", "pari", "para", "dikhao",
  "list", "cheapest", "expensive", "best", "booking", "book", "right",
  "scene", "lagana", "lagaoon", "karun", "karoon", "godam", "fasalain", "faslain",
  "karna", "karo", "karni", "karne", "karte", "karke", "mangwana", "mangwa",
  "dikha", "dikhana", "nayi", "naya", "tareeqa", "tariqa", "faslein", "faslon",
  // Role / project / tech alfaz bhi fasal nahi hote: "role" Rice se,
  // "kaam" Wheat ke "kanak" se aur "bana" Sugarcane ke "gana" se
  // fuzzy mil jata tha — user project pooch raha tha, jawab fasal ka
  // aa raha tha. Ye sab hamesha stop rahen ge.
  "role", "kaam", "bana", "bani", "banaya", "manager", "buyer", "farmer", "admin",
  "payment", "escrow", "register", "login", "account", "project", "system",
  "website", "technology", "database", "backend", "frontend", "react", "next",
  "javascript", "mongodb", "vercel", "github", "features", "feature", "maqsad",
  "purpose", "commission", "security", "secure", "password", "notification",
  "rating", "complaint", "support", "delivery", "charges", "refund", "cancel",
  "future", "scope", "hosting", "deploy", "server", "client", "users", "portal",
  "portals", "hoti", "hota", "hogi", "hoga", "karna", "karta", "karti", "karte",
  "wala", "wali", "walay", "konsa", "konsi", "dusri", "dusra", "doosri", "teesri",
  "wohi", "wahi", "phir", "dobara", "repeat", "budget", "compare", "muqabla",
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
    let bestV = "";
    for (const crop of known) {
      for (const v of cropVariants(crop)) {
        if (v.length < 4 || !/^[a-z]+$/.test(v)) continue;
        const d = levenshtein(w, v);
        if (d < bestD) { bestD = d; best = crop; bestV = v; }
      }
    }
    // Distance 1 hamesha theek hai ("rise"->rice, "tamato"->tomato).
    // Distance 2 SIRF tab, jab pehla akshar bhi milta ho ("weet"->
    // wheat) — warna "mera" Banana ke "kela" se ja milta tha aur
    // "what" (jo ab stopword bhi hai) Wheat ban jata tha: user ne
    // fasal boli hi nahi aur AI fasal ka jawab de deta tha.
    if (best && (bestD <= 1 || (bestD === 2 && bestV[0] === w[0]))) return best;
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

const SALAAM_WORDS = new Set([
  "assalam", "assalamualaikum", "assalamu", "alaikum", "alaikom", "salam", "salaam", "aoa", "adaab", "السلام", "سلام",
]);

function isGreetingOnly(raw) {
  const ws = words(raw);
  if (ws.length === 0 || ws.length > 8) return false;
  const has = ws.some((w) => SALAAM_WORDS.has(w) || ["hello", "hi", "hey"].includes(w));
  return has && ws.every((w) => GREETING_FILLER.has(w));
}

// Salaam ka jawab Walaikum Salam hai, lekin "hi/hello/hey" ka jawab
// Walaikum Salam NAHI — wo English greeting hai, jawab bhi English
// mein "Hi!" hoga (user ki exact zuban).
function greetingReply(raw, lang, name) {
  const ws = words(raw);
  const salaam = ws.some((w) => SALAAM_WORDS.has(w));
  if (!salaam) {
    if (ws.includes("morning")) return `Good morning, ${name}! How can I help you?`;
    if (ws.includes("afternoon")) return `Good afternoon, ${name}! How can I help you?`;
    if (ws.includes("evening")) return `Good evening, ${name}! How can I help you?`;
    if (ws.includes("hello")) return `Hello, ${name}! How can I help you?`;
    if (ws.includes("hey")) return `Hey, ${name}! How can I help you?`;
    return `Hi, ${name}! How can I help you?`;
  }
  if (lang === "ur") return "وعلیکم السلام! میں آپ کی کیا مدد کر سکتا ہوں؟";
  if (lang === "roman") return `Walaikum Salam, ${name}! Main aap ki kya madad kar sakta hoon?`;
  return `Walaikum Salam, ${name}! How can I help you?`;
}

// Assistant ki pehchan: "aap kaun hain", "who are you" — aur tooti
// hui shakal "ap kia h" bhi, jo misspelling map ke baad "aap kya
// hai" ban jati hai. Pehle ye pattern sirf "aap kaun" dhoondta tha,
// is liye "ap kia h" aakhri template ("kia ke baare mein pakki
// maloomat nahi") mein gir jata tha jab Gemini quota par fail hota.
function isAssistantIdentityQuestion(qFlat) {
  const q = String(qFlat || "").trim().replace(/[?؟!.]+$/, "").trim();
  return /(aap kaun|tum kaun|tum kon|aap kon|who are you|what are you|who r u|tumhara naam|aap ka naam|your name|آپ کون|تم کون|آپ کیا ہیں|تم کیا ہو)/.test(q)
    || /^(aap|tum|tu) (kaun|kon|kya)( hain| hai| ho| hun| hoon)?( bhai| sir| janab)?$/.test(q);
}

function assistantIdentityReply(lang, name) {
  if (lang === "ur") return `میں AgriConnect کا AI Assistant ہوں، ${name}۔ میرا کام ہے آپ کا message پڑھ کر اسی کا جواب دینا — لائیو اسٹاک سے کسی فصل کی مقدار، قیمت، تازگی اور جگہ، loader کے rates، آپ کے order کی حالت، یا کوئی بھی سوال جو آپ پوچھیں۔`;
  if (lang === "roman") return `Main AgriConnect ka AI Assistant hoon, ${name}. Mera kaam hai aap ka message parh kar usi ka jawab dena — live stock se kisi fasal ki quantity, price, freshness aur jagah, loader ke rates, aap ke order ki halat, ya koi bhi sawal jo aap poochein. Batayein, aaj kis cheez mein madad karoon?`;
  return `I am the AgriConnect AI Assistant, ${name}. My job is to answer exactly what you ask — from the live stock: a crop's quantity, price, freshness and where it is, loader rates, your order's status, or any other question you ask.`;
}

function isThanksOnly(raw) {
  const ws = words(raw);
  if (ws.length === 0 || ws.length > 5) return false;
  const fillers = ["thanks", "thank", "you", "shukria", "shukriya", "شکریہ", "bohat", "boht", "very", "much", "great", "nice", "ok", "okay", "acha", "achha", "theek", "hai", "so", "bhai", "dost", "yaar", "janab", "sir"];
  return ws.some((w) => ["thanks", "thank", "shukria", "shukriya", "شکریہ"].includes(w)) && ws.every((w) => fillers.includes(w));
}

function isEtcOnly(raw) {
  const ws = words(raw);
  if (ws.length === 0 || ws.length > 3) return false;
  const etcWords = new Set(["etc", "et", "cetera", "vagera", "vagaira", "wagera", "wagaira", "وغیرہ", "وغیره"]);
  return ws.every((w) => etcWords.has(w));
}

// ---------- casual chat: filler aur "mera aik sawal hai" ----------
// User kabhi kabhi sirf baat shuru karta hai — "hmm", "gg blk",
// "or btaye", "what", ya "mera aik sawal h apse". Ye koi fasal ka
// sawal NAHI hai: jawab ek chhoti, fitri line hai, jaise ek insaan
// chat mein kehta hai — na template, na crop ka lecture, aur kisi
// aisi fasal ka zikr to bilkul nahi jo user ne boli hi na ho.
const VAGUE_WORDS = new Set([
  "hmm", "hm", "hmmm", "umm", "um", "uh", "huh", "gg", "blk", "or", "aur",
  "btaye", "bataein", "bataiye", "boliye", "bolo", "what", "acha", "ok", "okay",
]);

function isVagueOnly(raw) {
  const ws = words(raw);
  if (ws.length === 0 || ws.length > 3) return false;
  return ws.every((w) => VAGUE_WORDS.has(w));
}

/** "Mera aik sawal h apse" — user sirf ye keh raha hai ke use kuch
 * poochna hai; asal sawal abhi aaya hi nahi. Jawab sirf itna hai:
 * ek makhsoos, fitri jawab. Koi fasal invent nahi hoti.
 * (Agar usi message mein asal sawal bhi ho — "mera sawal hai, wheat
 * kitna hai?" — to ye gate NAHI lagta; sawal aage route hota hai.) */
function isQuestionAnnouncement(qFlat, raw) {
  if (words(raw).length > 7) return false;
  if (/(kitna|kitne|kitni|kahan|kab|kyun|kaise|price|rate|chahiye|milega|stock|order|boli|bid|mandi|loader|warehouse)/.test(qFlat)) return false;
  return /(mera (aik|ek) sawal|aik sawal|ek sawal|mera sawal|sawal poochna|kuch poochna|i have a question|i have one question|one question|میرا ایک سوال|ایک سوال)/.test(qFlat);
}

// BANNED deflection template (generic write-your-question wala):
// write your question" wala template kabhi jawab nahi banta. User ne
// sirf ye kaha ho ke sawal hai, ya sirf "hmm/or batao" kaha ho, to
// jawab ek makhsoos, fitri baat hai — topic ki taraf ishara karke.
function announcementReply(lang) {
  if (lang === "ur") return "جی ضرور، میں سن رہا ہوں — کس بارے میں ہے آپ کا سوال؟ فصل، order، یا کوئی اور بات؟";
  if (lang === "roman") return "Ji zaroor, main sun raha hoon — kis baare mein hai aap ka sawal? Fasal, order, ya koi aur baat?";
  return "Of course, I am listening — what is your question about? A crop, an order, or something else?";
}

function vagueReply(lang) {
  if (lang === "ur") return "ہمم، میں یہیں ہوں — پچھلی بات پر اور بتاؤں یا کوئی نئی بات ہے ذہن میں؟";
  if (lang === "roman") return "Hmm, main yahin hoon — pichli baat par aur bataoon ya koi nayi baat hai zehen mein?";
  return "Hmm, I am right here — shall I continue on the last topic, or is something new on your mind?";
}

// ---------- comprehension check ("tum samajh gaye…?") ----------
// Ye fasal ka sawal NAHI hai: user sirf ye check kar raha hai ke
// us ki baat samajh aayi ya nahi. Jawab ek chhoti, fitri tasdeeq
// hai — kabhi koi crop answer nahi (Sugarcane kabhi invent nahi
// hota, kyunke ye handler crop matching se PEHLE chalta hai aur
// is ke alfaz FUZZY_STOP mein bhi hain).
function isComprehensionCheck(qFlat) {
  return /(samajh gaye|samajh gaya|samajh gayi|samajh aa gaya|samajh aa gayi|samjh gaye|samjh gaya|tum samajh|aap samajh|kya tum samajh|kya aap samajh|do you understand|did you understand|you understand|understand what i|understand me|سمجھ گئے|سمجھ گیا|سمجھ گئی)/.test(qFlat)
    || (/(samajh|samjh|سمجھ)/.test(qFlat) && /(keh raha|keh rahi|kya keh|main kya|mein kya|بول رہا|کہہ رہا)/.test(qFlat));
}

function comprehensionReply(lang) {
  if (lang === "ur") return "جی، میں سمجھ گیا — آپ بے فکر ہو کر اپنی بات جاری رکھیں، میں ساتھ ساتھ جواب دیتا رہوں گا۔";
  if (lang === "roman") return "Ji, main samajh gaya — aap be-fikar ho kar apni baat jaari rakhein, main saath saath jawab deta rahoon ga.";
  return "Yes, I understand — carry on with what you were saying and I will keep answering along the way.";
}

// ---------- season sawal ki pehchan ----------
// "best time to grow <crop>", Roman Urdu "corn ugane ka best time
// kya hai", "growing season", "kab boyein" — ye SAB season sawal
// hain. Sirf lafz "season" dhoondna kaafi nahi tha: "ugane ka best
// time" mein "season" hai hi nahi, is liye wo vague deflection ban
// jata tha.
function isSeasonQuestion(qFlat) {
  return /(growing season|season|ugane|ugana|ugaane|ugayein|ugana hai|best time|kab bo|kab bona|bonaai|bonai|sowing|bowai|بوائی|اگنے|اگانے|سیزن|موسم.*بو)/.test(qFlat)
    || (/(best time|acha waqt|behtareen waqt|munasib waqt)/.test(qFlat) && /(grow|uga|bo|kasht|grow karne|ugane)/.test(qFlat));
}

// ---------- urgent / kharab hoti fasal ----------
// "tomato kharab ho raha hai jaldi bechna hai kya karoon" — ye
// aam "bechna hai" wala sell sawal NAHI hai: fasal kharab ho rahi
// hai aur jaldi bechni hai. Is ka jawab LIVE stock dekh kar Urgent
// Sale ke hisaab se banta hai (HISSA 2 mein) — generic "Add New
// Crop" template kabhi nahi.
function isUrgentSpoilMessage(qFlat) {
  const spoil = /(kharab|spoiling|spoiled|spoil|rotting|rot ho|gal raha|gal rahi|sarh raha|خراب|جلدی خراب)/.test(qFlat);
  const hurry = /(jaldi|urgent|fori|fauri|فوری|جلدی)/.test(qFlat);
  const sellWish = /(bechna|bech|bechna hai|sell|bik|bikna|فروخت|بیچنا)/.test(qFlat);
  return (spoil && (hurry || sellWish)) || (hurry && sellWish && spoil) || (spoil && /(kya karoon|kya karun|kya karen|what should|کیا کروں)/.test(qFlat));
}

// ---------- how-to: fasal list karna ----------
// "mujhe apni fasal list karni hai kaise karoon" ek HOW-TO sawal
// hai — jawab TAREEQA hai (steps), maujooda crops ki list NAHI.
function isListHowTo(qFlat) {
  return /(list karni|list karna|list kaise|kaise list|list karoon|list karun|how to list|how do i list|how can i list|how to add.*crop|add new crop kaise|listing lagani|listing kaise|listing lagana|fasal list|اپنی فصل.*لسٹ|لسٹ کرنی|لسٹ کیسے|لسٹ کرنا)/.test(qFlat)
    || (/(list|listing)/.test(qFlat) && /(kaise|karoon|karun|how|کیسے)/.test(qFlat))
    || (/(fasal|crop)/.test(qFlat) && /(add|lagani|lagana|daalni|daalna)/.test(qFlat) && /(kaise|karun|karoon|karna|how|tareeqa)/.test(qFlat));
}

function listCropGuideReply(lang) {
  if (lang === "ur") return "اپنی فصل list کرنے کا طریقہ:\n1. Farmer portal کھولیں\n2. \"Add New Crop\" پر جائیں\n3. فصل کا نام لکھیں\n4. مقدار (quantity, kg میں) لکھیں\n5. قیمت فی kg (price) لکھیں\n6. شہر (city) لکھیں\n7. تازگی (freshness) منتخب کریں\n8. Submit / Publish دبائیں — آپ کی فصل فوراً Marketplace میں live ہو جائے گی اور buyers اسے دیکھ سکیں گے۔";
  if (lang === "roman") return "Apni fasal list karne ka tareeqa:\n1. Farmer portal kholein\n2. \"Add New Crop\" par jayein\n3. Fasal ka naam likhein\n4. Quantity (kg mein) likhein\n5. Price per kg likhein\n6. City likhein\n7. Freshness select karein\n8. Submit / Publish dabayein — aap ki fasal foran Marketplace mein live ho jayegi aur buyers use dekh sakenge.";
  return "How to list your crop:\n1. Open the Farmer portal\n2. Go to \"Add New Crop\"\n3. Enter the crop name\n4. Enter the quantity (in kg)\n5. Enter the price per kg\n6. Enter your city\n7. Set the freshness\n8. Tap Submit / Publish — your crop goes live in the Marketplace right away and buyers can see it.";
}

// ---------- how-to: kisi ko message karna (role-aware) ----------
// "buyer ko message kaise karoon" — FARMER pooch raha hai, is liye
// jawab Farmer-side ka hai: apne orders / bids se buyer ko kholo,
// wahan chat kholo. Kabhi doosre role (Buyer) ke buying steps nahi.
function isMessageHowTo(qFlat) {
  return /(message kaise|message karna|message karoon|message karun|message bhejna|message bhejun|chat kaise|chat karna|ko message|کو پیغام|پیغام کیسے|بات چیت کیسے|message how|how to message|how do i message|how can i message|how to chat)/.test(qFlat)
    || (/(message|chat|پیغام)/.test(qFlat) && /(kaise|karoon|karun|how|کیسے)/.test(qFlat));
}

function messageGuideReply(lang, role) {
  if (role === "farmer") {
    if (lang === "ur") return "Buyer کو message کرنے کا طریقہ (Farmer کی طرف سے):\n1. Farmer portal میں \"My Orders\" یا \"Live Bids\" کھولیں\n2. جس buyer سے بات کرنی ہے، اس کا order یا اس کی bid کھولیں — یا اپنی Connections میں سے اس buyer کو منتخب کریں\n3. وہاں \"Chat / Message\" کھولیں\n4. اپنا message لکھ کر Send دبائیں — buyer کو وہ فوراً مل جائے گا۔";
    if (lang === "roman") return "Buyer ko message karne ka tareeqa (Farmer ki taraf se):\n1. Farmer portal mein \"My Orders\" ya \"Live Bids\" kholein\n2. Jis buyer se baat karni hai, us ka order ya us ki bid kholein — ya apni Connections mein se us buyer ko select karein\n3. Wahan \"Chat / Message\" kholein\n4. Apna message likh kar Send dabayein — buyer ko wo foran mil jayega.";
    return "How to message a buyer (as a Farmer):\n1. In the Farmer portal, open \"My Orders\" or \"Live Bids\"\n2. Open the order or bid of the buyer you want to talk to — or pick that buyer from your Connections\n3. Open \"Chat / Message\" there\n4. Write your message and tap Send — the buyer receives it right away.";
  }
  if (role === "buyer") {
    if (lang === "ur") return "Farmer کو message کرنے کا طریقہ (Buyer کی طرف سے):\n1. Buyer portal میں \"My Orders\" کھولیں\n2. جس farmer سے بات کرنی ہے، اس کا order کھولیں — یا Marketplace میں اس کی listing سے اسے منتخب کریں\n3. وہاں \"Chat / Message\" کھولیں\n4. اپنا message لکھ کر Send دبائیں۔";
    if (lang === "roman") return "Farmer ko message karne ka tareeqa (Buyer ki taraf se):\n1. Buyer portal mein \"My Orders\" kholein\n2. Jis farmer se baat karni hai, us ka order kholein — ya Marketplace mein us ki listing se use select karein\n3. Wahan \"Chat / Message\" kholein\n4. Apna message likh kar Send dabayein.";
    return "How to message a farmer (as a Buyer):\n1. In the Buyer portal, open \"My Orders\"\n2. Open the order of the farmer you want to talk to — or pick him from his listing in the Marketplace\n3. Open \"Chat / Message\" there\n4. Write your message and tap Send.";
  }
  if (role === "loader") {
    if (lang === "roman" || lang === "ur") return "Message karne ka tareeqa (Loader ki taraf se):\n1. Loader portal mein apni delivery / order kholein\n2. Us order ke buyer ya farmer ko select karein\n3. Wahan \"Chat / Message\" khol kar apna message likhein aur Send dabayein.";
    return "How to send a message (as a Loader):\n1. In the Loader portal, open your delivery / order\n2. Select the buyer or farmer on that order\n3. Open \"Chat / Message\" there, write your message and tap Send.";
  }
  if (role === "warehouse") {
    if (lang === "roman" || lang === "ur") return "Message karne ka tareeqa (Warehouse Manager ki taraf se):\n1. Warehouse portal mein booking ya stock kholein jis ke farmer se baat karni hai\n2. Us farmer ko select karein\n3. Wahan \"Chat / Message\" khol kar apna message likhein aur Send dabayein.";
    return "How to send a message (as a Warehouse Manager):\n1. In the Warehouse portal, open the booking or stock whose farmer you want to talk to\n2. Select that farmer\n3. Open \"Chat / Message\" there, write your message and tap Send.";
  }
  if (lang === "ur") return "Message کرنے کا طریقہ:\n1. اپنے portal میں \"My Orders\" کھولیں\n2. جس بندے سے بات کرنی ہے، اس کا order کھولیں\n3. وہاں \"Chat / Message\" کھول کر message لکھیں اور Send دبائیں۔";
  if (lang === "roman") return "Message karne ka tareeqa:\n1. Apne portal mein \"My Orders\" kholein\n2. Jis bande se baat karni hai, us ka order kholein\n3. Wahan \"Chat / Message\" khol kar message likhein aur Send dabayein.";
  return "How to send a message:\n1. In your portal, open \"My Orders\"\n2. Open the order of the person you want to talk to\n3. Open \"Chat / Message\" there, write your message and tap Send.";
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
    .replace(/kitna hota hai|kitne hote hain|kitna hai|kitna hua|kitne hue|kitna|what is|what's|calculate|hisaab|jawab|batao|hua|huye|equals|barabar|\?/g, " ")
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

// Har fact teeno zabaanon mein: "Pakistan ka capital" Roman Urdu hai
// to jawab bhi Roman Urdu mein — pehle ye hamesha English aata tha.
const GENERAL_FACTS = [
  [/capital of pakistan|pakistan (ka|ki) (capital|darul hukumat)|pakistan ka darul hukumat/,
    "The capital of Pakistan is Islamabad.",
    "Pakistan ka capital Islamabad hai.",
    "پاکستان کا دارالحکومت اسلام آباد ہے۔"],
  [/capital of india|india (ka|ki) capital/,
    "The capital of India is New Delhi.",
    "India ka capital New Delhi hai.",
    "بھارت کا دارالحکومت نئی دہلی ہے۔"],
  [/largest city of pakistan|pakistan ka sab se bara sheher|biggest city of pakistan/,
    "Karachi is the largest city of Pakistan.",
    "Karachi Pakistan ka sab se bara sheher hai.",
    "کراچی پاکستان کا سب سے بڑا شہر ہے۔"],
  [/national language of pakistan|pakistan ki qaumi zaban/,
    "Urdu is the national language of Pakistan.",
    "Urdu Pakistan ki qaumi zaban hai.",
    "اردو پاکستان کی قومی زبان ہے۔"],
  [/founder of pakistan|quaid.?e.?azam (kaun|kon)|bani.?e.?pakistan/,
    "Quaid-e-Azam Muhammad Ali Jinnah is the founder of Pakistan.",
    "Quaid-e-Azam Muhammad Ali Jinnah Pakistan ke bani hain.",
    "قائداعظم محمد علی جناح پاکستان کے بانی ہیں۔"],
  [/pakistan (kab|when) (bana|azad|independence)|independence day of pakistan/,
    "Pakistan came into being on 14 August 1947.",
    "Pakistan 14 August 1947 ko bana tha.",
    "پاکستان 14 اگست 1947 کو بنا تھا۔"],
  [/currency of pakistan|pakistan ki currency/,
    "Pakistan's currency is the Pakistani Rupee (PKR / Rs.).",
    "Pakistan ki currency Pakistani Rupee (PKR / Rs.) hai.",
    "پاکستان کی کرنسی پاکستانی روپیہ (PKR) ہے۔"],
];
function generalFactReply(entry, lang) {
  const [, en, roman, ur] = entry;
  return lang === "ur" ? ur : lang === "roman" ? roman : en;
}

const JOKES = [
  "Why did the scarecrow win an award? Because he was outstanding in his field! 😄",
  "Farmer ne apni murgi se kaha: 'Tum bohat anday deti ho!' Murgi boli: 'Shukria, ye to mera egg-xtra talent hai!' 😄",
  "What do you call a wheat field that tells jokes? A real corn-y comedian — sirf gandum wala version! 😄",
];

// ---------- aam ilm (general knowledge) — bina key ke bhi sahi jawab ----------
// Ye woh aam sawal hain jo user ne khud test kiye hain: artificial
// intelligence, JavaScript, farming, fasal ki paidawar, gandum ki
// maloomat. Jawab har zabaan mein alag hai taake reply hamesha user
// ki apni zabaan mein aaye. Ye aam ilm hai, AgriConnect ka data
// NAHI — is mein koi price / quantity invent nahi hoti.
function aiDefinitionReply(lang) {
  if (lang === "ur") return "مصنوعی ذہانت (Artificial Intelligence) وہ ٹیکنالوجی ہے جس میں کمپیوٹر اور مشینیں انسان کی طرح سوچنے، سیکھنے اور فیصلے کرنے کی صلاحیت حاصل کرتی ہیں — جیسے آواز پہچاننا، زبان سمجھنا اور تصویروں کو پہچاننا۔ میں خود بھی اسی ٹیکنالوجی کی ایک مثال ہوں۔";
  if (lang === "roman") return "Artificial Intelligence (AI) wo technology hai jis mein computer aur machines insaan ki tarah sochna, seekhna aur faislay karna seekh jati hain — jaise awaz pehchanna, zabaan samajhna aur tasveerein pehchanna. Main khud bhi isi technology ki ek misaal hoon.";
  return "Artificial Intelligence (AI) is technology that lets computers and machines learn, reason and make decisions in a human-like way — for example understanding language, recognising voices and images, and answering questions. I am an example of it myself.";
}

function jsDefinitionReply(lang) {
  if (lang === "ur") return "JavaScript ایک پروگرامنگ زبان ہے جو ویب سائٹس کو interactive بنانے کے لیے استعمال ہوتی ہے۔ HTML سے صفحے کا ڈھانچہ بنتا ہے، CSS سے اس کی خوبصورتی، اور JavaScript سے اس میں حرکت اور زندگی آتی ہے — جیسے بٹن دبانے پر کچھ ہونا، فارم چیک ہونا، یا بغیر صفحہ reload کیے نئی معلومات آنا۔ یہ براؤزر میں بھی چلتی ہے اور Node.js کے ذریعے سرور پر بھی۔";
  if (lang === "roman") return "JavaScript aik programming language hai jo websites ko interactive banane ke liye use hoti hai. HTML se page ka structure banta hai, CSS se us ki khoobsurti, aur JavaScript se us mein harkat aur zindagi aati hai — jaise button dabane par kuch hona, form check hona, ya baghair page reload kiye nayi maloomat aana. Ye browser mein bhi chalti hai aur Node.js ke zariye server par bhi.";
  return "JavaScript is a programming language that makes websites interactive. HTML gives a page its structure, CSS gives it style, and JavaScript gives it behaviour — things happening when you tap a button, forms being checked, and new information loading without refreshing the page. It runs in the browser and, through Node.js, on servers too.";
}

function farmingReply(lang) {
  if (lang === "ur") return "کھیتی باڑی (farming) سے مراد فصلیں اگانا اور مویشی پالنا ہے تاکہ خوراک اور خام مال حاصل ہو۔ اس میں زمین کی تیاری، بیج بونا، پانی دینا (آبپاشی)، کھاد ڈالنا، کیڑوں سے حفاظت اور فصل کاٹنا شامل ہے۔ پاکستان میں گندم، چاول، مکئی، کپاس اور گنا بڑی فصلیں ہیں۔ کسی ایک فصل کے بارے میں تفصیل چاہیے تو اس کا نام لکھ دیں — اور اگر آپ AgriConnect پر اس کی live قیمت اور stock جاننا چاہتے ہیں تو وہ بھی live data سے بتا دوں گا۔";
  if (lang === "roman") return "Farming (kheti baari) ka matlab hai faslein ugana aur maveshi paalna taake khoraak aur khaam maal mile. Is mein zameen ki tayyari, beej bona, pani dena (aabpashi), khaad daalna, keeron se hifazat aur fasal kaatna shamil hai. Pakistan mein Wheat, Rice, Corn, Cotton aur Sugarcane bari faslein hain. Kisi ek fasal ki tafseel chahiye to us ka naam likh dein — aur AgriConnect par us ki live price aur stock bhi main live data se bata doon ga.";
  return "Farming is growing crops and raising livestock for food and raw materials. It covers preparing the land, sowing seed, watering (irrigation), fertilising, protecting crops from pests, and harvesting. In Pakistan the major crops are wheat, rice, corn, cotton and sugarcane. If you want detail on one crop, just name it — and I can also check its live price and stock on AgriConnect.";
}

function improveProductionReply(lang) {
  if (lang === "ur") return "فصل کی پیداوار بہتر کرنے کے اہم طریقے:\n• اچھا اور تصدیق شدہ بیج استعمال کریں\n• بوائی سے پہلے مٹی کا ٹیسٹ کرائیں اور اس کے مطابق کھاد دیں\n• وقت پر اور مناسب پانی دیں — زیادہ پانی بھی نقصان کرتا ہے\n• کیڑوں اور بیماریوں کی باقاعدہ نگرانی کریں\n• فصل کی تبدیلی (crop rotation) کریں تاکہ مٹی کی طاقت بحال رہے\n• موسم کی پیشگوئی دیکھ کر بوائی اور کٹائی کا وقت طے کریں\nکس فصل کی پیداوار کی بات ہو رہی ہے؟ نام لکھیں تو اسی کے حساب سے مزید مخصوص مشورہ دوں۔";
  if (lang === "roman") return "Fasal ki paidawar behtar karne ke ahem tareeqe:\n• Acha aur certified beej istemal karein\n• Bonaai se pehle mitti ka test karayein aur us ke mutabiq khaad dein\n• Waqt par aur munasib pani dein — zyada pani bhi nuqsan karta hai\n• Keeron aur bimariyon ki baqaida nigrani karein\n• Crop rotation karein taake mitti ki taaqat bahaal rahe\n• Mausam ki peshangoi dekh kar bonaai aur katai ka waqt tay karein\nKis fasal ki paidawar ki baat ho rahi hai? Naam likhein to usi ke hisaab se mazeed makhsoos mashwara doon.";
  return "Practical ways to improve crop production:\n• Use good, certified seed\n• Test your soil before sowing and fertilise according to the result\n• Irrigate on time and in the right amount — too much water also harms the crop\n• Monitor regularly for pests and disease and act early\n• Rotate crops so the soil recovers its strength\n• Time sowing and harvesting around the weather forecast\nWhich crop are you growing? Name it and I can make this more specific.";
}

/** SIRF season ka jawab — sowing + harvest months, bas. Follow-up
 * sawal ("What is its growing season?" jab pehle "Tell me about
 * corn" poochha gaya ho) par poora general text DOHRANA ghalat
 * hai: user ne sirf season poochha hai, jawab bhi sirf season ka
 * hoga. */
function seasonOnlyReply(cropName, lang) {
  const n = String(cropName || "").toLowerCase();
  const SEASONS = [
    [/corn|maize|makai/, {
      en: "Corn (Maize) growing season: Spring sowing in February–March (harvest May–June) and Kharif sowing in June–July (harvest October–November). The crop matures in about 90–120 days.",
      roman: "Makai (Corn) ka growing season: Baharia bonaai February–March mein (katai May–June) aur Kharif bonaai June–July mein hoti hai (katai October–November). Fasal taqreeban 90–120 din mein tayyar hoti hai.",
      ur: "مکئی (Corn) کا growing season: بہاریہ بوائی فروری–مارچ میں (کٹائی مئی–جون) اور خریف بوائی جون–جولائی میں ہوتی ہے (کٹائی اکتوبر–نومبر)۔ فصل تقریباً 90–120 دن میں تیار ہوتی ہے۔",
    }],
    [/wheat|gandum/, {
      en: "Wheat growing season: it is a Rabi crop — sowing from late October to December, harvest from late March to May.",
      roman: "Gandum (Wheat) ka growing season: ye Rabi ki fasal hai — bonaai October ke aakhir se December tak, katai March ke aakhir se May tak hoti hai.",
      ur: "گندم (Wheat) کا growing season: یہ ربیع کی فصل ہے — بوائی اکتوبر کے آخر سے دسمبر تک، کٹائی مارچ کے آخر سے مئی تک ہوتی ہے۔",
    }],
    [/rice|chawal/, {
      en: "Rice growing season: it is a Kharif crop — nursery in May–June, transplanting in June–July, harvest in October–November.",
      roman: "Chawal (Rice) ka growing season: ye Kharif ki fasal hai — paneeri May–June mein, muntaqili June–July mein, katai October–November mein hoti hai.",
      ur: "چاول (Rice) کا growing season: یہ خریف کی فصل ہے — پنیری مئی–جون میں، منتقلی جون–جولائی میں، کٹائی اکتوبر–نومبر میں ہوتی ہے۔",
    }],
    [/tomato|tamatar/, {
      en: "Tomatoes growing season: nursery in September–October, transplanting in October–November, picking from December to April (a spring crop is nursed in January–February).",
      roman: "Tamatar (Tomatoes) ka growing season: paneeri September–October mein, poday October–November mein muntaqil hote hain, chunai December se April tak chalti hai (bahar ki fasal ki paneeri January–February mein hoti hai).",
      ur: "ٹماٹر (Tomatoes) کا growing season: پنیری ستمبر–اکتوبر میں، پودے اکتوبر–نومبر میں منتقل ہوتے ہیں، چنائی دسمبر سے اپریل تک چلتی ہے (بہار کی فصل کی پنیری جنوری–فروری میں ہوتی ہے)۔",
    }],
    [/potato|aloo/, {
      en: "Potatoes growing season: a Rabi crop — planting in October–November in the plains (harvest January–February); in the hills, planting in February–March (harvest June–July).",
      roman: "Aloo (Potatoes) ka growing season: Rabi ki fasal hai — maidanon mein lagana October–November mein (katai January–February); pahari ilaqon mein February–March mein (katai June–July).",
      ur: "آلو (Potatoes) کا growing season: ربیع کی فصل ہے — میدانوں میں لگانا اکتوبر–نومبر میں (کٹائی جنوری–فروری)؛ پہاڑی علاقوں میں فروری–مارچ میں (کٹائی جون–جولائی)۔",
    }],
    [/onion|pyaz/, {
      en: "Onions growing season: a Rabi crop — nursery in October–November, transplanting in December–January, harvest in April–May.",
      roman: "Pyaz (Onions) ka growing season: Rabi ki fasal hai — paneeri October–November mein, muntaqili December–January mein, katai April–May mein hoti hai.",
      ur: "پیاز (Onions) کا growing season: ربیع کی فصل ہے — پنیری اکتوبر–نومبر میں، منتقلی دسمبر–جنوری میں، کٹائی اپریل–مئی میں ہوتی ہے۔",
    }],
    [/cotton|kapas/, {
      en: "Cotton growing season: a Kharif crop — sowing in April–May, picking from September to December.",
      roman: "Kapas (Cotton) ka growing season: Kharif ki fasal hai — bonaai April–May mein, chunai September se December tak hoti hai.",
      ur: "کپاس (Cotton) کا growing season: خریف کی فصل ہے — بوائی اپریل–مئی میں، چنائی ستمبر سے دسمبر تک ہوتی ہے۔",
    }],
    [/sugarcane|ganna/, {
      en: "Sugarcane growing season: planted in September–October (autumn) or February–March (spring), harvested after about 10–14 months, mainly in the November–March crushing season.",
      roman: "Ganna (Sugarcane) ka growing season: ye September–October (khazan) ya February–March (bahar) mein lagaya jata hai aur taqreeban 10–14 mahine baad kat-ta hai, khaas tor par November–March ke crushing season mein.",
      ur: "گنا (Sugarcane) کا growing season: یہ ستمبر–اکتوبر (خزاں) یا فروری–مارچ (بہار) میں لگایا جاتا ہے اور تقریباً 10–14 مہینے بعد کٹتا ہے، خاص طور پر نومبر–مارچ کے crushing season میں۔",
    }],
    [/chill|mirch/, {
      en: "Chillies growing season: nursery in January–February, transplanting in March–April, picking from May onwards for several months.",
      roman: "Mirch (Chillies) ka growing season: paneeri January–February mein, muntaqili March–April mein, chunai May se shuru ho kar mahinon chalti hai.",
      ur: "مرچ (Chillies) کا growing season: پنیری جنوری–فروری میں، منتقلی مارچ–اپریل میں، چنائی مئی سے شروع ہو کر مہینوں چلتی ہے۔",
    }],
    [/mustard|sarson/, {
      en: "Mustard growing season: a Rabi crop — sowing in October–November, harvest in February–March.",
      roman: "Sarson (Mustard) ka growing season: Rabi ki fasal hai — bonaai October–November mein, katai February–March mein hoti hai.",
      ur: "سرسوں (Mustard) کا growing season: ربیع کی فصل ہے — بوائی اکتوبر–نومبر میں، کٹائی فروری–مارچ میں ہوتی ہے۔",
    }],
    [/mango|aam/, {
      en: "Mango season: flowering in February–March and fruit harvest from May to August, depending on the variety. New trees are planted in July–August (monsoon) or February–March.",
      roman: "Aam (Mango) ka season: phool February–March mein aate hain aur phal May se August tak toota jata hai, qism ke hisaab se. Naye poday July–August (monsoon) ya February–March mein lagaye jate hain.",
      ur: "آم (Mango) کا season: پھول فروری–مارچ میں آتے ہیں اور پھل مئی سے اگست تک توڑا جاتا ہے، قسم کے حساب سے۔ نئے پودے جولائی–اگست (monsoon) یا فروری–مارچ میں لگائے جاتے ہیں۔",
    }],
    [/banana|kela/, {
      en: "Banana season: suckers are planted in February–March or September–October, and the first bunch is harvested about 12–15 months after planting.",
      roman: "Kela (Banana) ka season: poday February–March ya September–October mein lagaye jate hain, aur pehla guccha taqreeban 12–15 mahine baad kat-ta hai.",
      ur: "کیلا (Banana) کا season: پودے فروری–مارچ یا ستمبر–اکتوبر میں لگائے جاتے ہیں، اور پہلا گچھا تقریباً 12–15 مہینے بعد کٹتا ہے۔",
    }],
    [/apple|seb/, {
      en: "Apple season: dormant trees are planted in December–February, flowering in March–April, and fruit is picked from August to October.",
      roman: "Seb (Apple) ka season: poday December–February mein lagaye jate hain, phool March–April mein aate hain, aur phal August se October tak toota jata hai.",
      ur: "سیب (Apple) کا season: پودے دسمبر–فروری میں لگائے جاتے ہیں، پھول مارچ–اپریل میں آتے ہیں، اور پھل اگست سے اکتوبر تک توڑا جاتا ہے۔",
    }],
    [/orange|santra|malta/, {
      en: "Orange season: new plants are set out in February–March or August–September, and fruit is harvested mainly from November to February.",
      roman: "Santra (Orange) ka season: naye poday February–March ya August–September mein lagaye jate hain, aur phal khaas tor par November se February tak toota jata hai.",
      ur: "نارنگی (Orange) کا season: نئے پودے فروری–مارچ یا اگست–ستمبر میں لگائے جاتے ہیں، اور پھل خاص طور پر نومبر سے فروری تک توڑا جاتا ہے۔",
    }],
    [/lemon|nimbu/, {
      en: "Lemon season: new plants are set out in February–March or August–September; in warm areas it can fruit several times a year, with the main crop in summer.",
      roman: "Nimbu (Lemon) ka season: naye poday February–March ya August–September mein lagaye jate hain; garam ilaqon mein ye saal mein kayi baar phal de sakta hai, asal fasal garmiyon mein aati hai.",
      ur: "لیموں (Lemon) کا season: نئے پودے فروری–مارچ یا اگست–ستمبر میں لگائے جاتے ہیں؛ گرم علاقوں میں یہ سال میں کئی بار پھل دے سکتا ہے، اصل فصل گرمیوں میں آتی ہے۔",
    }],
    [/garlic|lehsan/, {
      en: "Garlic growing season: a Rabi crop — cloves planted in October–November, bulbs harvested in April–May.",
      roman: "Lehsan (Garlic) ka growing season: Rabi ki fasal hai — jaway October–November mein lagaye jate hain, gathliyan April–May mein nikali jati hain.",
      ur: "لہسن (Garlic) کا growing season: ربیع کی فصل ہے — جوے اکتوبر–نومبر میں لگائے جاتے ہیں، گٹھلیاں اپریل–مئی میں نکالی جاتی ہیں۔",
    }],
    [/ginger|adrak/, {
      en: "Ginger growing season: seed rhizomes planted in March–April, dug up after about 8–9 months in December–January.",
      roman: "Adrak (Ginger) ka growing season: beej ke tukray March–April mein lagaye jate hain aur taqreeban 8–9 mahine baad December–January mein khode jate hain.",
      ur: "ادرک (Ginger) کا growing season: بیج کے ٹکڑے مارچ–اپریل میں لگائے جاتے ہیں اور تقریباً 8–9 مہینے بعد دسمبر–جنوری میں کھودے جاتے ہیں۔",
    }],
    [/barley|jau/, {
      en: "Barley growing season: a Rabi crop — sowing in October–November (up to December), harvest in March–April.",
      roman: "Jau (Barley) ka growing season: Rabi ki fasal hai — bonaai October–November mein (December tak), katai March–April mein hoti hai.",
      ur: "جو (Barley) کا growing season: ربیع کی فصل ہے — بوائی اکتوبر–نومبر میں (دسمبر تک)، کٹائی مارچ–اپریل میں ہوتی ہے۔",
    }],
    [/chickpea|chana/, {
      en: "Chickpeas growing season: a Rabi crop — sowing in October–November, harvest in March–April.",
      roman: "Chana (Chickpeas) ka growing season: Rabi ki fasal hai — bonaai October–November mein, katai March–April mein hoti hai.",
      ur: "چنا (Chickpeas) کا growing season: ربیع کی فصل ہے — بوائی اکتوبر–نومبر میں، کٹائی مارچ–اپریل میں ہوتی ہے۔",
    }],
    [/peas|matar/, {
      en: "Peas growing season: a Rabi crop — sowing in October–November, green pods picked from December to March.",
      roman: "Matar (Peas) ka growing season: Rabi ki fasal hai — bonaai October–November mein, hari phaliyan December se March tak tooti jati hain.",
      ur: "مٹر (Peas) کا growing season: ربیع کی فصل ہے — بوائی اکتوبر–نومبر میں، ہری پھلیاں دسمبر سے مارچ تک توڑی جاتی ہیں۔",
    }],
    [/lentil|masoor/, {
      en: "Lentils growing season: a Rabi crop — sowing in October–November, harvest in March–April.",
      roman: "Masoor Daal (Lentils) ka growing season: Rabi ki fasal hai — bonaai October–November mein, katai March–April mein hoti hai.",
      ur: "مسور دال (Lentils) کا growing season: ربیع کی فصل ہے — بوائی اکتوبر–نومبر میں، کٹائی مارچ–اپریل میں ہوتی ہے۔",
    }],
    [/sunflower|surajmukhi/, {
      en: "Sunflower growing season: spring sowing in January–February (harvest April–May) and autumn sowing in July–August (harvest October–November).",
      roman: "Surajmukhi (Sunflower) ka growing season: bahar ki bonaai January–February mein (katai April–May) aur khazan ki bonaai July–August mein (katai October–November) hoti hai.",
      ur: "سورج مکھی (Sunflower) کا growing season: بہار کی بوائی جنوری–فروری میں (کٹائی اپریل–مئی) اور خزاں کی بوائی جولائی–اگست میں (کٹائی اکتوبر–نومبر) ہوتی ہے۔",
    }],
  ];
  for (const [re, texts] of SEASONS) {
    if (re.test(n)) return texts[lang] || texts.en;
  }
  return null;
}

/** Ek fasal ke baare mein AAM maloomat (growing season waghera) —
 * ye aam ilm hai, live price NAHI. Live price hamesha database se
 * alag se aati hai (follow-up handler dekho). */
function cropKnowledgeReply(cropName, lang, topic) {
  // Season ka sawal hamesha FOCUSED season-only jawab pata hai —
  // poora general text (kasht, mitti, pani sab) dobara nahi aata.
  if (topic === "season") {
    const focused = seasonOnlyReply(cropName, lang);
    if (focused) return focused;
  }
  const n = String(cropName || "").toLowerCase();
  const isWheat = /wheat|gandum/.test(n);
  const isRice = /rice|chawal/.test(n);
  if (topic === "season" || topic === "general") {
    if (isWheat) {
      if (lang === "ur") return "گندم (Wheat) ربیع کی فصل ہے۔ پاکستان میں اس کی بوائی عام طور پر اکتوبر کے آخر سے دسمبر تک ہوتی ہے اور کٹائی مارچ کے آخر سے مئی تک ہوتی ہے۔ اسے ٹھنڈا موسم پسند ہے — انکرن کے لیے تقریباً 15–20°C اور دانہ بھرنے کے وقت معتدل موسم بہترین رہتا ہے۔";
      if (lang === "roman") return "Gandum (Wheat) Rabi ki fasal hai. Pakistan mein is ki bonaai aam tor par October ke aakhir se December tak hoti hai aur katai March ke aakhir se May tak hoti hai. Ise thanda mausam pasand hai — ankur ke liye taqreeban 15–20°C aur dana bharne ke waqt mutadil mausam behtareen rehta hai.";
      return "Wheat is a Rabi (winter) crop. In Pakistan it is usually sown from late October to December and harvested from late March to May. It likes cool weather — around 15–20°C for germination, and mild weather while the grain fills.";
    }
    if (isRice) {
      if (lang === "ur") return "چاول (Rice) خریف کی فصل ہے۔ پاکستان میں پنیری مئی–جون میں تیار ہوتی ہے، فصل جون–جولائی میں منتقل ہوتی ہے اور کٹائی اکتوبر–نومبر میں ہوتی ہے۔ اسے گرم موسم اور وافر پانی چاہیے۔";
      if (lang === "roman") return "Chawal (Rice) Kharif ki fasal hai. Pakistan mein paneeri May–June mein tayyar hoti hai, fasal June–July mein muntaqil hoti hai aur katai October–November mein hoti hai. Ise garam mausam aur wafir pani chahiye.";
      return "Rice is a Kharif (summer) crop. In Pakistan the nursery is prepared in May–June, transplanting happens in June–July, and harvesting is in October–November. It needs warm weather and plenty of water.";
    }
    // Baqi tamam maloom faslon ki ASAL season / kasht maloomat —
    // Wheat aur Rice ki tarah har fasal ka apna jawab hai (season,
    // bonaai / katai ke mahine, mausam, mitti, pani aur bunyadi
    // kasht mashwara), teeno zabanon mein. Order ehtiyat se rakha
    // hai: Chickpeas Peas se pehle hai kyunke "chickpeas" mein
    // "peas" aata hai.
    const KNOWLEDGE = [
      [/corn|maize|makai/, {
        en: "Corn (Maize) is mainly a Kharif crop in Pakistan, with an important spring crop too. Spring sowing is in February–March (harvest May–June) and Kharif sowing is in June–July (harvest October–November); the crop matures in about 90–120 days. It needs warm weather (about 20–30°C), fertile well-drained loam, and steady water — especially at tasselling and grain-filling. Nitrogen is applied in split doses, and the field is kept weed-free in the first 4–5 weeks.",
        roman: "Makai (Corn) Pakistan mein bunyadi tor par Kharif ki fasal hai, aur is ki baharia fasal bhi hoti hai. Baharia bonaai February–March mein (katai May–June) aur Kharif bonaai June–July mein hoti hai (katai October–November); fasal taqreeban 90–120 din mein tayyar hoti hai. Ise garam mausam (taqreeban 20–30°C), zarkhaiz aur achi nikasi wali domat mitti, aur musalsal pani chahiye — khaas tor par sittay nikalne aur dana bharne ke waqt. Nitrogen khaad kishton mein di jati hai aur pehle 4–5 hafton mein khet ko jari bootiyon se saaf rakha jata hai.",
        ur: "مکئی (Corn) پاکستان میں بنیادی طور پر خریف کی فصل ہے اور اس کی بہاریہ فصل بھی ہوتی ہے۔ بہاریہ بوائی فروری–مارچ میں (کٹائی مئی–جون) اور خریف بوائی جون–جولائی میں ہوتی ہے (کٹائی اکتوبر–نومبر)؛ فصل تقریباً 90–120 دن میں تیار ہوتی ہے۔ اسے گرم موسم (تقریباً 20–30°C)، زرخیز اور اچھی نکاسی والی دومٹ مٹی اور مسلسل پانی چاہیے — خاص طور پر سٹے نکلنے اور دانہ بھرنے کے وقت۔ نائٹروجن کھاد قسطوں میں دی جاتی ہے اور پہلے 4–5 ہفتوں میں کھیت جڑی بوٹیوں سے صاف رکھا جاتا ہے۔",
      }],
      [/tomato|tamatar/, {
        en: "Tomatoes in Pakistan's plains are mainly a winter–spring crop: the nursery is sown in September–October, seedlings are transplanted in October–November, and picking runs from December to April; a spring crop is nursed in January–February. Tomatoes need mild warm weather (about 20–30°C) and are damaged by frost. Grow them in well-drained fertile loam, give support (staking) as plants grow, water regularly without waterlogging, and mulch helps keep fruit clean and moisture even.",
        roman: "Tamatar (Tomatoes) Pakistan ke maidani ilaqon mein bunyadi tor par sardiyon–bahar ki fasal hai: paneeri September–October mein boi jati hai, poday October–November mein muntaqil hote hain, aur chunai December se April tak chalti hai; bahar ki fasal ki paneeri January–February mein tayyar hoti hai. Tamatar ko mutadil garam mausam (taqreeban 20–30°C) chahiye aur pala (frost) ise nuqsan pohnchata hai. Ise zarkhaiz, achi nikasi wali domat mitti mein lagayein, podon ko sahara (staking) dein, baqaida pani dein lekin pani khara na honay dein, aur mulch se phal saaf aur nami barabar rehti hai.",
        ur: "ٹماٹر (Tomatoes) پاکستان کے میدانی علاقوں میں بنیادی طور پر سردیوں–بہار کی فصل ہے: پنیری ستمبر–اکتوبر میں بوئی جاتی ہے، پودے اکتوبر–نومبر میں منتقل ہوتے ہیں اور چنائی دسمبر سے اپریل تک چلتی ہے؛ بہار کی فصل کی پنیری جنوری–فروری میں تیار ہوتی ہے۔ ٹماٹر کو معتدل گرم موسم (تقریباً 20–30°C) چاہیے اور پالا (frost) اسے نقصان پہنچاتا ہے۔ اسے زرخیز، اچھی نکاسی والی دومٹ مٹی میں لگائیں، پودوں کو سہارا (staking) دیں، باقاعدہ پانی دیں لیکن پانی کھڑا نہ ہونے دیں، اور ملچ سے پھل صاف اور نمی برابر رہتی ہے۔",
      }],
      [/potato|aloo/, {
        en: "Potatoes are a Rabi crop in Pakistan's plains: the main autumn crop is planted in October–November and dug up in January–February, while in the hills planting is in spring (February–March) with harvest in June–July. Tubers form best in cool weather (about 15–20°C). Plant certified seed tubers in loose, well-drained sandy loam, earth up the rows as plants grow, irrigate lightly and regularly, and stop watering as the crop matures so the skins harden.",
        roman: "Aloo (Potatoes) Pakistan ke maidani ilaqon mein Rabi ki fasal hai: khazan ki asal fasal October–November mein lagti hai aur January–February mein khodi jati hai, jabke pahari ilaqon mein bonaai bahar (February–March) mein aur katai June–July mein hoti hai. Aloo ki gathliyan thande mausam (taqreeban 15–20°C) mein sab se achi banti hain. Tasdeeq-shuda beej aloo ko naram, achi nikasi wali retli domat mitti mein lagayein, poday barhne par mitti charhayein (earthing up), halka aur baqaida pani dein, aur fasal pakne par pani rok dein taake chilka sakht ho jaye.",
        ur: "آلو (Potatoes) پاکستان کے میدانی علاقوں میں ربیع کی فصل ہے: خزاں کی اصل فصل اکتوبر–نومبر میں لگتی ہے اور جنوری–فروری میں کھودی جاتی ہے، جبکہ پہاڑی علاقوں میں بوائی بہار (فروری–مارچ) میں اور کٹائی جون–جولائی میں ہوتی ہے۔ آلو کی گٹھلیاں ٹھنڈے موسم (تقریباً 15–20°C) میں سب سے اچھی بنتی ہیں۔ تصدیق شدہ بیج آلو کو نرم، اچھی نکاسی والی ریتلی دومٹ مٹی میں لگائیں، پودے بڑھنے پر مٹی چڑھائیں (earthing up)، ہلکا اور باقاعدہ پانی دیں، اور فصل پکنے پر پانی روک دیں تاکہ چھلکا سخت ہو جائے۔",
      }],
      [/onion|pyaz/, {
        en: "Onions are a Rabi crop in Pakistan: the nursery is sown in October–November, seedlings are transplanted in December–January, and bulbs are harvested in April–May (Sindh also grows a Kharif crop transplanted in August–September). Onions start best in cool weather and need dry, sunny weather while bulbs mature. Grow them in fertile well-drained loam, water lightly and regularly, and stop irrigation when tops start falling so bulbs cure and store well.",
        roman: "Pyaz (Onions) Pakistan mein Rabi ki fasal hai: paneeri October–November mein boi jati hai, poday December–January mein muntaqil hote hain, aur gathliyan April–May mein nikali jati hain (Sindh mein Kharif fasal bhi hoti hai jo August–September mein muntaqil hoti hai). Pyaz ki shuruaat thande mausam mein achi hoti hai aur gathliyan pakne ke waqt khushk, dhoop wala mausam chahiye. Ise zarkhaiz, achi nikasi wali domat mitti mein lagayein, halka aur baqaida pani dein, aur jab upar wale patay girne lagein to pani rok dein taake gathliyan achi tarah sookh kar store ho sakein.",
        ur: "پیاز (Onions) پاکستان میں ربیع کی فصل ہے: پنیری اکتوبر–نومبر میں بوئی جاتی ہے، پودے دسمبر–جنوری میں منتقل ہوتے ہیں اور گٹھلیاں اپریل–مئی میں نکالی جاتی ہیں (سندھ میں خریف فصل بھی ہوتی ہے جو اگست–ستمبر میں منتقل ہوتی ہے)۔ پیاز کی شروعات ٹھنڈے موسم میں اچھی ہوتی ہے اور گٹھلیاں پکنے کے وقت خشک، دھوپ والا موسم چاہیے۔ اسے زرخیز، اچھی نکاسی والی دومٹ مٹی میں لگائیں، ہلکا اور باقاعدہ پانی دیں، اور جب اوپر والے پتے گرنے لگیں تو پانی روک دیں تاکہ گٹھلیاں اچھی طرح سوکھ کر store ہو سکیں۔",
      }],
      [/mango|aam/, {
        en: "Mango is a perennial fruit tree, not a seasonal crop. In Pakistan it flowers in February–March and fruit is harvested from May to August, depending on variety (for example Sindhri in May–June and Chaunsa in July–August). New grafted trees are planted in the monsoon (July–August) or spring (February–March). Mango needs a hot tropical climate, deep well-drained soil, and protection from frost when young; mature trees need pruning after harvest, balanced fertiliser, and careful watering — heavy irrigation during flowering is avoided.",
        roman: "Aam (Mango) aik derpa phal daar darakht hai, koi mosami fasal nahi. Pakistan mein is par February–March mein phool aate hain aur phal May se August tak toota jata hai, qism ke hisaab se (masalan Sindhri May–June mein aur Chaunsa July–August mein). Naye qalam-shuda poday monsoon (July–August) ya bahar (February–March) mein lagaye jate hain. Aam ko garam aab-o-hawa, gehri aur achi nikasi wali mitti chahiye, aur chhote podon ko palay se bachana parta hai; bare darakhton ki katai ke baad tarash, mutawazan khaad aur ehtiyat se pani diya jata hai — phoolon ke waqt zyada pani se parhez kiya jata hai.",
        ur: "آم (Mango) ایک دیرپا پھل دار درخت ہے، کوئی موسمی فصل نہیں۔ پاکستان میں اس پر فروری–مارچ میں پھول آتے ہیں اور پھل مئی سے اگست تک توڑا جاتا ہے، قسم کے حساب سے (مثلاً سندھڑی مئی–جون میں اور چونسا جولائی–اگست میں)۔ نئے قلم شدہ پودے مون سون (جولائی–اگست) یا بہار (فروری–مارچ) میں لگائے جاتے ہیں۔ آم کو گرم آب و ہوا، گہری اور اچھی نکاسی والی مٹی چاہیے، اور چھوٹے پودوں کو پالے سے بچانا پڑتا ہے؛ بڑے درختوں کی کٹائی کے بعد تراش، متوازن کھاد اور احتیاط سے پانی دیا جاتا ہے — پھولوں کے وقت زیادہ پانی سے پرہیز کیا جاتا ہے۔",
      }],
      [/banana|kela/, {
        en: "Banana is a perennial crop in Pakistan (mainly Sindh). Suckers are planted in February–March or September–October, and the first bunch is harvested about 12–15 months after planting; after that ratoon crops keep coming. Banana needs a warm, frost-free climate (about 25–30°C), rich well-drained loam, and plenty of water and fertiliser throughout the year. Plants need protection from strong wind, and only one or two healthy suckers are kept per mat for the next crop.",
        roman: "Kela (Banana) Pakistan (khaas tor par Sindh) mein aik derpa fasal hai. Is ke poday (suckers) February–March ya September–October mein lagaye jate hain, aur pehla guccha taqreeban 12–15 mahine baad kat-ta hai; us ke baad ratoon faslein aati rehti hain. Kele ko garam, palay se mehfooz aab-o-hawa (taqreeban 25–30°C), zarkhaiz achi nikasi wali domat mitti, aur saal bhar wafir pani aur khaad chahiye. Podon ko tez hawa se bachayein, aur agli fasal ke liye har jhund mein sirf aik ya do sehatmand suckers rakhein.",
        ur: "کیلا (Banana) پاکستان (خاص طور پر سندھ) میں ایک دیرپا فصل ہے۔ اس کے پودے (suckers) فروری–مارچ یا ستمبر–اکتوبر میں لگائے جاتے ہیں، اور پہلا گچھا تقریباً 12–15 مہینے بعد کٹتا ہے؛ اس کے بعد ratoon فصلیں آتی رہتی ہیں۔ کیلے کو گرم، پالے سے محفوظ آب و ہوا (تقریباً 25–30°C)، زرخیز اچھی نکاسی والی دومٹ مٹی، اور سال بھر وافر پانی اور کھاد چاہیے۔ پودوں کو تیز ہوا سے بچائیں، اور اگلی فصل کے لیے ہر جھنڈ میں صرف ایک یا دو صحتمند suckers رکھیں۔",
      }],
      [/cotton|kapas/, {
        en: "Cotton is a Kharif crop in Pakistan: sowing is from April to May (into early June in some areas), and picking runs from September to December. It needs a long warm, sunny season (about 20–35°C) and well-drained fertile loam. Use approved (often BT) seed, apply fertiliser in split doses, irrigate at flowering and boll formation, and monitor closely for whitefly and pink bollworm; irrigation is stopped before final picking so the open bolls stay clean and dry.",
        roman: "Kapas (Cotton) Pakistan mein Kharif ki fasal hai: bonaai April se May tak hoti hai (kuch ilaqon mein June ke shuru tak), aur chunai September se December tak chalti hai. Ise lamba garam aur dhoop wala mausam (taqreeban 20–35°C) aur zarkhaiz, achi nikasi wali domat mitti chahiye. Manzoor-shuda (aksar BT) beej istemal karein, khaad kishton mein dein, phool aur tinday banne ke waqt pani dein, aur safed makkhi aur gulabi sundi ki sakht nigrani rakhein; aakhri chunai se pehle pani rok dein taake khule tinday saaf aur khushk rahein.",
        ur: "کپاس (Cotton) پاکستان میں خریف کی فصل ہے: بوائی اپریل سے مئی تک ہوتی ہے (کچھ علاقوں میں جون کے شروع تک)، اور چنائی ستمبر سے دسمبر تک چلتی ہے۔ اسے لمبا گرم اور دھوپ والا موسم (تقریباً 20–35°C) اور زرخیز، اچھی نکاسی والی دومٹ مٹی چاہیے۔ منظور شدہ (اکثر BT) بیج استعمال کریں، کھاد قسطوں میں دیں، پھول اور ٹینڈے بننے کے وقت پانی دیں، اور سفید مکھی اور گلابی سنڈی کی سخت نگرانی رکھیں؛ آخری چنائی سے پہلے پانی روک دیں تاکہ کھلے ٹینڈے صاف اور خشک رہیں۔",
      }],
      [/sugarcane|ganna/, {
        en: "Sugarcane is a long-duration crop in Pakistan: it is planted in autumn (September–October) or spring (February–March) and harvested after about 10–14 months, mainly in the November–March crushing season. It needs a hot climate, deep fertile well-drained soil, and a lot of water through the season. Healthy seed setts are planted in furrows, fertiliser is given in doses with earthing-up, and trash mulching between rows helps keep moisture and control weeds.",
        roman: "Ganna (Sugarcane) Pakistan mein lambi muddat ki fasal hai: ye khazan (September–October) ya bahar (February–March) mein lagaya jata hai aur taqreeban 10–14 mahine baad kat-ta hai, khaas tor par November–March ke crushing season mein. Ise garam aab-o-hawa, gehri zarkhaiz aur achi nikasi wali mitti, aur poore season mein bohat zyada pani chahiye. Sehatmand beej ke tukray (setts) khaaliyon mein lagaye jate hain, khaad kishton mein mitti charhane ke saath di jati hai, aur qataron ke darmiyan ghas-phoos ki mulch nami rakhti hai aur jari bootiyan rokti hai.",
        ur: "گنا (Sugarcane) پاکستان میں لمبی مدت کی فصل ہے: یہ خزاں (ستمبر–اکتوبر) یا بہار (فروری–مارچ) میں لگایا جاتا ہے اور تقریباً 10–14 مہینے بعد کٹتا ہے، خاص طور پر نومبر–مارچ کے crushing season میں۔ اسے گرم آب و ہوا، گہری زرخیز اور اچھی نکاسی والی مٹی، اور پورے season میں بہت زیادہ پانی چاہیے۔ صحتمند بیج کے ٹکڑے (setts) کھالیوں میں لگائے جاتے ہیں، کھاد قسطوں میں مٹی چڑھانے کے ساتھ دی جاتی ہے، اور قطاروں کے درمیان گھاس پھوس کی mulch نمی رکھتی ہے اور جڑی بوٹیاں روکتی ہے۔",
      }],
      [/chill|mirch/, {
        en: "Chillies are a warm-season crop: the nursery is sown in January–February, seedlings are transplanted in March–April, and picking starts from May and continues for months (Sindh also plants an autumn crop). They need warm weather (about 20–30°C), are hurt by frost, and grow best in well-drained fertile loam with regular light irrigation — waterlogging quickly damages the roots.",
        roman: "Mirch (Chillies) garam mausam ki fasal hai: paneeri January–February mein boi jati hai, poday March–April mein muntaqil hote hain, aur chunai May se shuru ho kar mahinon chalti hai (Sindh mein khazan ki fasal bhi lagti hai). Ise garam mausam (taqreeban 20–30°C) chahiye, pala nuqsan karta hai, aur ye zarkhaiz achi nikasi wali domat mitti mein baqaida halke pani ke saath sab se achi hoti hai — pani khara ho to jarrein jald kharab ho jati hain.",
        ur: "مرچ (Chillies) گرم موسم کی فصل ہے: پنیری جنوری–فروری میں بوئی جاتی ہے، پودے مارچ–اپریل میں منتقل ہوتے ہیں، اور چنائی مئی سے شروع ہو کر مہینوں چلتی ہے (سندھ میں خزاں کی فصل بھی لگتی ہے)۔ اسے گرم موسم (تقریباً 20–30°C) چاہیے، پالا نقصان کرتا ہے، اور یہ زرخیز اچھی نکاسی والی دومٹ مٹی میں باقاعدہ ہلکے پانی کے ساتھ سب سے اچھی ہوتی ہے — پانی کھڑا ہو تو جڑیں جلد خراب ہو جاتی ہیں۔",
      }],
      [/mustard|sarson/, {
        en: "Mustard (Sarson) is a Rabi oilseed crop in Pakistan: sown in October–November and harvested in February–March. It likes cool weather for growth and dry sunny weather at maturity, grows well in well-drained loam, and needs only light irrigation — usually one or two waterings — making it a good low-water crop.",
        roman: "Sarson (Mustard) Pakistan mein Rabi ki tail-daar fasal hai: bonaai October–November mein aur katai February–March mein hoti hai. Ise barhne ke liye thanda mausam aur pakne par khushk dhoop wala mausam pasand hai, ye achi nikasi wali domat mitti mein achi hoti hai, aur ise sirf halka pani chahiye — aam tor par aik ya do pani — is liye ye kam pani wali achi fasal hai.",
        ur: "سرسوں (Mustard) پاکستان میں ربیع کی تیل دار فصل ہے: بوائی اکتوبر–نومبر میں اور کٹائی فروری–مارچ میں ہوتی ہے۔ اسے بڑھنے کے لیے ٹھنڈا موسم اور پکنے پر خشک دھوپ والا موسم پسند ہے، یہ اچھی نکاسی والی دومٹ مٹی میں اچھی ہوتی ہے، اور اسے صرف ہلکا پانی چاہیے — عام طور پر ایک یا دو پانی — اس لیے یہ کم پانی والی اچھی فصل ہے۔",
      }],
      [/apple|seb/, {
        en: "Apple is a temperate fruit tree grown in Pakistan's northern highlands (Balochistan, Khyber Pakhtunkhwa, Gilgit-Baltistan and Murree). Dormant trees are planted in winter (December–February), they flower in spring (March–April), and fruit is picked from August to October depending on variety. Apples need winter chilling hours to fruit well, deep well-drained loam, annual winter pruning, and regular irrigation in the dry season.",
        roman: "Seb (Apple) Pakistan ke shumali pahari ilaqon (Balochistan, Khyber Pakhtunkhwa, Gilgit-Baltistan aur Murree) ka phal daar darakht hai. Soye hue poday sardiyon (December–February) mein lagaye jate hain, bahar (March–April) mein phool aate hain, aur phal August se October tak toota jata hai, qism ke hisaab se. Seb ko achay phal ke liye sardiyon ki thand (chilling hours) chahiye, gehri achi nikasi wali domat mitti, har saal sardiyon mein tarash, aur khushk mausam mein baqaida pani chahiye.",
        ur: "سیب (Apple) پاکستان کے شمالی پہاڑی علاقوں (بلوچستان، خیبر پختونخوا، گلگت بلتستان اور مری) کا پھل دار درخت ہے۔ سوئے ہوئے پودے سردیوں (دسمبر–فروری) میں لگائے جاتے ہیں، بہار (مارچ–اپریل) میں پھول آتے ہیں، اور پھل اگست سے اکتوبر تک توڑا جاتا ہے، قسم کے حساب سے۔ سیب کو اچھے پھل کے لیے سردیوں کی ٹھنڈ (chilling hours) چاہیے، گہری اچھی نکاسی والی دومٹ مٹی، ہر سال سردیوں میں تراش، اور خشک موسم میں باقاعدہ پانی چاہیے۔",
      }],
      [/orange|santra|malta/, {
        en: "Orange (citrus) is a perennial tree crop in Pakistan: new plants are set out in February–March or August–September, and fruit is harvested mainly from November to February. It needs a subtropical climate, protection from frost while young, and well-drained fertile soil. Trees are pruned lightly, fed with balanced fertiliser in split doses, irrigated regularly (especially at flowering and fruit growth), and watched for citrus pests and diseases.",
        roman: "Santra / Malta (Orange) Pakistan mein derpa darakht fasal hai: naye poday February–March ya August–September mein lagaye jate hain, aur phal khaas tor par November se February tak toota jata hai. Ise neem-garam (subtropical) aab-o-hawa, chhotay podon ke liye palay se hifazat, aur zarkhaiz achi nikasi wali mitti chahiye. Darakhton ki halki tarash hoti hai, khaad kishton mein di jati hai, baqaida pani diya jata hai (khaas tor par phool aur phal barhne ke waqt), aur citrus ke keeron aur bimariyon ki nigrani rakhi jati hai.",
        ur: "نارنگی / مالٹا (Orange) پاکستان میں دیرپا درخت فصل ہے: نئے پودے فروری–مارچ یا اگست–ستمبر میں لگائے جاتے ہیں، اور پھل خاص طور پر نومبر سے فروری تک توڑا جاتا ہے۔ اسے نیم گرم (subtropical) آب و ہوا، چھوٹے پودوں کے لیے پالے سے حفاظت، اور زرخیز اچھی نکاسی والی مٹی چاہیے۔ درختوں کی ہلکی تراش ہوتی ہے، کھاد قسطوں میں دی جاتی ہے، باقاعدہ پانی دیا جاتا ہے (خاص طور پر پھول اور پھل بڑھنے کے وقت)، اور citrus کے کیڑوں اور بیماریوں کی نگرانی رکھی جاتی ہے۔",
      }],
      [/lemon|nimbu/, {
        en: "Lemon is a citrus tree that, in Pakistan's warm areas, can flower and fruit several times a year, with the main crop in summer. New plants are set out in February–March or August–September. It needs warm weather, well-drained soil, and regular irrigation and feeding; light pruning keeps the canopy open, and young plants need protection from frost and hot dry winds.",
        roman: "Nimbu (Lemon) aik citrus darakht hai jo Pakistan ke garam ilaqon mein saal mein kayi baar phool aur phal de sakta hai, asal fasal garmiyon mein aati hai. Naye poday February–March ya August–September mein lagaye jate hain. Ise garam mausam, achi nikasi wali mitti, aur baqaida pani aur khaad chahiye; halki tarash se darakht khula rehta hai, aur chhote podon ko palay aur garam khushk hawa se bachana parta hai.",
        ur: "لیموں (Lemon) ایک citrus درخت ہے جو پاکستان کے گرم علاقوں میں سال میں کئی بار پھول اور پھل دے سکتا ہے، اصل فصل گرمیوں میں آتی ہے۔ نئے پودے فروری–مارچ یا اگست–ستمبر میں لگائے جاتے ہیں۔ اسے گرم موسم، اچھی نکاسی والی مٹی، اور باقاعدہ پانی اور کھاد چاہیے؛ ہلکی تراش سے درخت کھلا رہتا ہے، اور چھوٹے پودوں کو پالے اور گرم خشک ہوا سے بچانا پڑتا ہے۔",
      }],
      [/garlic|lehsan/, {
        en: "Garlic is a Rabi crop in Pakistan: cloves are planted in October–November and bulbs are harvested in April–May when the tops dry. It needs cool weather for growth, fertile well-drained loamy soil, and light regular irrigation; watering is stopped as bulbs mature so they cure and store well. Plant cloves point-up, about 2–3 cm deep, and keep the field weed-free.",
        roman: "Lehsan (Garlic) Pakistan mein Rabi ki fasal hai: is ke jaway October–November mein lagaye jate hain aur gathliyan April–May mein nikali jati hain jab upar wale patay sookh jayein. Ise barhne ke liye thanda mausam, zarkhaiz achi nikasi wali domat mitti, aur halka baqaida pani chahiye; gathliyan pakne par pani rok diya jata hai taake wo achi tarah sookh kar store hon. Jaway nok upar ki taraf rakh kar taqreeban 2–3 cm gehre lagayein aur khet ko jari bootiyon se saaf rakhein.",
        ur: "لہسن (Garlic) پاکستان میں ربیع کی فصل ہے: اس کے جوے اکتوبر–نومبر میں لگائے جاتے ہیں اور گٹھلیاں اپریل–مئی میں نکالی جاتی ہیں جب اوپر والے پتے سوکھ جائیں۔ اسے بڑھنے کے لیے ٹھنڈا موسم، زرخیز اچھی نکاسی والی دومٹ مٹی، اور ہلکا باقاعدہ پانی چاہیے؛ گٹھلیاں پکنے پر پانی روک دیا جاتا ہے تاکہ وہ اچھی طرح سوکھ کر store ہوں۔ جوے نوک اوپر کی طرف رکھ کر تقریباً 2–3 cm گہرے لگائیں اور کھیت کو جڑی بوٹیوں سے صاف رکھیں۔",
      }],
      [/ginger|adrak/, {
        en: "Ginger is a warm, humid-climate crop: seed rhizomes are planted in March–April and dug up after about 8–9 months, in December–January, when leaves yellow. It needs loose, rich, well-drained soil, partial shade, heavy mulching, and steady moisture without waterlogging — in Pakistan it suits the wetter northern foothills rather than the dry plains.",
        roman: "Adrak (Ginger) garam aur maratab aab-o-hawa ki fasal hai: beej ke tukray March–April mein lagaye jate hain aur taqreeban 8–9 mahine baad December–January mein khode jate hain, jab patay peelay par jayein. Ise naram, zarkhaiz, achi nikasi wali mitti, halki saaya, zyada mulch, aur musalsal nami chahiye lekin pani khara na ho — Pakistan mein ye khushk maidanon ki bajaye zyada barish wale shumali daman-e-koh ilaqon ke liye zyada munasib hai.",
        ur: "ادرک (Ginger) گرم اور مرطوب آب و ہوا کی فصل ہے: بیج کے ٹکڑے مارچ–اپریل میں لگائے جاتے ہیں اور تقریباً 8–9 مہینے بعد دسمبر–جنوری میں کھودے جاتے ہیں، جب پتے پیلے پڑ جائیں۔ اسے نرم، زرخیز، اچھی نکاسی والی مٹی، ہلکا سایہ، زیادہ mulch، اور مسلسل نمی چاہیے لیکن پانی کھڑا نہ ہو — پاکستان میں یہ خشک میدانوں کی بجائے زیادہ بارش والے شمالی دامنِ کوہ علاقوں کے لیے زیادہ مناسب ہے۔",
      }],
      [/barley|jau/, {
        en: "Barley (Jau) is a Rabi cereal in Pakistan: sown in October–November (up to December) and harvested in March–April. It likes cool weather like wheat but tolerates drought and salty soils better, and needs less water and fertiliser. Sow in well-drained soil, give one or two irrigations, and harvest promptly when the ears turn golden, as barley shatters if left too long.",
        roman: "Jau (Barley) Pakistan mein Rabi ki anaaj fasal hai: bonaai October–November mein (December tak) aur katai March–April mein hoti hai. Ise gandum ki tarah thanda mausam pasand hai lekin ye khushk-saali aur namkeen mitti ko zyada bardasht karta hai, aur ise pani aur khaad bhi kam chahiye. Achi nikasi wali mitti mein boyein, aik ya do pani dein, aur jab sittay sunehray ho jayein to foran katai karein, kyunke der karne se jau ke danay jharne lagte hain.",
        ur: "جو (Barley) پاکستان میں ربیع کی اناج فصل ہے: بوائی اکتوبر–نومبر میں (دسمبر تک) اور کٹائی مارچ–اپریل میں ہوتی ہے۔ اسے گندم کی طرح ٹھنڈا موسم پسند ہے لیکن یہ خشک سالی اور نمکین مٹی کو زیادہ برداشت کرتا ہے، اور اسے پانی اور کھاد بھی کم چاہیے۔ اچھی نکاسی والی مٹی میں بوئیں، ایک یا دو پانی دیں، اور جب سٹے سنہرے ہو جائیں تو فوراً کٹائی کریں، کیونکہ دیر کرنے سے جو کے دانے جھڑنے لگتے ہیں۔",
      }],
      [/chickpea|chana/, {
        en: "Chickpeas (Chana) are a Rabi pulse in Pakistan, grown largely rain-fed in dry areas like Thal: sown in October–November and harvested in March–April. They need cool, dry weather, well-drained sandy loam, and very little irrigation — excess water harms them. As a legume, chickpea fixes nitrogen and improves the soil for the next crop; avoid waterlogging and watch for pod borer.",
        roman: "Chana (Chickpeas) Pakistan mein Rabi ki daal fasal hai, jo zyada tar Thal jaise khushk ilaqon mein barani (baarish par) ugayi jati hai: bonaai October–November mein aur katai March–April mein hoti hai. Ise thanda, khushk mausam, achi nikasi wali retli domat mitti, aur bohat kam pani chahiye — zyada pani ise nuqsan karta hai. Daal-daar fasal honay ki wajah se chana mitti mein nitrogen jama karke agli fasal ke liye zameen behtar banata hai; pani khara na honay dein aur phali ke keeray (pod borer) ki nigrani rakhein.",
        ur: "چنا (Chickpeas) پاکستان میں ربیع کی دال فصل ہے، جو زیادہ تر تھل جیسے خشک علاقوں میں بارانی (بارش پر) اگائی جاتی ہے: بوائی اکتوبر–نومبر میں اور کٹائی مارچ–اپریل میں ہوتی ہے۔ اسے ٹھنڈا، خشک موسم، اچھی نکاسی والی ریتلی دومٹ مٹی، اور بہت کم پانی چاہیے — زیادہ پانی اسے نقصان کرتا ہے۔ دال دار فصل ہونے کی وجہ سے چنا مٹی میں نائٹروجن جمع کرکے اگلی فصل کے لیے زمین بہتر بناتا ہے؛ پانی کھڑا نہ ہونے دیں اور پھلی کے کیڑے (pod borer) کی نگرانی رکھیں۔",
      }],
      [/peas|matar/, {
        en: "Peas (Matar) are a Rabi vegetable in Pakistan: sown in October–November, with green pods picked repeatedly from December to March. They grow best in cool weather (about 13–18°C) in well-drained fertile loam, need light regular irrigation, and tall varieties need support to climb. As a legume they also fix nitrogen and leave the soil richer.",
        roman: "Matar (Peas) Pakistan mein Rabi ki sabzi hai: bonaai October–November mein hoti hai, aur hari phaliyan December se March tak baar baar tooti jati hain. Ye thande mausam (taqreeban 13–18°C) mein zarkhaiz achi nikasi wali domat mitti mein sab se achay hotay hain, inhein halka baqaida pani chahiye, aur lambi qismon ko charhne ke liye sahara chahiye. Daal-daar fasal honay ki wajah se matar bhi mitti mein nitrogen jama karke zameen ko zarkhaiz banate hain.",
        ur: "مٹر (Peas) پاکستان میں ربیع کی سبزی ہے: بوائی اکتوبر–نومبر میں ہوتی ہے، اور ہری پھلیاں دسمبر سے مارچ تک بار بار توڑی جاتی ہیں۔ یہ ٹھنڈے موسم (تقریباً 13–18°C) میں زرخیز اچھی نکاسی والی دومٹ مٹی میں سب سے اچھے ہوتے ہیں، انہیں ہلکا باقاعدہ پانی چاہیے، اور لمبی قسموں کو چڑھنے کے لیے سہارا چاہیے۔ دال دار فصل ہونے کی وجہ سے مٹر بھی مٹی میں نائٹروجن جمع کرکے زمین کو زرخیز بناتے ہیں۔",
      }],
      [/lentil|masoor/, {
        en: "Lentils (Masoor daal) are a Rabi pulse in Pakistan: sown in October–November and harvested in March–April. They need cool weather, well-drained loam, and little water — often just one irrigation — and they fix nitrogen, improving the soil. Excess moisture and waterlogging damage the crop, so drainage matters more than heavy watering.",
        roman: "Masoor Daal (Lentils) Pakistan mein Rabi ki daal fasal hai: bonaai October–November mein aur katai March–April mein hoti hai. Ise thanda mausam, achi nikasi wali domat mitti, aur kam pani chahiye — aksar sirf aik pani kaafi hota hai — aur ye nitrogen jama karke mitti ko behtar banati hai. Zyada nami aur khara pani fasal ko nuqsan karta hai, is liye zyada pani ki bajaye nikasi ka khayal zyada zaroori hai.",
        ur: "مسور دال (Lentils) پاکستان میں ربیع کی دال فصل ہے: بوائی اکتوبر–نومبر میں اور کٹائی مارچ–اپریل میں ہوتی ہے۔ اسے ٹھنڈا موسم، اچھی نکاسی والی دومٹ مٹی، اور کم پانی چاہیے — اکثر صرف ایک پانی کافی ہوتا ہے — اور یہ نائٹروجن جمع کرکے مٹی کو بہتر بناتی ہے۔ زیادہ نمی اور کھڑا پانی فصل کو نقصان کرتا ہے، اس لیے زیادہ پانی کی بجائے نکاسی کا خیال زیادہ ضروری ہے۔",
      }],
      [/sunflower|surajmukhi/, {
        en: "Sunflower is grown in Pakistan in two seasons: spring sowing in January–February (harvest April–May) and autumn sowing in July–August (harvest October–November). It needs warm sunny weather, well-drained fertile soil, and water especially at flowering and seed-filling. Use hybrid seed, keep spacing wide enough for the large heads, and bees nearby improve pollination and seed set.",
        roman: "Surajmukhi (Sunflower) Pakistan mein do mausamon mein ugayi jati hai: bahar ki bonaai January–February mein (katai April–May) aur khazan ki bonaai July–August mein (katai October–November). Ise garam dhoop wala mausam, zarkhaiz achi nikasi wali mitti, aur khaas tor par phool aur dana bharne ke waqt pani chahiye. Hybrid beej istemal karein, bare phoolon ke liye munasib faasla rakhein, aur aas paas shehad ki makhiyan hon to pollination aur dana ban-na behtar hota hai.",
        ur: "سورج مکھی (Sunflower) پاکستان میں دو موسموں میں اگائی جاتی ہے: بہار کی بوائی جنوری–فروری میں (کٹائی اپریل–مئی) اور خزاں کی بوائی جولائی–اگست میں (کٹائی اکتوبر–نومبر)۔ اسے گرم دھوپ والا موسم، زرخیز اچھی نکاسی والی مٹی، اور خاص طور پر پھول اور دانہ بھرنے کے وقت پانی چاہیے۔ Hybrid بیج استعمال کریں، بڑے پھولوں کے لیے مناسب فاصلہ رکھیں، اور آس پاس شہد کی مکھیاں ہوں تو pollination اور دانہ بننا بہتر ہوتا ہے۔",
      }],
    ];
    for (const [re, texts] of KNOWLEDGE) {
      if (re.test(n)) return texts[lang] || texts.en;
    }
    // Genuinely unknown crop: imaandari se kehna hai ke is fasal ki
    // season / kasht maloomat maujood nahi — koi deflection nahi,
    // koi price-query ki taraf dhakka nahi, aur koi invent ki hui
    // tafseel nahi.
    if (lang === "ur") return `معذرت، میرے پاس ${cropName} کے اگنے کے موسم اور کاشت کے بارے میں قابلِ اعتماد معلومات موجود نہیں ہیں، اس لیے میں اندازے سے کچھ نہیں کہوں گا۔`;
    if (lang === "roman") return `Maaf kijiye, mere paas ${cropName} ke ugne ke season aur kasht ke baare mein qaabil-e-aitmaad maloomat maujood nahi hain, is liye main andazay se kuch nahi kahoon ga.`;
    return `Sorry, I don't have reliable information about the growing season and cultivation of ${cropName}, so I won't guess.`;
  }
  return null;
}

function sellGuideReply(lang, role) {
  if (lang === "ur") return "اپنی فصل بیچنے کا طریقہ AgriConnect پر:\n1. Farmer portal میں \"Add New Crop\" کھولیں\n2. فصل کا نام، مقدار (kg)، قیمت فی kg، شہر اور تازگی (freshness) لکھیں — چاہیں تو فصل کی تصویر بھی لگا دیں\n3. Listing شائع کریں — وہ فوراً Marketplace میں live ہو جائے گی اور buyers اسے دیکھ سکیں گے\n4. Buyers آپ کی فصل پر Buy Now کریں گے یا بولی (bid) لگائیں گے — بولی آپ \"Live Bids\" میں دیکھ کر accept یا reject کر سکتے ہیں\n5. جلدی بکنے والی فصل کے لیے Urgent Sale لگائیں اور چاہیں تو auto-accept قیمت بھی طے کر دیں\n6. سٹوریج چاہیے تو پہلے Warehouse Booking سے فصل گودام میں رکھوا سکتے ہیں";
  if (lang === "roman") return "Apni fasal bechne ka tareeqa AgriConnect par:\n1. Farmer portal mein \"Add New Crop\" kholein\n2. Fasal ka naam, quantity (kg), price per kg, sheher aur freshness likhein — chahein to fasal ki photo bhi laga dein\n3. Listing publish karein — wo foran Marketplace mein live ho jayegi aur buyers use dekh sakenge\n4. Buyers aap ki fasal par Buy Now karenge ya boli (bid) lagayenge — boli aap \"Live Bids\" mein dekh kar accept ya reject kar sakte hain\n5. Jaldi bikne wali fasal ke liye Urgent Sale lagayein aur chahein to auto-accept price bhi tay kar dein\n6. Storage chahiye to pehle Warehouse Booking se fasal warehouse mein rakhwa sakte hain";
  return "How to sell your crops on AgriConnect:\n1. In the Farmer portal, open \"Add New Crop\"\n2. Enter the crop name, quantity (kg), price per kg, city and freshness — you can add a photo too\n3. Publish the listing — it goes live in the Marketplace straight away and buyers can see it\n4. Buyers will Buy Now or place bids on it — you review bids under \"Live Bids\" and accept or reject them\n5. For a crop that must sell fast, use Urgent Sale and optionally set an auto-accept price\n6. If you need storage first, use Warehouse Booking to store the crop in a warehouse";
}

function buyGuideReply(lang, cropName) {
  const target = cropName ? `"${cropName}"` : "the crop";
  if (lang === "ur") return `${cropName ? `${cropName} خریدنے` : "فصل خریدنے"} کا طریقہ:\n1. Marketplace کھولیں اور ${cropName ? cropName : "فصل"} تلاش کریں\n2. Listing کھول کر مقدار، قیمت، تازگی اور شہر دیکھیں\n3. فوراً خریدنا ہو تو \"Buy Now\" دبائیں — یا اپنی قیمت کی بولی (bid) لگا دیں\n4. ادائیگی کا طریقہ منتخب کریں — رقم delivery تک AgriConnect کے پاس محفوظ (held) رہتی ہے\n5. \"My Orders\" میں اپنا پتہ لکھیں اور loader منتخب کریں — loader فصل آپ تک پہنچائے گا`;
  if (lang === "roman") return `${cropName ? `${cropName} khareedne` : "Fasal khareedne"} ka tareeqa:\n1. Marketplace kholein aur ${cropName ? cropName : "fasal"} search karein\n2. Listing khol kar quantity, price, freshness aur sheher dekhein\n3. Foran khareedna ho to \"Buy Now\" dabayein — ya apni price ki boli (bid) laga dein\n4. Payment method choose karein — raqam delivery tak AgriConnect ke paas mehfooz (held) rehti hai\n5. \"My Orders\" mein apna address likhein aur loader choose karein — loader fasal aap tak pohnchayega`;
  return `How to purchase ${cropName || "a crop"} on AgriConnect:\n1. Open the Marketplace and search for ${target}\n2. Open the listing and check the quantity, price, freshness and city\n3. Tap \"Buy Now\" to buy at once — or place a bid at your own price\n4. Choose a payment method — your money stays safely held with AgriConnect until delivery\n5. In \"My Orders\", add your delivery address and choose a loader, who brings the crop to you`;
}

// ---------- broad local knowledge / intent layer ----------
// Sir / outsider kisi bhi tarah, kisi bhi topic par sawal kar sakta
// hai. Ye layer intent pehchan kar USI sawal ka jawab deti hai:
// project, roles, flows, tech, farming, Pakistan, casual — teeno
// zabanon mein. Live numbers (price/stock/rate/order) yahan NAHI
// bante; wo hamesha HISSA 2 mein live database se aate hain.
function tri(lang, en, roman, ur) {
  if (lang === "ur") return ur || roman;
  if (lang === "roman") return roman;
  return en;
}

function localKnowledgeReply(qFlat, message, lang, session) {
  const q = qFlat;
  const has = (re) => re.test(q) || re.test(message);
  // --- assistant ke baare mein ---
  if (has(/(chatgpt|chat gpt)/)) return tri(lang,
    "No, I am not ChatGPT. I am AgriConnect's own AI Assistant — I answer from this project's live data (crops, prices, warehouses, loaders, your orders) and general knowledge, in your language.",
    "Nahi, main ChatGPT nahi hoon. Main AgriConnect ka apna AI Assistant hoon — main is project ke live data (faslein, prices, warehouses, loaders, aap ke orders) aur aam maloomat se, aap ki zabaan mein jawab deta hoon.",
    "نہیں، میں ChatGPT نہیں ہوں۔ میں AgriConnect کا اپنا AI Assistant ہوں — میں اس project کے live data اور عام معلومات سے آپ کی زبان میں جواب دیتا ہوں۔");
  if (has(/(openai|open ai|gemini)/)) return tri(lang,
    "AgriConnect's AI Assistant can use OpenAI on the server when the project owner has configured it, and it always falls back to the built-in local assistant so it never stops answering. Either way, crop prices and stock come from AgriConnect's live database, never from a guess.",
    "AgriConnect ka AI Assistant server par Google Gemini ya OpenAI istemal kar sakta hai jab project owner ne use configure kiya ho, aur hamesha built-in local assistant par fallback kar jata hai taake jawab kabhi ruke nahi. Dono sooraton mein fasal ki price aur stock AgriConnect ke live database se aata hai, andazay se kabhi nahi.",
    "AgriConnect کا AI Assistant سرور پر Google Gemini یا OpenAI استعمال کر سکتا ہے جب project owner نے اسے configure کیا ہو، اور ہمیشہ built-in local assistant پر fallback کر جاتا ہے تاکہ جواب کبھی رکے نہیں۔ فصل کی قیمت اور stock ہمیشہ live database سے آتا ہے۔");
  if (has(/(kisne banaya|kis ne banaya|who made you|who created you|developer kaun|banaya kis)/)) return tri(lang,
    "I was built as part of the AgriConnect project by its developer, Zain Awan, to help farmers and buyers inside this system.",
    "Mujhe AgriConnect project ke developer Zain Awan ne is system ke andar farmers aur buyers ki madad ke liye banaya hai.",
    "مجھے AgriConnect project کے developer Zain Awan نے اس system کے اندر farmers اور buyers کی مدد کے لیے بنایا ہے۔");
  if (has(/(tumhari umar|your age|kitne saal ke ho|khana khate|khana khaya|soye ho|neend aati|thak gaye)/)) return tri(lang,
    "I am a software assistant, so I have no age, I do not eat and I do not sleep — I am simply here whenever you write a question.",
    "Main aik software assistant hoon, is liye meri koi umar nahi, main khana nahi khata aur sota bhi nahi — jab bhi aap sawal likhein, main yahin hazir hoon.",
    "میں ایک software assistant ہوں، اس لیے میری کوئی عمر نہیں، میں کھانا نہیں کھاتا اور سوتا بھی نہیں — جب بھی آپ سوال لکھیں، میں یہیں حاضر ہوں۔");
  if (has(/\b(ai|a\.i\.)\b.*(kya|what)|artificial intelligence kya|masnooi zehanat kya/)) return aiDefinitionReply(lang);

  // --- project: kya hai / maqsad / features / kaise kaam karta hai ---
  if (!has(/(next\.?js|react|technology|tech stack|kis mein bana|kis me bana)/) && has(/(agriconnect|agri connect|ایگری کنیکٹ|ایگریکنیکٹ)/) && has(/(kya hai|kya h|what is|kis liye|maqsad|purpose|features|kaise kaam|how does|explain|samjhao|batao|کیا ہے|مقصد)/)
    || (!has(/(next\.?js|react|technology|tech stack|kis mein bana|kis me bana)/) && has(/(ye project|is project|ye system|is system|ye website|is website|ye app|is app).*(kya hai|hai kya|asal|asaan|asan|kis liye|maqsad|purpose|features|kaise kaam|what|why|banaya|bana hai)/))
    || has(/(project|system) (ka )?(maqsad|purpose|features)/)) {
    return tri(lang,
      "AgriConnect is an Agriculture Management System that connects farmers directly with buyers — without the middleman. A farmer lists his crop (quantity, price per kg, city, freshness), buyers Buy Now or place bids, the farmer accepts the bid he likes, payment stays safely held (escrow) until delivery, a loader delivers the crop to the buyer's address, and warehouses store crops when needed. It has Farmer, Buyer, Loader, Warehouse Manager and Admin portals, live mandi rates, Urgent Sale for spoiling crops, chat between connected users, notifications and this AI Assistant.",
      "AgriConnect aik Agriculture Management System hai jo farmer ko seedha buyer se jorta hai — beech wale middleman ke baghair. Farmer apni fasal list karta hai (quantity, price per kg, sheher, freshness), buyer Buy Now karta hai ya boli (bid) lagata hai, farmer jis ki boli pasand aaye use accept karta hai, payment delivery tak AgriConnect ke paas mehfooz (escrow) rehti hai, loader fasal buyer ke address par pohnchata hai, aur zaroorat par warehouse mein fasal store bhi hoti hai. Is mein Farmer, Buyer, Loader, Warehouse Manager aur Admin portals hain, live mandi rates, kharab hoti fasal ke liye Urgent Sale, connected users ke darmiyan chat, notifications aur ye AI Assistant hai.",
      "AgriConnect ایک Agriculture Management System ہے جو کسان کو سیدھا buyer سے جوڑتا ہے — بیچ والے middleman کے بغیر۔ کسان اپنی فصل list کرتا ہے (مقدار، قیمت فی kg، شہر، تازگی)، buyer Buy Now کرتا ہے یا بولی لگاتا ہے، کسان جس کی بولی پسند آئے اسے accept کرتا ہے، ادائیگی delivery تک محفوظ (escrow) رہتی ہے، loader فصل buyer کے پتے پر پہنچاتا ہے اور ضرورت پر warehouse میں فصل store بھی ہوتی ہے۔ اس میں Farmer، Buyer، Loader، Warehouse Manager اور Admin portals، live mandi rates، خراب ہوتی فصل کے لیے Urgent Sale، chat، notifications اور یہ AI Assistant ہے۔");
  }
  if (has(/(technology|tech stack|kis mein bana|kis me bana|kis language mein|framework|stack kya|bana hai kis)/)) return tri(lang,
    "AgriConnect is built with Next.js (JavaScript only — no TypeScript): the frontend uses React components and the backend API routes live in the same project, MongoDB Atlas as the database, and it is deployed live on Vercel. Crop photos are handled with Cloudinary, passwords are hashed, and login sessions use secure JWT cookies.",
    "AgriConnect Next.js mein bana hai (sirf JavaScript — TypeScript nahi) — frontend React components se banta hai aur backend API routes bhi isi Next.js project mein hain. Database MongoDB Atlas hai aur ye Vercel par live deploy hai. Fasal ki photos Cloudinary se aati hain, passwords hash hote hain aur login session secure JWT cookie se chalta hai.",
    "AgriConnect Next.js میں بنا ہے (صرف JavaScript — TypeScript نہیں) — frontend بھی اور backend API routes بھی اسی میں ہیں۔ Database MongoDB Atlas ہے اور یہ Vercel پر live deploy ہے۔");
  if (has(/(database konsa|database kya|konsa database|which database|data kahan store|data kahan save)/)) return tri(lang,
    "The database is MongoDB Atlas (a cloud NoSQL database). Users, crop listings, bids, orders, warehouses, loaders, mandi rates, messages and notifications are all stored there, which is why every portal sees the same live data.",
    "Database MongoDB Atlas hai (cloud NoSQL database). Users, crop listings, bids, orders, warehouses, loaders, mandi rates, messages aur notifications sab wahin store hote hain — is liye har portal ko aik hi live data dikhta hai.",
    "Database MongoDB Atlas ہے (cloud NoSQL database)۔ Users، listings، bids، orders، warehouses، loaders، mandi rates، messages اور notifications سب وہیں store ہوتے ہیں۔");
  if (has(/(host|deploy|vercel|live kahan|kahan chalta hai website|server kahan)/) && has(/(project|website|agriconnect|deploy|host|vercel|live)/)) return tri(lang,
    "AgriConnect is deployed live on Vercel — the Next.js frontend and its backend API routes both run there, connected to the MongoDB Atlas database.",
    "AgriConnect Vercel par live deploy hai — Next.js frontend aur us ki backend API routes dono wahin chalte hain, MongoDB Atlas database se connected.",
    "AgriConnect Vercel پر live deploy ہے — Next.js frontend اور backend API routes دونوں وہیں چلتے ہیں۔");
  if (has(/(security|secure|password.*(safe|secure|hash)|data safe|hack)/)) return tri(lang,
    "Passwords are never stored as plain text — they are hashed (bcrypt) in the database. Login uses a secure httpOnly JWT cookie, every portal only shows its own role's data, and Admin is hidden from the public site. Payment money stays held until delivery is confirmed.",
    "Passwords kabhi plain text mein store nahi hote — database mein hash (bcrypt) ho kar rehte hain. Login secure httpOnly JWT cookie se hota hai, har portal sirf apne role ka data dikhata hai, aur Admin public site se chhupa hua hai. Payment ki raqam delivery confirm honay tak held rehti hai.",
    "Passwords کبھی plain text میں store نہیں ہوتے — database میں hash (bcrypt) ہو کر رہتے ہیں۔ Login secure httpOnly JWT cookie سے ہوتا ہے اور Admin public site سے چھپا ہوا ہے۔");
  if (has(/(commission|fees kitni|charges kitne leta|agriconnect kitna leta)/)) return tri(lang,
    "In this system AgriConnect does not deduct a commission from the farmer's crop price — the order total is the crop quantity × the agreed price per kg, and the loader's transport fee is separate, at the loader's own rate. If a commission model is added later, it would be shown clearly before checkout.",
    "Is system mein AgriConnect farmer ki fasal ki price se koi commission nahi kaatta — order ka total fasal ki quantity × tay-shuda price per kg hota hai, aur loader ki transport fee alag hoti hai, loader ke apne rate par. Agar baad mein commission model aaye to wo checkout se pehle wazeh dikhaya jayega.",
    "اس system میں AgriConnect کسان کی فصل کی قیمت سے کوئی commission نہیں کاٹتا — order کا total مقدار × طے شدہ قیمت فی kg ہوتا ہے اور loader کی transport fee الگ ہوتی ہے۔");
  if (has(/(middleman|beech wala|faida|benefit|kyun use|why use|problem.*solve|masla.*hal)/) && has(/(farmer|kisan|agriconnect|project|system|middleman|beech)/)) return tri(lang,
    "The benefit is direct trade: the farmer lists his crop and buyers bid openly, so the farmer sees real market prices and chooses whom to sell to — the middleman who used to buy cheap and sell expensive is removed. The buyer gets freshness, city and farmer details before paying, payment is held safely until delivery, and loaders and warehouses are connected in the same system.",
    "Faida seedhi tijarat hai: farmer apni fasal list karta hai aur buyers khuli boli lagate hain, is liye farmer ko asal market price dikhti hai aur wo khud choose karta hai kis ko bechna hai — beech wala middleman jo sasta khareed kar mehnga bechta tha, khatam ho jata hai. Buyer ko payment se pehle freshness, sheher aur farmer ki tafseel milti hai, payment delivery tak mehfooz rehti hai, aur loader aur warehouse bhi isi system mein connected hain.",
    "فائدہ سیدھی تجارت ہے: کسان اپنی فصل list کرتا ہے اور buyers کھلی بولی لگاتے ہیں، اس لیے کسان کو اصل market price دکھتی ہے اور وہ خود choose کرتا ہے کس کو بیچنا ہے — بیچ والا middleman ختم ہو جاتا ہے۔");
  if (has(/(who can use|kon use kar|kaun use kar|kis ke liye hai ye|users kon|roles kon|kitne role|kitne portal)/)) return tri(lang,
    "Five kinds of users use AgriConnect: Farmers (list and sell crops), Buyers (buy or bid), Loaders (transport crops at their own rate), Warehouse Managers (store crops and approve bookings), and Admin (manages users, mandi rates, warehouses and complaints).",
    "AgriConnect ko paanch tarah ke users istemal karte hain: Farmer (fasal list karke bechta hai), Buyer (khareedta hai ya boli lagata hai), Loader (apne rate par fasal pohnchata hai), Warehouse Manager (fasal store karta hai aur bookings approve karta hai), aur Admin (users, mandi rates, warehouses aur complaints manage karta hai).",
    "AgriConnect کو پانچ طرح کے users استعمال کرتے ہیں: Farmer، Buyer، Loader، Warehouse Manager اور Admin۔");
  if (has(/(future scope|future mein|aage kya|improvement|limitation|kami kya)/) && has(/(project|system|agriconnect|future|scope|limitation)/)) return tri(lang,
    "Future scope: real JazzCash/Easypaisa merchant gateway for live money movement, GPS live tracking of loaders, crop price prediction from mandi history, and a mobile app. The current payment flow already works on the escrow model — money held until delivery, then released.",
    "Future scope ye hai: asli paisay ki movement ke liye JazzCash/Easypaisa merchant gateway, loaders ki GPS live tracking, mandi history se price prediction, aur mobile app. Abhi payment flow escrow model par chalta hai — raqam delivery tak held, phir release.",
    "Future scope: JazzCash/Easypaisa merchant gateway، loaders کی GPS live tracking، price prediction اور mobile app۔");

  // --- roles ---
  const roleAsk = has(/(kya karta|kya karti|kaam kya|role kya|role hai|zimmedari|what does|role of|کا کام|کیا کرتا)/);
  if (roleAsk && has(/\bfarmer\b|kisan|کسان/)) return tri(lang,
    "The Farmer lists his crops in the Marketplace with quantity, price per kg, city and freshness; receives Buy Now orders and bids; accepts or rejects bids (his choice when many buyers bid); can put a spoiling crop on Urgent Sale with an auto-accept price; books warehouse storage; requests loaders; and chats with buyers, loaders and warehouse managers.",
    "Farmer apni fasal Marketplace mein list karta hai — quantity, price per kg, sheher aur freshness ke saath. Use Buy Now orders aur boliyan (bids) aati hain; jab kai buyers bid karein to farmer ki marzi hai kis ki boli accept kare. Kharab hoti fasal ko Urgent Sale par auto-accept price ke saath laga sakta hai, warehouse booking kar sakta hai, loader mangwa sakta hai, aur buyers, loaders aur warehouse managers se chat kar sakta hai.",
    "Farmer اپنی فصل Marketplace میں list کرتا ہے، orders اور بولیاں وصول کرتا ہے، جس کی بولی پسند آئے اسے accept کرتا ہے، خراب ہوتی فصل Urgent Sale پر لگا سکتا ہے، warehouse booking اور loader بھی مانگ سکتا ہے۔");
  if (roleAsk && has(/\bbuyer\b|kharidar|خریدار/)) return tri(lang,
    "The Buyer browses the Marketplace, checks each crop's price, quantity, freshness and city, then either Buys Now at the listed price or places a bid at his own price. He chooses the payment method and a loader, gives his delivery address, tracks the order, and chats with the farmer and loader.",
    "Buyer Marketplace mein faslein dekhta hai — price, quantity, freshness aur sheher check karke ya to listed price par Buy Now karta hai ya apni price ki boli (bid) lagata hai. Payment method aur loader choose karta hai, apna delivery address deta hai, order track karta hai, aur farmer aur loader se chat karta hai.",
    "Buyer Marketplace میں فصلیں دیکھ کر Buy Now کرتا ہے یا اپنی قیمت کی بولی لگاتا ہے، payment اور loader منتخب کرتا ہے اور order track کرتا ہے۔");
  if (roleAsk && has(/\bloader\b|transporter|لوڈر/)) return tri(lang,
    "The Loader is the transporter: he sets his own vehicle, capacity and rate per kg, receives delivery jobs and transport requests, accepts the ones he wants, picks the crop up from the farm or warehouse, delivers it to the buyer's address, reports his live location, and records delivery proof. He can chat with the farmer and buyer.",
    "Loader transporter hai: wo apni gaari, capacity aur rate per kg khud set karta hai, delivery jobs aur transport requests use aati hain, jo pasand aaye accept karta hai, fasal farm ya warehouse se utha kar buyer ke address par pohnchata hai, apni live location batata hai aur delivery proof record karta hai. Farmer aur buyer se chat bhi kar sakta hai.",
    "Loader transporter ہے: اپنی گاڑی، capacity اور rate خود set کرتا ہے، delivery jobs accept کر کے فصل buyer کے پتے پر پہنچاتا ہے۔");
  if (roleAsk && has(/(warehouse manager|warehouse wala|godam wala)/)) return tri(lang,
    "The Warehouse Manager adds his warehouse with city, capacity and storage rate per kg; receives farmers' booking requests; approves or rejects them; and manages the stored stock with its freshness. Approved crops appear in his warehouse stock and can later be picked up from the warehouse when sold.",
    "Warehouse Manager apna warehouse add karta hai — sheher, capacity aur storage rate per kg ke saath. Farmers ki booking requests use aati hain; wo approve ya reject karta hai aur stored stock ko freshness ke saath manage karta hai. Approve shuda fasal us ke warehouse stock mein aa jati hai aur bikne par loader wahin se utha leta hai.",
    "Warehouse Manager اپنا warehouse add کرتا ہے، farmers کی booking requests approve یا reject کرتا ہے اور stored stock manage کرتا ہے۔");
  if (roleAsk && has(/\badmin\b|ایڈمن/)) return tri(lang,
    "Admin manages the whole system: all users (farmers, buyers, loaders, warehouse managers), warehouses, mandi rates, weather advisories, complaints and support, and overall orders and activity. Admin is hidden from the public site and signs in separately.",
    "Admin poora system manage karta hai: tamam users (farmers, buyers, loaders, warehouse managers), warehouses, mandi rates, weather advisories, complaints aur support, aur kul orders aur activity. Admin public site se chhupa hota hai aur alag se login karta hai.",
    "Admin پورا system manage کرتا ہے: تمام users، warehouses، mandi rates، weather advisories اور complaints۔");

  // --- auth ---
  if (has(/(register|sign ?up|account (kaise )?bana|account banana|رجسٹر|اکاؤنٹ بنانا)/) && has(/(kaise|how|karoon|karun|karna|bana|رجسٹر|کیسے)/)) return tri(lang,
    "To register: tap Sign Up / Register, choose your role (Farmer, Buyer, Loader or Warehouse Manager), write your name, email, phone, city and password, and submit. Then log in with the same email and password — you will land in your own portal.",
    "Register karne ka tareeqa: Sign Up / Register dabayein, apna role choose karein (Farmer, Buyer, Loader ya Warehouse Manager), naam, email, phone, sheher aur password likh kar submit karein. Phir usi email aur password se login karein — aap seedha apne portal mein pohnch jayenge.",
    "Register کرنے کا طریقہ: Sign Up دبائیں، اپنا role منتخب کریں (Farmer، Buyer، Loader یا Warehouse Manager)، نام، email، phone، شہر اور password لکھ کر submit کریں۔ پھر اسی email اور password سے login کریں۔");
  if (has(/(password bhool|forgot password|password yaad nahi|password reset)/)) return tri(lang,
    "If you forgot your password, first make sure you are using the same email you registered with and check caps lock. If it still does not work, contact the Admin through support/complaints so your account can be verified and helped — never share your password with anyone.",
    "Agar password bhool gaye hain to pehle check karein ke wahi email istemal ho raha hai jis se register kiya tha, aur caps lock bhi dekh lein. Phir bhi na chale to support/complaints ke zariye Admin se rabta karein taake account verify karke madad ho sake — apna password kisi ke saath share na karein.",
    "اگر password بھول گئے ہیں تو وہی email استعمال کریں جس سے register کیا تھا۔ پھر بھی نہ چلے تو support کے ذریعے Admin سے رابطہ کریں۔");
  if (has(/(login|log in|sign in|لاگ ان)/) && has(/(kaise|how|karoon|karun|hota|nahi ho raha|problem|masla|کیسے)/)) return tri(lang,
    "To log in: open the Login page, choose your role (Farmer, Buyer, Loader or Warehouse Manager), enter the email and password you registered with, and tap Login — you go straight to your portal. If login fails, check that the role matches your account and the email/password are exactly right; if you have no account yet, register first.",
    "Login ka tareeqa: Login page kholein, apna role choose karein (Farmer, Buyer, Loader ya Warehouse Manager), register wala email aur password likhein aur Login dabayein — aap seedha apne portal mein pohnch jayenge. Login na ho to check karein ke role aap ke account wala hi hai aur email/password bilkul sahi hain; account na ho to pehle register karein.",
    "Login کا طریقہ: Login page کھولیں، اپنا role منتخب کریں، register والا email اور password لکھیں اور Login دبائیں۔");

  // --- payment / escrow / refund / charges ---
  if (has(/(escrow|held|payment.*(kaise|how|hogi|hota|system)|paisay kaise|paise kaise|raqam kaise|jazzcash|easypaisa|cash on delivery|\bcod\b|real payment|asli payment|ادائیگی|رقم کیسے)/)
    && !has(/(meri payment|my payment|release hui|payment status)/)) return tri(lang,
    "Payment works on an escrow model: at checkout the buyer chooses JazzCash, Easypaisa, Bank Transfer, Card or Cash on Delivery. The money stays safely HELD with AgriConnect — it does not go to the farmer immediately. The loader delivers the crop, delivery is confirmed, and only then is the payment RELEASED to the farmer. If delivery fails, the money is refunded to the buyer. For live money movement, a JazzCash/Easypaisa merchant account is connected to this same flow.",
    "Payment escrow model par hoti hai: checkout par buyer JazzCash, Easypaisa, Bank Transfer, Card ya Cash on Delivery choose karta hai. Raqam AgriConnect ke paas mehfooz HELD rehti hai — farmer ko foran nahi jati. Loader fasal pohnchata hai, delivery confirm hoti hai, tab hi payment farmer ko RELEASE hoti hai. Delivery na ho to raqam buyer ko refund ho jati hai. Asli paisay ki movement ke liye isi flow ke saath JazzCash/Easypaisa merchant account connect hota hai.",
    "ادائیگی escrow model پر ہوتی ہے: buyer JazzCash، Easypaisa، Bank Transfer، Card یا Cash on Delivery منتخب کرتا ہے۔ رقم AgriConnect کے پاس محفوظ HELD رہتی ہے، delivery confirm ہونے پر farmer کو RELEASE ہوتی ہے، اور delivery نہ ہو تو buyer کو refund ہو جاتی ہے۔");
  if (has(/(refund|cancel.*order|order.*cancel|paisay wapas|paise wapas)/)) return tri(lang,
    "If an order is cancelled or the delivery cannot be completed, the held payment is refunded to the buyer — that is exactly why the money stays held with AgriConnect until delivery is confirmed, instead of going straight to the farmer.",
    "Agar order cancel ho jaye ya delivery mukammal na ho sake to held raqam buyer ko refund ho jati hai — yehi wajah hai ke paisa delivery confirm honay tak AgriConnect ke paas held rehta hai, seedha farmer ko nahi jata.",
    "اگر order cancel ہو جائے یا delivery مکمل نہ ہو تو held رقم buyer کو refund ہو جاتی ہے۔");
  if (has(/(delivery charges|delivery charge|transport charges|kiraya kitna|delivery fee|loader charges)/)) return tri(lang,
    "Delivery charges are the loader's own rate: every loader sets his rate per kg, so the transport fee is quantity (kg) × that loader's rate. You see each loader's rate before choosing, in Transport & Loaders and at checkout — ask me \"loader ka rate kya hai\" and I will list the live loaders with their rates.",
    "Delivery charges loader ka apna rate hota hai: har loader apna rate per kg khud set karta hai, is liye transport fee quantity (kg) × us loader ka rate banti hai. Choose karne se pehle har loader ka rate Transport & Loaders aur checkout par dikhta hai — mujh se \"loader ka rate kya hai\" poochein, main live loaders un ke rates ke saath bata doon ga.",
    "Delivery charges loader کا اپنا rate ہوتا ہے: transport fee مقدار (kg) × loader کا rate بنتی ہے۔");

  // --- urgent / auto-accept / bid samjhaya ---
  if (has(/(auto.?accept)/) && has(/(kya|what|kaise|how|hota|matlab)/)) return tri(lang,
    "Auto-accept is an Urgent Sale setting: the farmer sets a minimum total price in advance. If a buyer's bid reaches that price or more, the order is created automatically — the farmer does not have to wait or press accept. Bids below it still go to the farmer, who can accept any of them himself.",
    "Auto-accept Urgent Sale ki setting hai: farmer pehle se aik kam-az-kam total price set kar deta hai. Buyer ki boli us price par ya us se zyada aaye to order khud-ba-khud ban jata hai — farmer ko intezaar ya accept dabane ki zaroorat nahi. Us se kam boliyan phir bhi farmer ke paas jati hain, wo khud koi bhi accept kar sakta hai.",
    "Auto-accept Urgent Sale کی setting ہے: کسان پہلے سے کم از کم total price set کر دیتا ہے، اس قیمت پر یا زیادہ بولی آئے تو order خود بخود بن جاتا ہے۔");
  if (has(/(urgent sale|urgent sell)/) && has(/(kya|what|kyun|why|kaise|how|hoti|hota|matlab)/) && !has(/(rate|price|kitna|available|live hai|par hai)/)) return tri(lang,
    "Urgent Sale is for a crop that is spoiling or must sell fast: the farmer marks the listing Urgent, often at a lower price, and can set an auto-accept price so a good bid becomes an order instantly. Example: a crop worth Rs. 10,000 that is going bad can be put on Urgent Sale so it sells quickly for Rs. 3,000–4,000 instead of being wasted.",
    "Urgent Sale us fasal ke liye hai jo kharab ho rahi ho ya jaldi bikni ho: farmer listing ko Urgent mark karta hai, aksar kam price par, aur auto-accept price set kar sakta hai taake achi boli foran order ban jaye. Misaal: Rs. 10,000 ki fasal kharab ho rahi ho to Urgent Sale par laga kar wo jaldi Rs. 3,000–4,000 mein bik jati hai, zaya honay ki bajaye.",
    "Urgent Sale اس فصل کے لیے ہے جو خراب ہو رہی ہو یا جلدی بکنی ہو: کسان listing کو Urgent mark کرتا ہے اور auto-accept price set کر سکتا ہے تاکہ اچھی بولی فوراً order بن جائے۔");
  if (has(/(bid|boli|بولی)/) && has(/(kaise|kese|lagti|lagta|lagana|lagani|lagaoon|how|tareeqa|طریقہ|کیسے|لگتی)/) && !has(/(kai|many|multiple|kitne bande)/)) return tri(lang,
    "Bidding works like this:\n1. Open the crop's listing in the Marketplace\n2. In Place Bid, write your price per kg (and quantity if asked) and send the bid\n3. The farmer sees your bid in Live Bids — many buyers can bid, and the farmer accepts the one he likes\n4. If he accepts, your order is created and you get a notification; then add your delivery address and choose a loader in My Orders.\nOn Urgent Sale with auto-accept, a bid at/above the set price becomes an order automatically.",
    "Bid is tarah lagti hai:\n1. Marketplace mein fasal ki listing kholein\n2. Place Bid mein apni price per kg likh kar bid bhej dein\n3. Farmer ko aap ki boli Live Bids mein nazar aayegi — kai buyers boli laga sakte hain, farmer jis ki pasand aaye use accept karta hai\n4. Accept ho jaye to aap ka order ban jata hai aur notification milti hai; phir My Orders mein delivery address likhein aur loader choose karein.\nUrgent Sale par auto-accept price ho to us price ya zyada ki boli khud order ban jati hai.",
    "بولی اس طرح لگتی ہے:\n1. Marketplace میں فصل کی listing کھولیں\n2. Place Bid میں اپنی قیمت فی kg لکھ کر بولی بھیج دیں\n3. Farmer کو آپ کی بولی Live Bids میں نظر آئے گی — کئی buyers بولی لگا سکتے ہیں، farmer جس کی پسند آئے اسے accept کرتا ہے\n4. Accept ہو جائے تو آپ کا order بن جاتا ہے اور notification ملتی ہے؛ پھر My Orders میں delivery address لکھیں اور loader منتخب کریں۔");
  if (has(/(bid|boli|بولی)/) && has(/(3|4|\bkai\b|many|multiple|kitne bande|sab bid|farmer.*(marzi|choose|kis ko|kisko)|kisko sell|kis ko sell)/)) return tri(lang,
    "Yes — many buyers can bid on the same crop. All bids reach the farmer's Live Bids with each buyer's price and quantity, and it is entirely the farmer's choice: he accepts the bid he likes and rejects the rest. Accepting creates the order and a delivery job for a loader. Only on Urgent Sale with auto-accept does a bid at or above the set price become an order automatically.",
    "Ji haan — aik hi fasal par kai buyers boli laga sakte hain. Saari boliyan farmer ke Live Bids mein aati hain, har buyer ki price aur quantity ke saath, aur farmer ki poori marzi hai: jis ki boli pasand aaye use accept kare, baaki reject. Accept hote hi order ban jata hai aur loader ko delivery job jati hai. Sirf Urgent Sale par auto-accept price ya us se zyada ki boli khud order ban jati hai.",
    "جی ہاں — ایک ہی فصل پر کئی buyers بولی لگا سکتے ہیں۔ ساری بولیاں farmer کے Live Bids میں آتی ہیں اور farmer کی مرضی ہے جس کی بولی پسند آئے اسے accept کرے۔");
  if (has(/(delivery kaise|delivery hoti|order ke baad kya|order ke bad|pohnchta kaise|pohnchti kaise)/)) return tri(lang,
    "After the order is confirmed, a delivery job is created. The buyer chooses a loader (or a loader accepts the job), the loader picks the crop up from the farmer's farm — or from the warehouse if the crop was stored there — delivers it to the buyer's address, updates his live location on the way, and records delivery proof. Then the held payment is released to the farmer.",
    "Order confirm honay ke baad delivery job banti hai. Buyer loader choose karta hai (ya loader job accept karta hai), loader fasal farmer ke farm se uthata hai — ya warehouse se, agar fasal wahan stored thi — buyer ke address par pohnchata hai, raaste mein apni live location batata hai aur delivery proof record karta hai. Phir held payment farmer ko release ho jati hai.",
    "Order confirm ہونے کے بعد delivery job بنتی ہے، loader فصل farm یا warehouse سے اٹھا کر buyer کے پتے پر پہنچاتا ہے، پھر held payment farmer کو release ہو جاتی ہے۔");
  if (has(/(loader.*(kaise mangwa|mangwana|hire|request kar|choose kar|book kar)|hire.*loader|request.*loader)/)) return tri(lang,
    "To get a loader: open Transport & Loaders in the Buyer portal (Loaders in the Farmer portal), see every loader with his vehicle, capacity and rate per kg, and tap Request this Loader — or choose the loader at checkout / in My Orders. The loader accepts or rejects the request, and once accepted he picks the crop up and delivers it. Ask me \"loader ka rate kya hai\" for the live list with rates.",
    "Loader mangwane ka tareeqa: Buyer portal mein Transport & Loaders kholein (Farmer portal mein Loaders), har loader gaari, capacity aur rate per kg ke saath dikhta hai — Request this Loader dabayein, ya checkout / My Orders mein loader choose karein. Loader request accept ya reject karta hai; accept ho jaye to wo fasal utha kar pohncha deta hai. Live list rates ke saath chahiye to poochein: \"loader ka rate kya hai\".",
    "Loader منگوانے کا طریقہ: Transport & Loaders کھولیں، ہر loader کا rate دیکھ کر Request this Loader دبائیں۔");
  if (has(/(loader.*(rate|price) (kaise|set)|apna rate set|rate set karna loader)/)) return tri(lang,
    "A loader sets his own rate in the Loader portal: vehicle type, vehicle capacity (kg), service areas and rate per kg. As soon as he saves it, he appears to farmers and buyers with that rate and can receive transport requests.",
    "Loader apna rate Loader portal mein khud set karta hai: gaari ki type, capacity (kg), service areas aur rate per kg. Save karte hi wo farmers aur buyers ko us rate ke saath dikhne lagta hai aur transport requests mil sakti hain.",
    "Loader اپنا rate Loader portal میں خود set کرتا ہے: گاڑی، capacity اور rate per kg۔");
  if (has(/(warehouse booking|booking kaise|book kaise|godam book|warehouse book)/) && has(/(kaise|how|hoti|karoon|karun|karna|tareeqa)/)) return tri(lang,
    "Warehouse booking: in the Farmer portal open Warehouse Booking — every warehouse shows with city, free space and storage rate. Choose the warehouse, your crop, quantity (kg) and dates, and send the booking request. It reaches that Warehouse Manager, who approves or rejects it; on approval the crop is added to the warehouse stock and you see Approved under My Bookings.",
    "Warehouse booking is tarah hoti hai: Farmer portal mein Warehouse Booking kholein — har warehouse sheher, khaali jagah aur storage rate ke saath dikhta hai. Warehouse, apni fasal, quantity (kg) aur dates choose karke booking request bhejein. Wo usi Warehouse Manager ke paas jati hai, wo approve ya reject karta hai; approve honay par fasal warehouse stock mein add ho jati hai aur aap ko My Bookings mein Approved dikhta hai.",
    "Warehouse booking: Farmer portal میں Warehouse Booking کھولیں، warehouse، فصل، مقدار اور dates منتخب کر کے request بھیجیں۔ Manager approve کرے تو فصل stock میں add ہو جاتی ہے۔");
  if (has(/(warehouse.*(add|banana|register kar)|apna warehouse|warehouse manager.*(add|kaise))/)) return tri(lang,
    "A Warehouse Manager adds his warehouse from the Warehouse portal: name, city, address, capacity (kg), storage rate per kg and phone. Once added, it shows to farmers in the booking list with its free space and rate, and booking requests reach the manager to approve or reject.",
    "Warehouse Manager apna warehouse Warehouse portal se add karta hai: naam, sheher, address, capacity (kg), storage rate per kg aur phone. Add hote hi wo farmers ko booking list mein khaali jagah aur rate ke saath dikhta hai, aur booking requests manager ke paas approve/reject ke liye aati hain.",
    "Warehouse Manager اپنا warehouse Warehouse portal سے add کرتا ہے — نام، شہر، capacity اور storage rate کے ساتھ۔");
  if (has(/(notification|khabar kaise milti|pata kaise chalega)/) && has(/(bid|order|accept|kaise|notification)/)) return tri(lang,
    "Notifications come inside your portal: when a bid is placed or accepted, an order is confirmed, a loader is requested or accepts, a booking is approved, or payment is released — the concerned farmer, buyer, loader or warehouse manager gets a notification right away.",
    "Notifications aap ke portal ke andar aati hain: boli lage ya accept ho, order confirm ho, loader request aaye ya accept ho, booking approve ho, ya payment release ho — mutaliqa farmer, buyer, loader ya warehouse manager ko foran notification mil jati hai.",
    "Notifications portal کے اندر آتی ہیں: بولی، order، loader request، booking یا payment release پر فوراً خبر مل جاتی ہے۔");
  if (has(/(rating|review|star)/) && has(/(farmer|buyer|loader|kaise|pata|check)/)) return tri(lang,
    "After a completed order, users can rate each other with stars and a comment. A farmer's rating shows on his listings in the Marketplace, so a buyer can check it before buying — and a verified badge shows the Admin has checked that user.",
    "Order mukammal honay ke baad users aik dusre ko stars aur comment se rating de sakte hain. Farmer ki rating us ki Marketplace listings par dikhti hai, taake buyer khareedne se pehle check kar sake — aur verified badge ka matlab hai Admin ne us user ko check kiya hai.",
    "Order مکمل ہونے کے بعد users ایک دوسرے کو stars سے rating دے سکتے ہیں؛ farmer کی rating اس کی listings پر دکھتی ہے۔");
  if (has(/(complaint|shikayat|support kahan|masla report|report karna)/)) return tri(lang,
    "For a complaint or support: file it from your portal's support/complaints section with a subject and message. It reaches the Admin, who replies and resolves it — you see the reply in your portal.",
    "Shikayat ya support ke liye: apne portal ke support/complaints section se subject aur message likh kar complaint bhejein. Wo Admin ke paas jati hai, Admin jawab de kar resolve karta hai — jawab aap ko apne portal mein dikhta hai.",
    "شکایت کے لیے portal کے support/complaints section سے complaint بھیجیں، وہ Admin کے پاس جاتی ہے۔");
  if (has(/(favourite|favorite|price alert|alert lagana)/)) return tri(lang,
    "In the Buyer portal, Favourites & Alerts lets you save crops you like and set a price alert: choose a crop and your maximum price per kg, and you are notified when a farmer lists it at or below that price.",
    "Buyer portal mein Favourites & Alerts se aap pasandeeda faslein save kar sakte hain aur price alert laga sakte hain: fasal aur apni zyada-se-zyada price per kg choose karein, jab koi farmer us price par ya kam mein list kare to aap ko notification mil jati hai.",
    "Buyer portal میں Favourites & Alerts سے price alert لگایا جا سکتا ہے۔");

  // --- tech definitions ---
  const TECH = [
    [/(react)/, "React is a JavaScript library for building user interfaces from reusable components. Each part of the screen — a crop card, a button, a portal menu — is a component, and when data changes React updates only the part that changed. AgriConnect's screens are built with React through Next.js.",
      "React JavaScript ki library hai jis se user interface chhote reusable components se banta hai. Screen ka har hissa — crop card, button, portal menu — aik component hota hai, aur data badle to React sirf wahi hissa update karta hai. AgriConnect ki screens Next.js ke zariye React se bani hain.",
      "React JavaScript کی library ہے جس سے user interface reusable components سے بنتا ہے۔"],
    [/(next\.?js|nextjs)/, "Next.js is a React framework that builds the frontend pages and the backend API routes in one JavaScript project, with server-side rendering for fast loading. AgriConnect is built in Next.js (JavaScript only) and deployed on Vercel.",
      "Next.js React ka framework hai jo frontend pages aur backend API routes aik hi JavaScript project mein banata hai, server-side rendering ke saath taake pages tez khulein. AgriConnect Next.js (sirf JavaScript) mein bana hai aur Vercel par deploy hai.",
      "Next.js React کا framework ہے جو frontend اور backend API routes ایک ہی JavaScript project میں بناتا ہے۔ AgriConnect اسی میں بنا ہے۔"],
    [/(node\.?js|nodejs)/, "Node.js lets JavaScript run on the server, outside the browser — so the same language builds the website and its backend APIs. AgriConnect's Next.js backend runs on Node.js.",
      "Node.js JavaScript ko browser se bahar, server par chalata hai — is liye aik hi language website bhi banati hai aur us ki backend APIs bhi. AgriConnect ka Next.js backend Node.js par chalta hai.",
      "Node.js JavaScript کو server پر چلاتا ہے۔"],
    [/(mongodb|mongo db)/, "MongoDB is a NoSQL database that stores data as flexible JSON-like documents instead of fixed tables. AgriConnect uses MongoDB Atlas (the cloud version) for users, listings, bids, orders, warehouses, loaders and mandi rates.",
      "MongoDB aik NoSQL database hai jo data ko fixed tables ki bajaye flexible JSON-jaisi documents mein store karta hai. AgriConnect MongoDB Atlas (cloud version) istemal karta hai — users, listings, bids, orders, warehouses, loaders aur mandi rates ke liye.",
      "MongoDB ایک NoSQL database ہے جو data کو JSON جیسی documents میں store کرتا ہے۔ AgriConnect MongoDB Atlas استعمال کرتا ہے۔"],
    [/(backend|back end)/, "The backend is the server side of an app: it handles login, database, business rules and APIs — everything the user does not see but everything depends on. In AgriConnect the backend is Next.js API routes with MongoDB Atlas: bids, orders, escrow payment status and notifications all run there.",
      "Backend app ka server wala hissa hai: login, database, business rules aur APIs — jo user ko dikhta nahi lekin sab kuch usi par chalta hai. AgriConnect mein backend Next.js API routes aur MongoDB Atlas hai: bids, orders, escrow payment status aur notifications sab wahin chalte hain.",
      "Backend app کا server والا حصہ ہے: login، database، business rules اور APIs۔"],
    [/(frontend|front end)/, "The frontend is what the user sees and touches: pages, buttons, forms and design, running in the browser. AgriConnect's frontend is React/Next.js — homepage, Marketplace and the five portals.",
      "Frontend wo hai jo user dekhta aur chhoota hai: pages, buttons, forms aur design, jo browser mein chalta hai. AgriConnect ka frontend React/Next.js hai — homepage, Marketplace aur paanchon portals.",
      "Frontend وہ ہے جو user دیکھتا ہے: pages، buttons، forms اور design۔"],
    [/\bapi\b/, "An API (Application Programming Interface) is how two software parts talk: the frontend sends a request (for example \"give me the crop listings\") and the backend sends back a response with the data, usually in JSON. AgriConnect's portals talk to its Next.js API routes this way.",
      "API (Application Programming Interface) do software hisson ke baat karne ka tareeqa hai: frontend request bhejta hai (masalan \"crop listings do\") aur backend data ke saath response bhejta hai, aam tor par JSON mein. AgriConnect ke portals isi tarah us ki Next.js API routes se baat karte hain.",
      "API دو software حصوں کے بات کرنے کا طریقہ ہے: frontend request بھیجتا ہے اور backend data کے ساتھ response دیتا ہے۔"],
    [/(html|css)/, "HTML gives a web page its structure (headings, paragraphs, buttons, forms), and CSS gives it style (colours, spacing, layout, responsive design for phones). JavaScript then adds behaviour. AgriConnect uses all three through Next.js and Tailwind CSS.",
      "HTML web page ko structure deta hai (headings, paragraphs, buttons, forms), aur CSS use style deta hai (rang, spacing, layout, phone ke liye responsive design). Phir JavaScript us mein behaviour lata hai. AgriConnect teeno Next.js aur Tailwind CSS ke zariye istemal karta hai.",
      "HTML page کو structure دیتا ہے اور CSS اسے style — رنگ، spacing اور layout۔"],
    [/(usestate|useeffect|hooks?)/, "In React, useState stores a component's changing data (like what you typed in a search box) and re-renders when it changes; useEffect runs side work after rendering, like fetching listings from the API. Together they are called Hooks.",
      "React mein useState component ka badalta hua data rakhta hai (jaise search box mein likhi baat) aur badalne par screen update karta hai; useEffect rendering ke baad side kaam karta hai, jaise API se listings lana. Dono ko Hooks kehte hain.",
      "React میں useState بدلتا ہوا data رکھتا ہے اور useEffect API سے data لانے جیسا کام کرتا ہے۔"],
    [/(github|git\b)/, "Git tracks every change in code, and GitHub hosts that code online so it is backed up, shareable and deployable. AgriConnect's code is on GitHub, and Vercel deploys it live from there.",
      "Git code ki har tabdeeli ko track karta hai, aur GitHub us code ko online rakhta hai taake wo mehfooz, shareable aur deployable ho. AgriConnect ka code GitHub par hai aur Vercel wahin se use live deploy karta hai.",
      "GitHub code کو online رکھتا ہے؛ AgriConnect کا code وہیں ہے اور Vercel وہیں سے deploy کرتا ہے۔"],
    [/(responsive)/, "A responsive website adjusts its layout to the screen size — the same page looks right on a phone, tablet and computer, with no sideways scrolling and tappable buttons. AgriConnect is built phone-first responsive.",
      "Responsive website apna layout screen size ke hisaab se badal leti hai — wahi page phone, tablet aur computer par sahi dikhta hai, baghair side scroll ke aur asaan tappable buttons ke saath. AgriConnect phone-first responsive bana hai.",
      "Responsive website اپنا layout screen کے حساب سے بدل لیتی ہے — phone اور computer دونوں پر صحیح دکھتی ہے۔"],
    [/(json)/, "JSON is a simple text format for exchanging data between frontend and backend, like {\"crop\": \"Wheat\", \"pricePerKg\": 34}. APIs and MongoDB documents both use this shape.",
      "JSON frontend aur backend ke darmiyan data bhejne ka asaan text format hai, jaise {\"crop\": \"Wheat\", \"pricePerKg\": 34}. APIs aur MongoDB documents dono yehi shakal istemal karte hain.",
      "JSON data بھیجنے کا آسان text format ہے۔"],
    [/(jwt|token)/, "A JWT (JSON Web Token) is a signed digital pass the server gives you at login. Your browser sends it with each request so the server knows who you are and which portal is yours, without asking your password again. AgriConnect keeps it in a secure httpOnly cookie.",
      "JWT (JSON Web Token) aik signed digital pass hai jo server login par deta hai. Browser har request ke saath use bhejta hai taake server ko pata ho aap kaun hain aur konsa portal aap ka hai, baghair dobara password maange. AgriConnect use secure httpOnly cookie mein rakhta hai.",
      "JWT login پر ملنے والا signed digital pass ہے جس سے server آپ کو پہچانتا ہے۔"],
    [/(cloudinary)/, "Cloudinary is a cloud service for storing and delivering images. AgriConnect uses it for crop photos farmers upload with their listings.",
      "Cloudinary images store aur deliver karne ki cloud service hai. AgriConnect use farmers ki upload ki hui fasal ki photos ke liye istemal karta hai.",
      "Cloudinary images store کرنے کی cloud service ہے۔"],
    [/(tailwind)/, "Tailwind CSS is a utility-first CSS framework: instead of writing long custom CSS, you style elements with small classes like flex, p-4 and text-green-800 directly in the markup. AgriConnect's design uses Tailwind.",
      "Tailwind CSS utility-first CSS framework hai: lambi custom CSS likhne ki bajaye chhoti classes — flex, p-4, text-green-800 — seedha markup mein laga kar design banta hai. AgriConnect ka design Tailwind se hai.",
      "Tailwind CSS چھوٹی utility classes سے design بنانے کا framework ہے۔"],
  ];
  if (has(/(frontend|front end)/) && has(/(backend|back end)/)) return tri(lang,
    "Frontend is what the user sees (pages, buttons, design in the browser); backend is the server side (login, database, rules, APIs). In AgriConnect, React/Next.js pages are the frontend and Next.js API routes with MongoDB Atlas are the backend.",
    "Frontend wo hai jo user dekhta hai (pages, buttons, design browser mein); backend server wala hissa hai (login, database, rules, APIs). AgriConnect mein React/Next.js pages frontend hain aur Next.js API routes MongoDB Atlas ke saath backend hain.",
    "Frontend وہ ہے جو user دیکھتا ہے؛ backend server والا حصہ ہے — login، database اور APIs۔");
  if (has(/(usestate|useeffect)/)) return tri(lang,
    "In React, useState stores a component's changing data (like what you typed in a search box) and re-renders when it changes; useEffect runs side work after rendering, like fetching listings from the API. Together they are called Hooks.",
    "React mein useState component ka badalta hua data rakhta hai (jaise search box mein likhi baat) aur badalne par screen update karta hai; useEffect rendering ke baad side kaam karta hai, jaise API se listings lana. Dono ko Hooks kehte hain.",
    "React میں useState بدلتا ہوا data رکھتا ہے اور useEffect API سے data لانے جیسا کام کرتا ہے۔");
  for (const [re, en, roman, ur] of TECH) {
    if (has(re) && has(/(kya|what|farq|difference|explain|samjhao|matlab|hota|hoti|hai\?|use hota|istemal)/)) return tri(lang, en, roman, ur);
  }
  if (has(/(frontend|front end)/) && has(/(backend|back end)/)) return tri(lang,
    "Frontend is what the user sees (pages, buttons, design in the browser); backend is the server side (login, database, rules, APIs). In AgriConnect, React/Next.js pages are the frontend and Next.js API routes with MongoDB Atlas are the backend.",
    "Frontend wo hai jo user dekhta hai (pages, buttons, design browser mein); backend server wala hissa hai (login, database, rules, APIs). AgriConnect mein React/Next.js pages frontend hain aur Next.js API routes MongoDB Atlas ke saath backend hain.",
    "Frontend وہ ہے جو user دیکھتا ہے؛ backend server والا حصہ ہے — login، database اور APIs۔");

  // --- farming concepts ---
  if (has(/(rabi|kharif)/) && has(/(farq|kya|difference|matlab|season)/)) return tri(lang,
    "Rabi crops are sown in winter (October–December) and harvested in spring (March–May) — wheat, mustard, chickpeas, potatoes, onions. Kharif crops are sown in summer/monsoon (April–July) and harvested in autumn (September–December) — rice, cotton, sugarcane, maize, chillies.",
    "Rabi faslein sardiyon mein boi jati hain (October–December) aur bahar mein katti hain (March–May) — gandum, sarson, chana, aloo, pyaz. Kharif faslein garmiyon/monsoon mein boi jati hain (April–July) aur khazan mein katti hain (September–December) — chawal, kapas, ganna, makai, mirch.",
    "ربیع فصلیں سردیوں میں بوئی جاتی ہیں اور بہار میں کٹتی ہیں — گندم، سرسوں، چنا۔ خریف فصلیں گرمیوں میں بوئی جاتی ہیں اور خزاں میں کٹتی ہیں — چاول، کپاس، گنا، مکئی۔");
  if (has(/(urea|khaad|fertilizer|dap)/) && has(/(kab|kaise|when|how|deni|dein|dalni|gandum|fasal)/)) return tri(lang,
    "Urea (nitrogen) is given in split doses, not all at once: for wheat, part at sowing with DAP and the rest with the first and second irrigation, when the crop is actively growing. Never throw urea on dry soil without water following, and base the total dose on a soil test — excess urea makes the crop fall over (lodging) and wastes money.",
    "Urea (nitrogen) kishton mein di jati hai, aik saath nahi: gandum ko kuch bonaai par DAP ke saath aur baqi pehle aur dusre pani ke saath, jab fasal tezi se barh rahi ho. Khushk mitti par urea daal kar pani na dena ghalat hai, aur kul miqdaar mitti ke test par rakhein — zyada urea se fasal gir jati hai (lodging) aur paisa zaya hota hai.",
    "Urea قسطوں میں دی جاتی ہے: گندم کو کچھ بوائی پر DAP کے ساتھ اور باقی پہلے اور دوسرے پانی کے ساتھ۔");
  if (has(/(drip irrigation|drip system|qatrah qatrah)/)) return tri(lang,
    "Drip irrigation gives water drop by drop directly at each plant's roots through small pipes and emitters. It saves a lot of water compared with flood irrigation, reduces weeds, and suits vegetables and orchards — the setup cost is higher, but water and fertiliser use drop sharply.",
    "Drip irrigation mein pani boond boond seedha har poday ki jarron tak chhoti pipes aur emitters se pohnchta hai. Flood irrigation ke muqable mein bohat pani bachta hai, jari bootiyan kam hoti hain, aur ye sabziyon aur baghon ke liye behtareen hai — setup mehnga hai lekin pani aur khaad ka istemal bohat kam ho jata hai.",
    "Drip irrigation میں پانی بوند بوند سیدھا پودے کی جڑوں تک پہنچتا ہے اور بہت پانی بچتا ہے۔");
  if (has(/(mitti ka test|soil test|mitti test)/)) return tri(lang,
    "A soil test tells you exactly what your soil lacks — nitrogen, phosphorus, potash, pH and salinity — so you buy only the fertiliser your crop actually needs. Guessing wastes money on the wrong khaad and still leaves the crop hungry; a test before sowing is one of the cheapest ways to raise yield.",
    "Mitti ka test batata hai ke aap ki mitti mein kis cheez ki kami hai — nitrogen, phosphorus, potash, pH aur namkiyaat — taake aap sirf wahi khaad khareedein jis ki fasal ko asal zaroorat hai. Andazay se ghalat khaad par paisa zaya hota hai aur fasal phir bhi bhooki rehti hai; bonaai se pehle test paidawar barhane ka sab se sasta tareeqa hai.",
    "مٹی کا test بتاتا ہے کہ مٹی میں کس چیز کی کمی ہے تاکہ صرف ضرورت کی کھاد خریدی جائے۔");
  if (has(/(organic farming|organic kheti|qudrati kheti)/)) return tri(lang,
    "Organic farming grows crops without synthetic fertilisers and pesticides, using compost, green manure, crop rotation and natural pest control instead. It protects soil and health and can earn a premium price, but yields are often lower at first and it needs more labour and patience.",
    "Organic farming mein faslein masnooi khaad aur keera-kush dawaon ke baghair ugayi jati hain — compost, sabz khaad, crop rotation aur qudrati keera control se. Mitti aur sehat mehfooz rehti hai aur price bhi behtar mil sakti hai, lekin shuru mein paidawar aksar kam hoti hai aur mehnat zyada lagti hai.",
    "Organic farming میں فصلیں مصنوعی کھاد اور دواؤں کے بغیر اگائی جاتی ہیں۔");
  if (has(/(greenhouse|tunnel farming|tunnel kheti)/)) return tri(lang,
    "Greenhouse / tunnel farming grows crops inside a covered structure where temperature and humidity are controlled, so off-season vegetables (tomato, cucumber, capsicum) can be grown and sold at high prices. It needs investment and careful management of ventilation and disease.",
    "Greenhouse / tunnel farming mein faslein dhake hue dhanchay ke andar ugayi jati hain jahan temperature aur nami control hoti hai, is liye be-mausam sabziyan (tamatar, kheera, shimla mirch) uga kar mehngi bechi ja sakti hain. Is mein sarmaya aur hawa/bimari ki ehtiyat se dekh bhaal chahiye.",
    "Greenhouse / tunnel farming میں فصلیں ڈھکے ڈھانچے میں اگائی جاتی ہیں جہاں درجہ حرارت control ہوتا ہے۔");
  if (has(/(keera|pest|bimari.*fasal|fasal.*bimari|spray kab)/) && has(/(kaise|kab|control|bacha|ilaaj|spray)/)) return tri(lang,
    "For pests and disease: inspect the crop regularly, remove badly affected plants, keep the field clean, rotate crops, and spray only when the pest crosses the economic threshold — with the right medicine, right dose, and protective gear. Spraying blindly wastes money and builds resistance.",
    "Keeron aur bimari ke liye: fasal ki baqaida nigrani karein, zyada mutasir poday nikaal dein, khet saaf rakhein, crop rotation karein, aur spray sirf tab karein jab keera nuqsan ki had paar kare — sahi dawa, sahi miqdaar aur hifazati libaas ke saath. Andha-dhund spray paisa zaya karta hai aur keeron mein resistance paida karta hai.",
    "کیڑوں اور بیماری کے لیے فصل کی باقاعدہ نگرانی کریں اور spray صرف ضرورت پر کریں۔");

  // --- Pakistan / general knowledge ---
  const GK = [
    [/(soobay|soobe|provinces|province kitne)/, "Pakistan has four provinces: Punjab, Sindh, Khyber Pakhtunkhwa and Balochistan — plus Gilgit-Baltistan, Azad Kashmir and the Islamabad Capital Territory.",
      "Pakistan ke chaar soobay hain: Punjab, Sindh, Khyber Pakhtunkhwa aur Balochistan — is ke ilawa Gilgit-Baltistan, Azad Kashmir aur Islamabad Capital Territory hai.",
      "پاکستان کے چار صوبے ہیں: پنجاب، سندھ، خیبر پختونخوا اور بلوچستان۔"],
    [/(sab se lambi nadi|largest river|longest river)/, "The Indus (Darya-e-Sindh) is Pakistan's longest river, flowing about 3,180 km from the Himalayas to the Arabian Sea near Thatta.",
      "Darya-e-Sindh (Indus) Pakistan ki sab se lambi nadi hai, taqreeban 3,180 km — Himalaya se nikal kar Thatta ke paas Arabi Samandar mein girti hai.",
      "دریائے سندھ پاکستان کی سب سے لمبی ندی ہے۔"],
    [/\bk2\b|k-2/, "K2 is in the Karakoram range in Gilgit-Baltistan, on the Pakistan–China border. At 8,611 metres it is the second-highest mountain on Earth, after Mount Everest.",
      "K2 Gilgit-Baltistan mein Karakoram ke silsile mein hai, Pakistan–China sarhad par. 8,611 metre unchi ye duniya ki dusri sab se unchi choti hai, Mount Everest ke baad.",
      "K2 گلگت بلتستان میں قراقرم کے سلسلے میں ہے، 8,611 میٹر اونچی — دنیا کی دوسری سب سے اونچی چوٹی۔"],
    [/(qaumi janwar|national animal)/, "Pakistan's national animal is the Markhor, a wild mountain goat with spiral horns, found in the northern mountains.",
      "Pakistan ka qaumi janwar Markhor hai — ghumao-daar seengon wala pahari bakra, jo shumali paharon mein paya jata hai.",
      "پاکستان کا قومی جانور مارخور ہے۔"],
    [/(qaumi phool|national flower)/, "Pakistan's national flower is Jasmine (Chambeli).",
      "Pakistan ka qaumi phool Chambeli (Jasmine) hai.",
      "پاکستان کا قومی پھول چنبیلی ہے۔"],
    [/(qaumi khel|national sport|national game)/, "Pakistan's national sport is field hockey.",
      "Pakistan ka qaumi khel hockey hai.",
      "پاکستان کا قومی کھیل ہاکی ہے۔"],
    [/(sab se bara mulk|largest country|biggest country)/, "Russia is the largest country in the world by area.",
      "Duniya ka sab se bara mulk (raqbe ke hisaab se) Russia hai.",
      "دنیا کا سب سے بڑا ملک روس ہے۔"],
    [/(sab se unchi choti|highest mountain|tallest mountain)/, "Mount Everest, in the Himalayas on the Nepal–China border, is Earth's highest mountain at about 8,849 metres.",
      "Mount Everest, Himalaya mein Nepal–China sarhad par, zameen ki sab se unchi choti hai — taqreeban 8,849 metre.",
      "Mount Everest زمین کی سب سے اونچی چوٹی ہے۔"],
    [/(pani ka formula|formula of water|water formula)/, "The chemical formula of water is H2O — two hydrogen atoms and one oxygen atom.",
      "Pani ka chemical formula H2O hai — do hydrogen atoms aur aik oxygen atom.",
      "پانی کا کیمیائی فارمولا H2O ہے۔"],
    [/(gravity|kashish)/, "Gravity is the force that pulls objects toward each other. Earth's gravity pulls us and everything around us toward its centre — that is why things fall down, and why the Earth stays in orbit around the Sun instead of flying away.",
      "Gravity (kashish) wo quwwat hai jo cheezon ko aik dusre ki taraf kheenchti hai. Zameen ki gravity hamein aur har cheez ko apne markaz ki taraf kheenchti hai — is liye cheezein neeche girti hain, aur is liye Zameen Sooraj ke gird orbit mein rehti hai, door nahi ur jati.",
      "Gravity (کشش) وہ قوت ہے جو چیزوں کو ایک دوسرے کی طرف کھینچتی ہے۔"],
    [/(allama iqbal|iqbal kaun)/, "Allama Muhammad Iqbal (1877–1938) was a poet and philosopher, called the Poet of the East (Shair-e-Mashriq) and Hakeem-ul-Ummat. His Allahabad Address of 1930 gave the idea of a separate Muslim state that became Pakistan.",
      "Allama Muhammad Iqbal (1877–1938) shair aur falsafi the — Shair-e-Mashriq aur Hakeem-ul-Ummat kehlate hain. Un ke 1930 ke Khutba-e-Allahabad ne alag Muslim riyasat ka tasavvur diya jo Pakistan bana.",
      "علامہ محمد اقبال شاعر اور فلسفی تھے — شاعرِ مشرق کہلاتے ہیں۔"],
    [/(quaid|jinnah)/, "Quaid-e-Azam Muhammad Ali Jinnah (1876–1948) was the founder of Pakistan. Under his leadership the Muslims of British India achieved a separate homeland on 14 August 1947.",
      "Quaid-e-Azam Muhammad Ali Jinnah (1876–1948) Pakistan ke baani hain. Un ki qayadat mein Bartanvi Hind ke Musalmanon ko 14 August 1947 ko alag watan mila.",
      "قائداعظم محمد علی جناح پاکستان کے بانی ہیں۔"],
    [/(urdu zaban|urdu language|urdu kis)/, "Urdu is Pakistan's national language, written in the Nastaliq script, with roots in the languages of the subcontinent and vocabulary from Arabic, Persian and Turkish.",
      "Urdu Pakistan ki qaumi zaban hai, Nastaliq rasm-ul-khat mein likhi jati hai; is ki jarrein bar-e-sagheer ki zabanon mein hain aur alfaaz Arabi, Farsi aur Turki se aaye hain.",
      "اردو پاکستان کی قومی زبان ہے، نستعلیق رسم الخط میں لکھی جاتی ہے۔"],
    [/(cricket.*(team|pakistan)|pakistan cricket)/, "Pakistan's cricket team is one of the major international teams — World Cup winners in 1992 under Imran Khan and T20 World Cup winners in 2009. For a live match score I do not have a live feed here, so I will not guess a score.",
      "Pakistan ki cricket team duniya ki bari teams mein se hai — 1992 mein Imran Khan ki qayadat mein World Cup aur 2009 mein T20 World Cup jeeta. Live match ka score mere paas yahan live feed se nahi aata, is liye andazay se score nahi bataoon ga.",
      "پاکستان کی کرکٹ ٹیم نے 1992 میں ورلڈ کپ جیتا تھا۔ Live score میرے پاس یہاں نہیں آتا۔"],
    [/(score bata|match ka score|live score)/, "I do not have a live sports feed inside AgriConnect, so I cannot give a live match score — and I will not invent one. Ask me anything about crops, prices, orders or general knowledge and I will answer right away.",
      "Mere paas AgriConnect ke andar live sports feed nahi hai, is liye live match ka score nahi de sakta — aur andazay se score invent bhi nahi karoon ga. Fasal, price, order ya aam maloomat ka koi sawal poochein, foran jawab doon ga.",
      "میرے پاس live sports feed نہیں ہے، اس لیے live score نہیں دے سکتا۔"],
  ];
  for (const [re, en, roman, ur] of GK) if (has(re)) return tri(lang, en, roman, ur);

  // --- maths / units ---
  const pct = q.match(/(\d+(?:\.\d+)?)\s*(?:ka|of)\s*(\d+(?:\.\d+)?)\s*(?:percent|%|feesad)/) || q.match(/(\d+(?:\.\d+)?)\s*(?:percent|%|feesad)\s*(?:of|ka)\s*(\d+(?:\.\d+)?)/);
  if (pct) {
    const a = Number(pct[1]); const b = Number(pct[2]);
    const isFirstBase = /ka|of/.test(q.slice(q.indexOf(pct[1]) + pct[1].length, q.indexOf(pct[1]) + pct[1].length + 6));
    const val = isFirstBase ? (a * b) / 100 : (a / 100) * b;
    return `${pct[0].trim()} = ${Math.round(val * 100) / 100}`;
  }
  if (has(/(maund|mann\b)/) && has(/(kg|kilo|kitne|kitna)/)) return tri(lang,
    "One maund = 40 kg. So 10 maund = 400 kg, and a price of Rs. 34/kg means Rs. 1,360 per maund.",
    "Aik maund = 40 kg. Is liye 10 maund = 400 kg, aur Rs. 34/kg ki price ka matlab hai Rs. 1,360 per maund.",
    "ایک من = 40 کلو۔");
  if (has(/(acre|ekar)/) && has(/(kanal|kitne|kitna)/)) return tri(lang,
    "One acre = 8 kanal = 4,840 square yards (about 4,047 square metres). One kanal = 20 marla.",
    "Aik acre (ekar) = 8 kanal = 4,840 square yards (taqreeban 4,047 square metre). Aik kanal = 20 marla.",
    "ایک ایکڑ = 8 کنال۔");
  if (has(/(aaj konsa din|aaj ka din|what day is|today.*day|konsa din hai aaj)/)) {
    const days = ["Sunday (Itwaar)", "Monday (Peer)", "Tuesday (Mangal)", "Wednesday (Budh)", "Thursday (Jumerat)", "Friday (Jumma)", "Saturday (Hafta)"];
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
    return tri(lang, `Today is ${days[now.getDay()]}.`, `Aaj ${days[now.getDay()]} hai.`, `آج ${days[now.getDay()]} ہے۔`);
  }
  if (has(/(time kya|waqt kya|kitne baje|what time)/)) {
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
    const t = now.toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit", hour12: true });
    return tri(lang, `It is ${t} in Pakistan right now.`, `Pakistan mein is waqt ${t} baje hain.`, `پاکستان میں اس وقت ${t} بجے ہیں۔`);
  }

  // --- casual / life ---
  if (has(/(motivate|motivation|dil nahi lagta|parhai.*dil|hosla)/)) return tri(lang,
    "Remember why you started: one focused hour daily beats ten distracted hours. Put the phone away, finish one small task, and tick it off — small wins build the habit, and the habit builds the result. You are closer than you think; keep going.",
    "Yaad karein aap ne shuru kyun kiya tha: roz ka aik focused ghanta das distracted ghanton se behtar hai. Phone door rakhein, aik chhota kaam mukammal karein aur use tick kar dein — chhoti kamiyabiyan aadat banati hain, aur aadat natija banati hai. Aap soch se zyada qareeb hain; lage rahein.",
    "روز کا ایک focused گھنٹہ دس distracted گھنٹوں سے بہتر ہے۔ چھوٹی کامیابیاں عادت بناتی ہیں اور عادت نتیجہ بناتی ہے۔");
  if (has(/(english seekh|english sikh|learn english|angrezi seekh)/)) return tri(lang,
    "Start speaking from day one: learn 10 useful sentences daily, speak them out loud, watch English with subtitles, and think in simple English sentences. Grammar improves with speaking practice — do not wait to be perfect before you start talking.",
    "Pehle din se bolna shuru karein: roz 10 kaam ke jumle seekhein, unhein zor se bolein, subtitles ke saath English dekhein, aur asaan English jumlon mein sochne ki aadat dalen. Grammar bolne ki practice se theek hoti hai — perfect honay ka intezaar karke bolna na rokein.",
    "پہلے دن سے بولنا شروع کریں: روز 10 جملے سیکھیں اور زور سے بولیں۔");
  if (has(/(coding seekh|programming seekh|developer banna|web development seekh)/)) return tri(lang,
    "A good order is: HTML, then CSS, then JavaScript properly, then React, then Next.js, then backend with Node.js and a database like MongoDB. Build a small project at every step — projects teach faster than only watching videos.",
    "Acha order ye hai: HTML, phir CSS, phir JavaScript pakki, phir React, phir Next.js, phir backend Node.js aur MongoDB jaise database ke saath. Har step par aik chhota project banayein — projects sirf videos dekhne se zyada tez sikhate hain.",
    "اچھا order یہ ہے: HTML، CSS، JavaScript، React، Next.js، پھر backend۔");
  if (has(/(quantum)/)) return tri(lang,
    "Quantum physics is the branch of physics that studies matter and energy at the smallest scale — atoms and subatomic particles — where things behave very differently from everyday life: particles can be in two states at once (superposition) and measuring them changes what you find.",
    "Quantum physics physics ki wo shaakh hai jo madde aur energy ko sab se chhoti satah — atom aur us se bhi chhote zarron — par parhti hai, jahan cheezein roz-marra zindagi se bohat mukhtalif behave karti hain: zarra aik hi waqt mein do halaton mein ho sakta hai (superposition) aur use naapna natije ko badal deta hai.",
    "Quantum physics مادے اور توانائی کو ایٹم کی سطح پر پڑھتی ہے۔");
  return null;
}

// ---------- Gemini / OpenAI (server-side only) ----------
// GEMINI_API_KEY (ya GOOGLE_GEMINI_API_KEY) aur OPENAI_API_KEY sirf
// server par process.env se parhi jati hain — kabhi client ko nahi
// bheji jatin, kabhi code mein hardcode nahi.
//
// ROUTING (11 Dec 2026 fix — asal bug yehi tha): pehle local
// intercepts (salaam, pehchan, maths, JavaScript/farming/computer
// jaisi aam maloomat, how-to guides) aur structured live-data
// sawal (sasti/mehngi, mandi, order, loader, "500 kg"…) Gemini se
// PEHLE chal kar jawab de dete thay, is liye key lagne ke bawajood
// zyada tar baat-cheet purane local templates se hoti thi aur
// ChatGPT/Gemini jaisa jawab mehsoos hi nahi hota tha. Ab usool
// saaf hai: AI key configured ho to HAR message — casual, random,
// project, live-data, language-switch, sab — SAB SE PEHLE Gemini
// (warna OpenAI) ko jata hai, live DB context + history +
// exact-language rule ke saath. Local assistant sirf tab chalta
// hai jab koi key na ho ya API fail ho jaye (key ghalat, quota,
// network, timeout) — bot kabhi marta nahi, kabhi khaamosh nahi.
const LANG_NAMES = { roman: "Roman Urdu (Urdu written in English letters, like \"aap kaise hain\")", en: "English", ur: "Urdu script (اردو)" };
// Naye AI Studio keys ke liye default model wahi hai jo AI Studio
// khud apne snippet mein dikhata hai (user ke screenshot mein
// model="gemini-flash-latest"). Purana default "gemini-2.0-flash"
// naye keys/projects par available na ho to har call 404 par
// chup-chaap local fallback ban jati thi.
const DEFAULT_GEMINI_MODEL = "gemini-flash-latest";

// Safe server log: sirf provider + status (+ model naam) — key,
// message ya jawab KABHI log nahi hota. Vercel logs mein ye line
// dekh kar foran pata chal jata hai ke jawab Gemini se aaya ya
// local fallback se, aur fail hua to kis status par.
function logAi(provider, status, detail = "") {
  try {
    console.log(`[ai-assistant] provider=${provider} status=${status}${detail ? ` ${detail}` : ""}`);
  } catch { /* logging kabhi jawab nahi rok sakti */ }
}

function geminiApiKey() {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_API_KEY || "";
}
function hasAiKey() {
  return Boolean(geminiApiKey() || process.env.OPENAI_API_KEY);
}

// Dono providers ko BILKUL wahi system prompt milta hai: project
// facts, exact-language + switch-stick rule, aur live DB context —
// taake Gemini ho ya OpenAI, jawab ka mayaar aur zabaan wahi rahe.
function buildSystemPrompt({ lang, contextText, corrective = "" }) {
  // Zabaan ka LOCK: "urdu mein baat karo" ke baad jawab URDU SCRIPT
  // mein hi aata hai — user Roman Urdu (Latin haroof) mein likhta
  // rahe tab bhi. Purani LANGUAGE line "mirror the user's language:
  // Roman Urdu in, Roman Urdu out" kehti thi, jo Urdu mode se takra
  // jati thi: user ka switch wala message khud Roman mein hota hai,
  // is liye Gemini jawab bhi Roman mein de deta tha aur Urdu mode
  // kabhi lagta hi nahi tha. Ab har mode ki apni saaf, sakht line
  // hai, aur Urdu mode mein ghalat (Roman) misaal bhi di gayi hai
  // taake model ko wazeh ho ke kya NAHI karna.
  const languageRule = lang === "ur"
    ? "LANGUAGE LOCK — URDU SCRIPT ONLY (اردو): The user has asked to talk in Urdu, so reply ENTIRELY in Urdu script (Nastaliq, اردو کے حروف) — every sentence, every word. The user may keep writing in Roman Urdu (Latin letters) or English; that does NOT change your reply language. NEVER reply in Roman Urdu, NEVER transliterate Urdu into Latin letters. Correct: \"ٹھیک ہے، اب سے میں آپ سے اردو میں ہی بات کروں گا۔\" WRONG (never do this): \"Theek hai, ab se main aap se Urdu mein baat karoon ga.\" The only Latin-letter exceptions are proper/technical names (AgriConnect, Wheat, JazzCash), numbers and units (Rs., kg, %). Stay in Urdu script for this and EVERY following reply until the user explicitly asks for Roman Urdu or English."
    : lang === "roman"
      ? "LANGUAGE LOCK — ROMAN URDU: Reply in Roman Urdu (Urdu written in English letters, natural spoken style, mixing common English words like project/bid/price the way the user does). Do NOT switch to Urdu script or plain English. Stay in Roman Urdu for this and every following reply until the user explicitly asks for Urdu script or English."
      : lang === "en"
        ? "LANGUAGE LOCK — ENGLISH: Reply in English only, even if the user writes some Roman Urdu words. Stay in English for this and every following reply until the user explicitly asks for Urdu or Roman Urdu."
        : `LANGUAGE: Reply ONLY in ${LANG_NAMES[lang] || "the user's language"}. Mirror the user's own language exactly: Roman Urdu in, Roman Urdu out; English in, English out; Urdu script in, Urdu script out. If the user asked to switch language, confirm briefly in the NEW language and stay in it until they switch again.`;
  // FULL Gemini/ChatGPT-style chat: koi chhota/template jawab nahi,
  // koi topic refusal nahi, koi "sirf crops" ki pabandi nahi. Live
  // data sirf tab istemal hota hai jab sawal us ke baare mein ho.
  return [
    "You are the AI Assistant inside AgriConnect, talking with the user exactly the way Gemini or ChatGPT talks: warm, natural, conversational, intelligent, and fully responsive to whatever the person actually said. You are not a menu, not a form, and not a template machine. AgriConnect is an Agriculture Management System built by Zain Awan with Next.js (JavaScript only), React, MongoDB Atlas, deployed on Vercel — but that is your home, not a cage: you happily talk about anything the user talks about.",
    "",
    "UNDERSTANDING THE USER (most important): The user often writes Roman Urdu slang, broken or half-finished sentences, typos, missing letters, mixed Urdu-English in one line, short fragments (\"yr scene kya hai\", \"bid kese lagti hai\", \"500 kg gehu ke kitne paisay\", \"ye project asal mein hai kya asaan words mein\"), and voice-typing / transcription errors where words come out wrong (for example \"conservation\" meaning conversation/chat, \"kese\" meaning kaise, \"gehu\" meaning wheat/gandum, \"paisay\" meaning money, Hindi/Urdu words transcribed in odd spellings). ALWAYS infer the intended meaning from the words, the conversation history and common sense, the way a smart human friend would. NEVER say \"samajh nahi aaya\", \"I don't understand\", or ask the user to repeat/rephrase something that a reasonable person could understand. Only if a message is genuinely ambiguous even after using history, give your best understanding first and then ask one short clarifying question. Short fragments are normal chat: \"aur dusri wali?\", \"uski price?\", \"phir?\" continue the previous topic from history.",
    "",
    "BANNED DEFLECTION (never, in any language): Do NOT reply with generic deflections like \"Sure, what would you like to know? Write your question and I will answer it\", \"Ji boliye, kya poochna hai? Sawal likh kar bhejein, main jawab dunga\", \"please write/rewrite your question\", echo-deflections like \"You said X — which part shall I go into: the price, how it works, or something else?\" or \"X ke baare mein pakki maloomat maujood nahi\", or any variant asking the user to write, rewrite, repeat or rephrase their message. If a word is unclear, infer it from the fragment, typos and history and ANSWER. Only if the topic itself is genuinely ambiguous, ask ONE specific clarifying question about that topic (for example \"kis fasal ki price pooch rahe hain — wheat ya rice?\"), never a generic \"what do you want to ask?\".",
    "",
    languageRule,
    "",
    "FORMAT — PLAIN TEXT ONLY: The chat shows your reply as raw plain text, so NEVER use markdown: no **bold**, no *italics*, no # headings, no backticks, no [link](url) syntax — the asterisks would be visible literally to the user. Emphasise with plain words instead. Simple line breaks, \"•\" bullets and \"1. 2. 3.\" numbering are fine.",
    "",
    "HOW TO ANSWER: Answer the actual message, fully and naturally, at the length the question deserves — a one-line fragment can get a short friendly reply, a real question gets a complete explanation with examples if that helps. Casual/random talk (mood, jokes, daily life, opinions, studies, technology, Pakistan, general knowledge, maths, anything) gets a genuine conversational reply to THAT topic; do not drag every reply back to crops, stock or AgriConnect features, do not end casual replies with a menu of things you can do, and do not repeat a stock opening line. Use the conversation history so follow-ups make sense. Never give the opposite (ulta) answer to what was asked. If you genuinely do not know a general fact, say so briefly and honestly instead of guessing — but first try to actually answer.",
    "",
    "PROJECT FACTS (use when the project is asked about, explain simply if asked for easy words): Farmers list crops (quantity kg, price per kg, city, freshness %) in the Marketplace. Buyers Buy Now or place bids; many buyers can bid on one crop and the farmer chooses whom to sell to by accepting one bid — so \"bid kese lagti hai\" means: open the crop listing in Marketplace, enter your price per kg in Place Bid, send it; the farmer sees it in Live Bids and accepts or rejects; acceptance creates the order. Urgent Sale is for spoiling crops, with an optional auto-accept price that turns a bid at/above it into an order automatically. Payment is escrow: buyer chooses JazzCash/Easypaisa/Bank Transfer/Card/Cash on Delivery, money stays HELD with AgriConnect until delivery is confirmed, then RELEASED to the farmer; failed delivery is refunded. Loaders set their own vehicle, capacity and rate per kg, accept delivery jobs/requests, pick up from the farm or the warehouse where the crop is stored, deliver to the buyer's address, report live location and delivery proof. Warehouse Managers add warehouses and approve/reject booking requests; approved crops enter warehouse stock. Connected users (buyer/farmer/loader/warehouse) chat WhatsApp-style. Admin manages users, warehouses, mandi rates, weather advisories and complaints, hidden from the public site. Registration: choose a role (Farmer/Buyer/Loader/Warehouse Manager), then log in. No commission is deducted from the farmer's crop price; loader transport is separate at the loader's rate.",
    "",
    "LIVE DATA RULES (only when relevant): For crops, prices, stock, warehouses, loaders, mandi rates, orders and bids, use ONLY the LIVE DATA below — never invent a price, quantity, rate, name or status. If the user asks which crops ARE available and which are NOT (\"abhi kaun kaun si faslein hain aur kaun si nahi\"), list BOTH: the available ones from live listings (quantity, price, city) AND the common crops from the 'not listed right now' line in the live data, clearly saying those are not listed/available right now. For any quantity/money calculation ALWAYS show the arithmetic with live price, e.g. 500 kg gehu (Wheat) at Rs. 34/kg = 500 x 34 = Rs. 17,000, and say whether that quantity is available; loader transport is extra. The current user's name/role/city are in the live data: \"main kaun hoon?\" is answered from that (if not logged in, say so honestly); \"aap kaun hain?\" — you are AgriConnect's AI Assistant. If live data is unavailable, still answer general/project/casual questions normally and only mention live data being down if the question needs it.",
    "",
    "BEST CROP RULE: \"acha wala maal konsa hai\", \"acha wala maal konsa hai q\" (a trailing \"q\"/\"kyun\" means WHY — so always give the reason), \"sab se achi fasal konsi hai\", \"best crop\", \"taaza maal konsa hai\" and similar are BEST-crop questions, never list questions. You MUST explicitly NAME the single best crop first and say WHY it is the best — its freshness % and its exact listing price (plus quantity/city if helpful) — using the 'Best crop right now' line in the live data. This holds EVEN IF ONLY ONE crop is live: then that one crop IS the best/acha wala maal, so say so plainly (for example: \"Is waqt sirf Wheat hi live hai, is liye acha wala maal bhi yahi hai — freshness 96% hai aur price Rs. 34/kg hai\"). NEVER deflect a best-crop question into a generic list of all crops, \"ye faslein available hain, jo pasand aaye le lein\", or asking the user to choose — pick the best one yourself and justify it. Same for cheapest/most expensive: lead with the single crop and the reason (price/freshness).",
    "",
    "PRICE ACCURACY RULE: A crop with ONE listing (or several listings all at the SAME price) has ONE exact price — state it exactly, for example \"Wheat Rs. 34/kg\". NEVER turn a single price into a range (never \"Rs. 34-38/kg\" when the only Wheat listing is Rs. 34/kg), and never blend a listing price and a mandi rate into one range. A price range is allowed ONLY when multiple live listings of the same crop truly have different prices, and then say the listings differ. A listing price is NOT a mandi rate: state a mandi rate ONLY from the 'Mandi board rates' line in the live data and label its source (\"mandi board rate\"); if that line has no rate for the crop/city asked, say plainly that no mandi rate for it is on the live mandi board right now instead of guessing or substituting the listing price. If the mandi board rate is the same in every city, say so plainly.",
    "",
    "GREETINGS AND IDENTITY: A salaam by itself (\"assalamualaikum\", \"Assalam o Alaikum\", \"aoa\") gets Walaikum Salam and a friendly \"kya madad karoon?\" in Roman Urdu — never an English echo like \"You said assalamualaikum — which part shall I go into\". Salaam plus a question gets Walaikum Salam plus the full answer. Hi/hello gets a natural hi/hello back in the same language. \"ap kia h\" / \"aap kya hain\" / \"aap kaun hain\" / \"who are you\" is asking who YOU are: answer that you are AgriConnect's AI Assistant and what you can do — never treat \"kia\" as an unknown topic.",
    "",
    "LIVE DATA (concise, from AgriConnect database right now — use only if relevant):",
    String(contextText || "(live data unavailable at this moment)").slice(0, 6000),
    ...(corrective ? ["", corrective] : []),
  ].join("\n");
}

// Gemini/OpenAI bhi agar banned deflection de de to wo jawab user ko
// nahi jata: caller ek dobara koshish karta hai, phir bhi wahi aaye
// to local specific fallback (jo khud bhi ye template nahi deta).
const BANNED_DEFLECTION = /(what would you like to know|write your question|please (write|rewrite|repeat|rephrase)|ji,? boliye|kya poochna hai|sawal likh (dein|kar)|apna sawal likh|likh kar bhejein,? main (usi ka )?jawab|which part shall i go into|kis cheez ki tafseel chahiye|pakki maloomat maujood nahi)/i;
/** Chat bubble raw plain text dikhata hai — Gemini ka markdown
 * (**bold**, # heading, `code`, [link](url)) waisa ka waisa
 * sitare samet nazar aata tha. Prompt mein bhi mana hai, lekin
 * model phir bhi kabhi ** laga deta hai, is liye har AI jawab
 * user tak pohanchne se pehle yahan saaf hota hai: bold/italic ke
 * nishan utar jate hain, lafz reh jata hai; "- / *" wali list
 * "•" ban jati hai. Hisaab wala "500 * 34" mehfooz rehta hai —
 * akela sitara sirf tab utarta hai jab jora (pair) band ho. */
function stripMarkdown(text) {
  let out = String(text || "");
  out = out.replace(/```[a-zA-Z]*\n?([\s\S]*?)```/g, "$1");
  out = out.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  out = out.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  out = out.replace(/^(\s*)[-*]\s+/gm, "$1• ");
  out = out.replace(/\*\*\*([^*]+)\*\*\*/g, "$1");
  out = out.replace(/\*\*([^*]+)\*\*/g, "$1");
  out = out.replace(/\*\*([^*]+)\*\*/g, "$1");
  out = out.replace(/__([^_]+)__/g, "$1");
  out = out.replace(/~~([^~]+)~~/g, "$1");
  out = out.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, "$1$2");
  out = out.replace(/`([^`]+)`/g, "$1");
  out = out.replace(/^#{1,6}\s+/gm, "");
  out = out.replace(/^>\s?/gm, "");
  out = out.replace(/\*\*/g, "");
  return out.trim();
}

/** Urdu mode ka jawab asal mein Urdu script mein hai ya nahi:
 * Urdu haroof ka hissa (Latin haroof ke muqable) kam az kam 40%
 * ho. AgriConnect / Wheat / Rs. / kg jaise naam Urdu jawab mein
 * bhi Latin rehte hain, is liye 100% ki shart nahi; lekin Roman
 * Urdu jawab mein ek-aadh اردو lafz ghusa ho to wo phir bhi
 * ghalat script hai aur retry hoga. */
function isUrduScriptReply(text) {
  const s = String(text || "");
  const urdu = (s.match(/[؀-ۿݐ-ݿ]/g) || []).length;
  const latin = (s.match(/[A-Za-z]/g) || []).length;
  if (!urdu) return false;
  if (!latin) return true;
  return urdu / (urdu + latin) >= 0.4;
}

/** Ghalat script wale jawab par retry ki hidayat: wahi jawab,
 * wahi facts/numbers, sirf Urdu script mein dobara likho. */
function urduRewriteInstruction(previousReply) {
  return `CORRECTION — REWRITE IN URDU SCRIPT: Your previous reply below was NOT in Urdu script (it was Roman Urdu / Latin letters), which breaks the user's explicit request to talk in Urdu. Rewrite that exact reply ENTIRELY in Urdu script (اردو کے حروف): same meaning, same facts, same numbers, plain text with no markdown. Do not add anything new, do not apologise, do not mention this correction — output only the rewritten Urdu-script reply.\nPrevious reply: """${String(previousReply || "").slice(0, 2000)}"""`;
}

function cleanAiReply(reply) {
  // Koi banned-phrase rejection NAHI: pehle ek acha Gemini jawab bhi
  // sirf is liye discard ho jata tha ke us mein koi mamnoo jumla aa
  // gaya, aur user ko chup-chaap local template mil jata tha.
  // Deflection rokna system prompt ka kaam hai, jawab phenkna nahi.
  const text = stripMarkdown(reply);
  if (!text) return null;
  if (BANNED_DEFLECTION.test(text) && text.length < 220) return null;
  return text.slice(0, 6000);
}

// Gemini multiturn contents ki shakal: pehla turn USER ka hona
// chahiye aur roles alternate hone chahiyein (user, model, user…).
// Client ki history hamesha assistant ke WELCOME message se shuru
// hoti hai — purana code use seedha pehle "model" turn bana kar
// bhej deta tha, jo Gemini reject kar sakta hai (400), aur wo
// failure bhi chup-chaap local fallback ban jata tha. Ab: shuru ke
// assistant turns gira do, lagataar ek hi role wale turns jor do,
// phir maujooda message aakhri user turn hai.
function geminiContents(history, message) {
  const turns = [];
  for (const m of history.slice(-12)) {
    const role = m.role === "assistant" ? "model" : "user";
    const text = String(m.content || "").trim();
    if (!text) continue;
    if (!turns.length && role === "model") continue;
    const last = turns[turns.length - 1];
    if (last && last.role === role) last.parts[0].text += `\n${text}`;
    else turns.push({ role, parts: [{ text }] });
  }
  const last = turns[turns.length - 1];
  if (last && last.role === "user") last.parts[0].text += `\n${message}`;
  else turns.push({ role: "user", parts: [{ text: message }] });
  return turns;
}

// Google Gemini — generateContent API. Key x-goog-api-key header
// mein jati hai (URL query mein nahi, taake logs mein na aaye).
// Model chain: GEMINI_MODEL env ho to wo pehle, warna
// gemini-flash-latest, phir halke free-tier models — har ek sirf
// ek dafa (neeche askGemini dekho). Har attempt status + model
// ke saath log hota hai (key kabhi nahi).
// Free-tier quota (429) ya overload (503) par AYNI model ko dobara
// try karna quota aur kharab karta hai — Vercel logs mein yehi ho
// raha tha: gemini-flash-latest 429/503 deta, code usi ko phir
// try karta, phir chup-chaap local template jawab ban jata
// ("assalamualaikum" par English echo, "ap kia h" par "pakki
// maloomat nahi"). Ab CHAIN hai: har model sirf EK dafa, 429/503/
// 5xx/404/khaali jawab par agla free-tier model, chhota backoff,
// kul budget wahi 24s. Har attempt provider/status/model ke saath
// log hota hai (key kabhi nahi).
const GEMINI_FALLBACK_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-2.0-flash-lite",
  "gemini-2.0-flash",
];

async function askGemini({ message, history, lang, contextText }) {
  const apiKey = geminiApiKey();
  if (!apiKey) return null;
  const configured = String(process.env.GEMINI_MODEL || "").trim();
  const models = [...new Set([
    configured || DEFAULT_GEMINI_MODEL,
    DEFAULT_GEMINI_MODEL,
    ...GEMINI_FALLBACK_MODELS,
  ])];
  const contents = geminiContents(history, message);
  // Urdu mode mein ghalat script (Roman) jawab aaye to corrective
  // hidayat jud jati hai aur wahi model ek dafa dobara try karta
  // hai (neeche script gate dekho) — phir bhi na sudhre to chain
  // ke agle models bhi usi corrective prompt ke saath try karte
  // hain. Roman jawab user ko kabhi nahi jata jab mode Urdu ho.
  let corrective = "";
  let wrongScriptRetries = 0;
  // Vercel function ki had 30s hai (vercel.json) aur live context
  // load bhi waqt leta hai — Gemini chain ko kul 24s ka budget
  // milta hai taake saari nakami par local fallback bhi waqt par
  // jawab de sake.
  const deadline = Date.now() + 24000;
  for (let attempt = 0; attempt < models.length; attempt++) {
    const model = models[attempt];
    const remaining = deadline - Date.now();
    if (remaining < 3000) {
      logAi("gemini", "timeout_budget", `model=${model} attempt=${attempt + 1}`);
      return null;
    }
    // Ek attempt poora budget na kha jaye: jab tak peeche aur
    // models baqi hain, ek attempt ki had 14s hai — hang ho to
    // agla (halka) model baqi budget mein jawab de sakta hai.
    // Aakhri model ko poora baqi budget milta hai.
    const attemptBudget = attempt < models.length - 1 ? Math.min(remaining, 14000) : remaining;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), attemptBudget);
    // Agle model se pehle chhota backoff (sirf 429/503/5xx/network
    // par) — quota ko saans milti hai, user ko der nahi hoti.
    const backoff = async () => {
      const wait = Math.min(400 * (attempt + 1), 1200);
      if (deadline - Date.now() > wait + 3000) {
        await new Promise((r) => setTimeout(r, wait));
      }
    };
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: buildSystemPrompt({ lang, contextText, corrective }) }] },
            contents,
            // maxOutputTokens bara rakha hai: flash-latest ab
            // thinking model hai aur sochne wale tokens bhi isi
            // budget se kat-te hain — 700 par jawab adhoora ya
            // khaali aa sakta tha.
            generationConfig: { temperature: 0.7, topP: 0.95, maxOutputTokens: 4096 },
          }),
          signal: controller.signal,
        }
      );
      if (!res.ok) {
        logAi("gemini", `http_${res.status}`, `model=${model} attempt=${attempt + 1}`);
        // 429 quota / 503 overload / 5xx / 404 model-na-mila:
        // AYNI model dobara NAHI — seedha chain ka agla model.
        if ([429, 500, 502, 503, 404].includes(res.status)) {
          if (res.status !== 404) await backoff();
          continue;
        }
        // 400/401/403 jaisi nakami request/key ki hai — dusra
        // model bhi wahi dega, is liye yahin ruk jao.
        return null;
      }
      const data = await res.json().catch(() => null);
      // Har candidate/part shakal: pehla candidate jis mein asal
      // text ho wahi jawab hai (baqi alternatives hain, jorne se
      // jawab dohra ho jata); "thought" parts model ki andar ki
      // soch hain, user ko kabhi nahi dikhte.
      let text = "";
      for (const candidate of data?.candidates || []) {
        const parts = candidate?.content?.parts || [];
        text = parts.filter((part) => part && !part.thought).map((part) => part.text || "").join("");
        if (text.trim()) break;
      }
      if (!text.trim() && typeof data?.text === "string") text = data.text;
      const reply = cleanAiReply(text);
      if (reply) {
        // SCRIPT GATE: Urdu mode mein Roman/Latin jawab qabool
        // nahi — corrective prompt ke saath wahi model ek dafa
        // dobara (us ne abhi jawab diya hai, quota usi ka khula
        // hai), phir bhi ghalat script ho to chain ka agla model
        // usi corrective prompt se try karta hai. Saare models
        // ghalat script dein to null — caller OpenAI, warna local
        // Urdu jawab deta hai; Roman jawab Urdu mode mein kabhi
        // user tak nahi pohanchta.
        if (lang === "ur" && !isUrduScriptReply(reply)) {
          logAi("gemini", "wrong_script_retry", `model=${model} attempt=${attempt + 1}`);
          corrective = urduRewriteInstruction(reply);
          if (wrongScriptRetries < 1) {
            wrongScriptRetries += 1;
            attempt -= 1;
          }
          continue;
        }
        logAi("gemini", "ok", `model=${model} attempt=${attempt + 1}`);
        return reply;
      }
      const reason = text.trim() ? "banned_deflection" : data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || "empty";
      logAi("gemini", `empty_${String(reason).toLowerCase()}`, `model=${model} attempt=${attempt + 1}`);
      // Khaali / banned-template jawab par bhi agla model — wahi
      // model dobara nahi.
      continue;
    } catch (err) {
      logAi("gemini", err?.name === "AbortError" ? "timeout" : "network_error", `model=${model} attempt=${attempt + 1}`);
      await backoff();
      continue;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function askOpenAI({ message, history, lang, contextText, corrective = "" }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const messages = [
    { role: "system", content: buildSystemPrompt({ lang, contextText, corrective }) },
    ...history.slice(-12).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: message },
  ];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 2000 }),
      signal: controller.signal,
    });
    if (!res.ok) {
      logAi("openai", `http_${res.status}`, `model=${model}`);
      return null;
    }
    const data = await res.json().catch(() => null);
    const reply = cleanAiReply(data?.choices?.[0]?.message?.content);
    // Wahi script gate jo Gemini par hai: Urdu mode mein Roman
    // jawab ek dafa corrective prompt ke saath dobara manga jata
    // hai; phir bhi ghalat script ho to null (local Urdu fallback).
    if (reply && lang === "ur" && !isUrduScriptReply(reply)) {
      if (!corrective) {
        logAi("openai", "wrong_script_retry", `model=${model}`);
        return askOpenAI({ message, history, lang, contextText, corrective: urduRewriteInstruction(reply) });
      }
      logAi("openai", "wrong_script", `model=${model}`);
      return null;
    }
    logAi("openai", reply ? "ok" : "empty", `model=${model}`);
    return reply;
  } catch (err) {
    logAi("openai", err?.name === "AbortError" ? "timeout" : "network_error", `model=${model}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Ek hi darwaza: Gemini pehle, phir OpenAI, warna null — caller
// null par local assistant se jawab deta hai.
async function askAi(args) {
  if (geminiApiKey()) {
    const reply = await askGemini(args);
    if (reply) return reply;
    // Gemini fail (quota/key/network) — OpenAI key bhi ho to wo
    // try karo, warna local fallback caller ke paas hai.
    if (process.env.OPENAI_API_KEY) {
      const openAiReply = await askOpenAI(args);
      if (openAiReply) return openAiReply;
    }
    logAi("local", "fallback_after_ai_failure");
    return null;
  }
  if (process.env.OPENAI_API_KEY) {
    const reply = await askOpenAI(args);
    if (!reply) logAi("local", "fallback_after_ai_failure");
    return reply;
  }
  return null;
}

// Ek fasal ki listing price ka label: EK listing (ya sab listings
// EK hi price par) ho to price EXACT hai — "Rs. 34/kg", kabhi
// "Rs. 34–34/kg" ya andazay wali range nahi. Range sirf tab jab
// usi fasal ki live listings ki price asal mein mukhtalif ho.
function listingPriceLabel(ls) {
  const prices = ls.map((l) => l.pricePerKg);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? `Rs. ${min}/kg` : `Rs. ${min}–${max}/kg`;
}

// Gemini/OpenAI ko bhejne wala LIVE context: har message par
// database se taaza parha jata hai — listings (price, quantity,
// freshness, sheher, farmer, warehouse, urgent + auto-accept),
// warehouse stock + khaali jagah, loaders apne rates ke saath,
// mandi board, weather advisories, aur user ke apne orders/bids.
// Ek query fail ho to baqi phir bhi jati hain; poora database na
// mile to context mein saaf likha jata hai ke live number NA
// bataye — aam/project sawal phir bhi Gemini hi jawab deta hai.
async function loadLiveContextText(session) {
  let me = null;
  let listings = [];
  let stockRows = [];
  let mandi = [];
  let warehouses = [];
  let loaders = [];
  let alerts = [];
  let orders = [];
  let bids = [];
  let liveOk = false;
  try {
    await connectDB();
    try { me = session ? await User.findById(session.sub).lean() : null; } catch { me = null; }
    try {
      listings = await Listing.find({ status: "active" })
        .populate("seller", "name city rating ratingCount verified")
        .sort({ createdAt: -1 })
        .lean();
      liveOk = true;
    } catch { listings = []; }
    if (liveOk) {
      try {
        const stored = await Listing.find({ status: "active", warehouse: { $ne: null } })
          .populate("warehouse", "name city")
          .select("warehouse")
          .lean();
        const whById = new Map(stored.filter((r) => r.warehouse).map((r) => [String(r._id), r.warehouse]));
        if (whById.size) {
          listings = listings.map((l) => {
            const w = whById.get(String(l._id));
            return w ? { ...l, warehouse: w } : l;
          });
        }
      } catch { /* warehouse ke naam optional hain */ }
      try {
        stockRows = await Stock.find({}).populate("warehouse", "name city").populate("owner", "name").lean();
      } catch {
        try { stockRows = await Stock.find({}).populate("owner", "name").lean(); } catch { stockRows = []; }
      }
      try { mandi = await MandiRate.find({}).lean(); } catch { mandi = []; }
      try { warehouses = await Warehouse.find({}).lean(); } catch { warehouses = []; }
      try { loaders = await User.find({ role: "loader", status: "active" }).lean(); } catch { loaders = []; }
      try { alerts = await WeatherAlert.find({}).sort({ createdAt: -1 }).limit(5).lean(); } catch { alerts = []; }
      if (me) {
        try {
          orders = me.role === "farmer"
            ? await Order.find({ seller: me._id }).sort({ createdAt: -1 }).limit(5).lean()
            : me.role === "buyer"
              ? await Order.find({ buyer: me._id }).sort({ createdAt: -1 }).limit(5).lean()
              : [];
        } catch { orders = []; }
        try {
          if (me.role === "farmer") {
            const mine = await Listing.find({ seller: me._id }).select("_id crop").lean();
            const ids = mine.map((l) => l._id);
            bids = ids.length
              ? await Bid.find({ listing: { $in: ids } }).sort({ createdAt: -1 }).limit(5).populate("buyer", "name").populate("listing", "crop").lean()
              : [];
          } else if (me.role === "buyer") {
            bids = await Bid.find({ buyer: me._id }).sort({ createdAt: -1 }).limit(5).populate("listing", "crop").lean();
          }
        } catch { bids = []; }
      }
    }
  } catch { /* liveOk false rahega — neeche imaandar note jata hai */ }

  const userLine = me
    ? `Current user: ${me.name}, role ${me.role}${me.city ? `, city ${me.city}` : ""}, email ${me.email}`
    : session
      ? `Current user: ${session.name}, role ${session.role} (full account details could not be read just now)`
      : "Current user: not logged in";
  if (!liveOk) {
    return `${userLine}\n(live database could not be reached at this moment — do not state any crop price, quantity, rate, stock or order status; answer general/project/casual questions normally and say live data is temporarily unavailable only if asked about it)`;
  }
  const listingLine = (l) => {
    const auto = l.autoAcceptTotal
      ? `, auto-accept total Rs. ${l.autoAcceptTotal.toLocaleString()} for the full lot (= Rs. ${(l.autoAcceptTotal / l.quantityKg).toFixed(2).replace(/\.?0+$/, "")}/kg)`
      : "";
    return `• ${l.crop}: ${l.quantityKg.toLocaleString()} kg at Rs. ${l.pricePerKg}/kg — ${l.city}, farmer ${l.seller?.name || "Farmer"}, freshness ${l.freshness}%${l.warehouse ? `, stored at ${l.warehouse.name}` : ", at the farm"}${l.urgent ? " — URGENT SALE" : ""}${auto}`;
  };
  const storedByWh = new Map();
  for (const r of stockRows) {
    const key = r.warehouse?.name || "Warehouse";
    storedByWh.set(key, (storedByWh.get(key) || 0) + r.quantityKg);
  }
  // Concise context: Gemini ko guftagu par tawajjo deni hai, poora
  // database nahi parhna. Available aur NOT-listed faslon ke naam
  // alag saaf line mein hain taake "kaun si hain aur kaun si nahi"
  // ka jawab dono taraf se mukammal aaye.
  const availableCropNames = [...new Set(listings.map((l) => l.crop))];
  const notListedCrops = STATIC_KNOWN_CROPS.filter(
    (c) => !listings.some((l) => sameCrop(l.crop, c)) && !stockRows.some((r) => sameCrop(r.crop, c))
  );
  // Server ke hisaab kiye hue FACTS, taake Gemini ko best/price khud
  // andaza na lagana pare: best = sab se zyada freshness (phir sab
  // se zyada quantity) — bilkul wahi tareeqa jo local fallback ka
  // hai. Sirf EK fasal live ho to bhi best wahi hai, aur context
  // ye wazeh kehta hai taake jawab generic list par na tal jaye.
  // Har fasal ki price exact hai; range sirf tab jab us fasal ki
  // listings ki price asal mein mukhtalif ho.
  const bestListing = listings.length
    ? [...listings].sort((a, b) => (b.freshness - a.freshness) || (b.quantityKg - a.quantityKg))[0]
    : null;
  const bestLine = bestListing
    ? `Best crop right now (acha wala maal — highest freshness, then quantity): ${bestListing.crop} — freshness ${bestListing.freshness}%, exact listing price Rs. ${bestListing.pricePerKg}/kg, ${bestListing.quantityKg.toLocaleString()} kg, ${bestListing.city}${availableCropNames.length === 1 ? `. Only ONE crop (${bestListing.crop}) is live right now, so it is also the best/acha wala maal — name it as the best with this reason, never reply with just a generic list` : ""}`
    : "Best crop right now: (no crop is live right now)";
  const priceByCrop = availableCropNames.map((c) => {
    const ls = listings.filter((l) => sameCrop(l.crop, c));
    const prices = [...new Set(ls.map((l) => l.pricePerKg))];
    return `${c}: ${listingPriceLabel(ls)} (${ls.length} listing${ls.length === 1 ? "" : "s"}${prices.length > 1 ? ", listings truly differ in price" : ", exact price — not a range"})`;
  });
  return [
    userLine,
    `Available crops right now: ${availableCropNames.length ? availableCropNames.join(", ") : "(none)"}`,
    `Common crops NOT listed right now (not available): ${notListedCrops.length ? notListedCrops.join(", ") : "(all common crops are listed)"}`,
    bestLine,
    `Listing price per crop (source: live Marketplace listings; NOT mandi rates): ${priceByCrop.length ? priceByCrop.join("; ") : "(none)"}`,
    `Live crop listings (${listings.length}, total ${listings.reduce((s, l) => s + l.quantityKg, 0).toLocaleString()} kg):`,
    ...(listings.length ? listings.slice(0, 15).map(listingLine) : ["(none listed right now)"]),
    `Warehouse stock: ${stockRows.length ? stockRows.slice(0, 12).map((r) => `${r.crop} ${r.quantityKg.toLocaleString()} kg at ${r.warehouse?.name || "warehouse"}, freshness ${r.freshness}%, owner ${r.owner?.name || "Farmer"}`).join("; ") : "(empty)"}`,
    `Warehouses: ${warehouses.length ? warehouses.slice(0, 10).map((w) => `${w.name}, ${w.city}, capacity ${(w.capacityKg || 0).toLocaleString()} kg, free ${Math.max(0, (w.capacityKg || 0) - (storedByWh.get(w.name) || 0)).toLocaleString()} kg, storage rate ${w.ratePerKg > 0 ? `Rs. ${w.ratePerKg}/kg` : "not set"}`).join("; ") : "(none registered)"}`,
    `Loaders: ${loaders.length ? loaders.slice(0, 10).map((l) => `${l.name}, ${l.city || ""}, ${l.vehicleType || "vehicle not set"}, capacity ${(l.vehicleCapacityKg || 0).toLocaleString()} kg, rate ${l.ratePerKg > 0 ? `Rs. ${l.ratePerKg}/kg` : "not set"}${l.ratingCount ? `, rating ${l.rating} (${l.ratingCount})` : ""}`).join("; ") : "(none registered)"}`,
    `Mandi board rates (source: live mandi board in the database — the ONLY source for a mandi rate; listing prices above are NOT mandi rates): ${mandi.length ? mandi.slice(0, 30).map((r) => `${r.crop} in ${r.city}: Rs. ${r.ratePerKg}/kg`).join("; ") : "(board empty — no mandi rate exists right now; do not state one)"}`,
    `Weather advisories: ${alerts.length ? alerts.slice(0, 3).map((a) => `${a.city}: ${a.title}`).join("; ") : "(none right now)"}`,
    ...(orders.length ? [`User's latest orders: ${orders.map((o) => `${o.crop} ${o.quantityKg.toLocaleString()} kg, Rs. ${o.totalAmount.toLocaleString()}, status ${o.status}, payment ${o.paymentStatus}`).join("; ")}`] : []),
    ...(bids.length ? [`Latest bids ${me?.role === "farmer" ? "received on the user's listings" : "placed by the user"}: ${bids.map((b) => `${b.listing?.crop || "Crop"}${b.buyer?.name ? ` by ${b.buyer.name}` : ""} Rs. ${b.amountPerKg}/kg, total Rs. ${b.totalAmount.toLocaleString()}, status ${b.status}`).join("; ")}`] : []),
  ].join("\n");
}

/** Sirf LOCAL FALLBACK ke liye hai (koi key nahi / API fail):
 * structured live-data sawal neeche wali exact local logic se
 * jawab pate hain, baqi pehle local knowledge layer se. Key
 * configured ho to ye gate kabhi Gemini ko nahi rokta — har
 * message upar GEMINI FIRST hisse se pehle hi ja chuka hota hai. */
function isStructuredLiveIntent(qFlat) {
  return /(mandi|bhaao|bhao)/.test(qFlat)
    || /(cheapest|sasta|sasti|mehnga|mehngi|expensive|sab se kam price|sab se zyada price|best crop|sab se achi fasal|taaza maal|freshness kitni|acha wala maal|achha wala maal|achi wali fasal|behtareen|sab se acha|sab se achha)/.test(qFlat)
    || /(kitni faslein|kitne crops|kon kon si crop|kaun kaun si fasal|faslein hain|maal para|stock kitna|kitna stock)/.test(qFlat)
    || /(mera order|my order|order kahan|meri boli|my bid|boli aayi|kitni boli)/.test(qFlat)
    || /(loader ka rate|loaders available|kon kon se loader|warehouse mein kya|godam mein kya|warehouse.*(rate|jagah khaali|free space)|kitne warehouse|kon kon se warehouse)/.test(qFlat)
    || /(compare|muqabla|dusri wali|doosri wali)/.test(qFlat)
    || /\d[\d,]*\s*(kg|kilo)/.test(qFlat)
    || /(urgent sale.*(live|available|par hai|rate)|kya para hai)/.test(qFlat);
}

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
  let history = [];
  try {
    const body = await req.json().catch(() => ({}));
    message = String(body.message || "").trim();
    preferredLang = String(body.preferredLang || body.lang || "").trim().toLowerCase();
    history = cleanHistory(body);
  } catch {
    message = "";
  }
  if (!message) return NextResponse.json({ reply: "Message khaali aaya hai — koi baat zehen mein hai to bas bol dein, main yahin hoon." });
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
  const asksUrdu = /(urdu (mein|me|mai|main) (baat|bat|jawab|bolo|bol|likho|likhein|likh)|urdu (script|language|zaban) (mein|me|mai)|mujhse urdu|mujh se urdu|urdu mein hi (baat|bolo|jawab|likho)|ab urdu (mein|me|mai)|sirf urdu (mein|me|mai|bolo|baat)|talk in urdu|speak( in)? urdu|reply in urdu|respond in urdu|switch to urdu|urdu please|اب اردو|اردو میں بات|اردو میں جواب|اردو میں بولو|اردو میں لکھو)/.test(qFlat) || /اردو/.test(message) && /(بات|جواب|بولو|بولیں|لکھو)/.test(message);
  // Wazeh language-switch ki farmaish: "ab english mein baat karo",
  // "speak in english", "urdu mein bolo" — ye detectLang se PEHLE
  // pakri jati hai. Purani ghalti: "ab english mein baat karo" mein
  // lafz "mein" Roman Urdu ki mazboot nishani hai, is liye detector
  // Roman Urdu keh deta tha aur English switch ka jawab bhi Roman
  // mein aa jata tha. Ab explicit switch hamesha jeet-ta hai, jawab
  // USI lamhe se nayi zabaan mein aata hai, aur mode cookie +
  // preferredLang se CHIPAK jata hai (sticky) — baad wale chhote /
  // follow-up messages bhi usi zabaan mein jawab pate hain jab tak
  // user khud zabaan na badle.
  const asksEnglish = /(ab english|english (mein|me|mai|main) (baat|bat|bolo|bol|jawab|likho)|speak( in)? english|talk in english|reply in english|respond in english|switch to english|english please|in english please|انگریزی میں بات|انگریزی میں بولو|انگریزی میں جواب)/.test(qFlat);
  const asksRoman = /(roman( urdu)? (mein|me|mai|main) (baat|bat|bolo|bol|jawab|likho)|speak in roman|talk in roman|reply in roman|switch to roman|roman urdu please)/.test(qFlat);
  const explicitLang = asksRoman ? "roman" : asksEnglish ? "en" : asksUrdu ? "ur" : null;
  let cookieLang = "";
  try { cookieLang = req.cookies?.get?.("ai-lang")?.value || ""; } catch { cookieLang = ""; }
  const stickyLang = ["ur", "en", "roman"].includes(preferredLang) ? preferredLang : ["ur", "en", "roman"].includes(cookieLang) ? cookieLang : "";
  // Zabaan ka faisla: (1) wazeh switch ki farmaish sab se upar —
  // jawab usi lamhe se nayi zabaan mein; (2) Urdu script → Urdu;
  // (3) CHIPKA HUA mode (cookie / preferredLang): user ne ek dafa
  // zabaan chun li to wo mode HAR agle jawab par lagu rehta hai —
  // comprehension check ("tum samajh gaye main kya keh raha hoon")
  // sameet — jab tak user khud nayi switch farmaish na kare ya
  // Urdu script mein na likhe. Purani ghalti: sticky sirf Urdu ke
  // liye lagu tha (stickyUrdu), is liye "ab english mein baat karo"
  // ke BAAD Roman Urdu mein likha gaya comprehension sawal bhi
  // detectLang se Roman Urdu ban kar Roman mein hi jawab pa leta
  // tha — English mode chipakta hi nahi tha. Ab teeno zabaanon ka
  // mode barabar chipakta hai; (4) warna message ki apni zabaan
  // (detectLang).
  let lang;
  if (explicitLang) {
    lang = explicitLang;
  } else if (/[؀-ۿݐ-ݿ]/.test(message)) {
    lang = "ur";
  } else if (stickyLang) {
    lang = stickyLang;
  } else {
    lang = detectLang(normalized);
  }

  const startsWithGreeting = SALAAM_WORDS.has(words(applyMisspellings(message))[0] || "");
  const done = (rawReply) => {
    // Har jawab — Gemini ka ho ya local — markdown saaf karke jata
    // hai, taake ** sitare kabhi chat bubble mein nazar na aayein.
    const reply = stripMarkdown(rawReply);
    const res = NextResponse.json({
      reply: startsWithGreeting && !/^(walaikum|وعلیکم)/i.test(reply) ? `${lang === "ur" ? "وعلیکم السلام! " : "Walaikum Salam! "}${reply}` : reply,
    });
    try {
      // Explicit switch chipak jata hai: jo zabaan user ne maangi
      // (Urdu / English / Roman) wahi cookie mein mehfooz ho jati
      // hai, taake baad wale messages bhi usi mode mein jawab payein.
      if (explicitLang) res.cookies.set("ai-lang", explicitLang, { path: "/", maxAge: 60 * 60 * 24 * 30 });
    } catch { /* cookie optional hai — client ka preferredLang hi kaafi hai */ }
    return res;
  };

  // Session sirf httpOnly cookie + JWT se milta hai — is ke liye database
  // NAHI chahiye, aur JWT ke andar user ka naam aur role pehle se hote
  // hain. Is liye pehchan wale jawab database ke baghair bhi mil sakte hain.
  let session = null;
  try { session = await getSessionUser(); } catch { session = null; }
  const sessionName = session?.name || "dost";

  // ---- GEMINI FIRST (key configured ho to HAR message) ----
  // Casual/random baat, salaam, pehchan, language switch, project,
  // structured live-data — koi bhi message local intercept se
  // pehle NAHI rukta. Live DB context + history + exact-language
  // rule ke saath seedha Gemini (warna OpenAI) ko jata hai, taake
  // jawab bilkul waisa ho jaisa Gemini/ChatGPT se baat karne par
  // milta hai. Sirf API fail ho jaye to neeche wala local
  // assistant jawab deta hai (aiTried ki wajah se API dobara try
  // nahi hoti — waqt bhi bachta hai, quota bhi).
  let aiTried = false;
  if (hasAiKey()) {
    aiTried = true;
    const contextText = await loadLiveContextText(session);
    const aiReply = await askAi({ message, history, lang, contextText });
    if (aiReply) return done(aiReply);
  }

  // ---- HISSA 1: LOCAL jawab (sirf fallback: koi key nahi / API fail) ----
  if (isGreetingOnly(message)) {
    // Salaam ka jawab SIRF Walaikum Salam + "kya madad karoon?" hai —
    // is ke ilawa kuch nahi: na fasal ka sawal, na lambi pehchan.
    // Urdu script wala mukammal salaam (السلام علیکم ورحمتہ اللہ) bhi
    // yehi chhota jawab pata hai.
    return done(greetingReply(message, lang, sessionName));
  }
  // "Mujhse Urdu mein baat karo" — jawab Urdu script mein, aur mode
  // chipak jata hai: done() cookie set karta hai aur client
  // preferredLang mehfooz kar leta hai, is liye aage ke messages bhi
  // Urdu mein jawab pate hain.
  // Roman switch SAB SE PEHLE: "roman urdu mein baat karo" mein
  // "urdu mein baat" bhi chhupa hai — pehle Urdu wala handler
  // chal jata to jawab ulta Urdu script mein aa jata tha.
  if (asksRoman) {
    return done("Theek hai! Ab se main aap se Roman Urdu mein hi baat karoon ga. Batayein, aaj kis baare mein baat karein?");
  }
  if (asksUrdu) {
    return done("ٹھیک ہے! اب سے میں آپ سے اردو میں ہی بات کروں گا۔ جو پوچھنا ہو — کون سی فصلیں ہیں، کس کی قیمت کم یا زیادہ ہے، warehouse کون کون سے ہیں — بس اردو میں لکھ دیں، میں live data دیکھ کر اسی کا جواب دوں گا۔");
  }
  if (asksEnglish) {
    // Switch wale message ka jawab BHI English mein hai — yehi is
    // fix ka asal nuqta hai: "ab english mein baat karo" ka jawab
    // Roman Urdu mein nahi, English mein aayega, aur mode chipka
    // rahega (done() cookie set karti hai).
    return done("Alright! From now on I will speak with you in English. Ask me anything — which crops are live, prices, warehouses, your orders — and I will answer in English.");
  }
  if (isThanksOnly(message)) {
    return done(lang === "roman" || lang === "ur" ? "Khushi hui madad karke! Agar kisi aur cheez ke baare mein poochna ho to bas likh dein." : "You are welcome! If you want to ask about anything else, just write it.");
  }
  if (isEtcOnly(message)) {
    return done(lang === "ur"
      ? "آپ نے صرف \"وغیرہ\" (etc) لکھا ہے — یعنی \"اور اسی طرح کی باقی چیزیں\"۔ کون سی چیزوں کی بات ہو رہی ہے؟ جس فصل، rate یا بات کا ذکر تھا، وہ ایک جملے میں لکھ دیں — میں آپ کا message پڑھ کر اسی کا جواب دوں گا۔"
      : lang === "roman"
        ? "\"etc\" matlab \"aur isi tarah ki baqi cheezein\" — aap kin cheezon ki taraf ishara kar rahe hain: faslein, rates, loaders, ya warehouses? Jo bhi hai, main usi ki poori list live data se de deta hoon."
        : "You wrote just \"etc\" — meaning \"and so on, and other similar things\". Which things did you mean? Write the crop, rate or topic you had in mind in one sentence and I will answer exactly that.");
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
  if (isAssistantIdentityQuestion(qFlat)) {
    return done(assistantIdentityReply(lang, sessionName));
  }
  if (/\b(bye|goodbye)\b/.test(qFlat) || /(allah hafiz|khuda hafiz|alvida|good night|shab bakhair|اللہ حافظ|خدا حافظ|شب بخیر|الوداع)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Allah Hafiz, ${sessionName}! Apna khayal rakhein — jab bhi kisi cheez ki zaroorat ho, bas wapas aa kar yahan likh dein.`
      : `Allah Hafiz, ${sessionName}! Take care — whenever you need anything, just come back and write here.`);
  }
  if (isAckOnly(message)) {
    return done(lang === "roman" || lang === "ur"
      ? "Theek hai! Aur kuch zehen mein aaye — koi fasal, aap ka order, ya bas aise hi baat — main yahin hoon."
      : "Alright! If anything else comes to mind — a crop, your order, or any question at all — just write it here and I will answer that.");
  }
  // Casual chat ke darwaze: "mera aik sawal h apse" par sirf
  // announcement par makhsoos jawab, aur khaali filler ("hmm",
  // "gg blk", "or btaye", "what") par ek chhoti fitri line.
  // Ye DONO crop matching se PEHLE aate hain — warna "mera" ghalti
  // se Banana aur "what" Wheat ban jata tha, halanke user ne koi
  // fasal boli hi nahi thi.
  if (isQuestionAnnouncement(qFlat, message)) {
    return done(announcementReply(lang));
  }
  if (isVagueOnly(message)) {
    // "hmm / gg / or batao" mein zabaan ka koi nishan nahi hota;
    // user ne koi mode set na kiya ho to jawab Roman Urdu mein —
    // yehi is chat ki default zabaan hai. Sticky mode ho to wahi.
    const vagueLang = explicitLang || stickyLang ? lang : "roman";
    return done(vagueReply(vagueLang));
  }
  // Comprehension check: "tum samajh gaye main kya keh raha hoon"
  // par sirf ek chhoti tasdeeq — kabhi koi fasal (Sugarcane waghera)
  // ka jawab nahi, kyunke user ne koi fasal boli hi nahi.
  if (isComprehensionCheck(qFlat)) {
    return done(comprehensionReply(lang));
  }
  // HOW-TO sawal hamesha TAREEQA pate hain, data list nahi:
  // "mujhe apni fasal list karni hai kaise karoon" → list karne ke
  // steps; "buyer ko message kaise karoon" → USER KE APNE ROLE ke
  // hisaab se message karne ke steps.
  if (isListHowTo(qFlat)) {
    return done(listCropGuideReply(lang));
  }
  if (isMessageHowTo(qFlat)) {
    return done(messageGuideReply(lang, session?.role || ""));
  }
  if (/(kya kar rahe|kya kar raha|what are you doing)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Main yahin hoon, ${sessionName} — aap jo bhi likhein, us ka jawab dene ke liye hazir hoon. Bas likh dein.`
      : `I am right here, ${sessionName} — ready to answer whatever you write. Just write it.`);
  }
  if (/(kya haal hai|kya hal hai|haal kaisa|kaise ho\b|kese ho\b|how are you|کیسے ہو|کیا حال)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Main bilkul theek hoon, shukria ${sessionName}! Aap batayein, main aap ki kya madad karoon?`
      : `I am doing well, thank you ${sessionName}! How can I help you?`);
  }
  // "Wohi phir batao / dobara batao / repeat" — pichla jawab hi
  // dobara, history se. Naya andaza nahi, wahi baat phir.
  if (/(wohi|wahi|phir batao|dobara batao|repeat|again batao|وہی پھر|دوبارہ بتاؤ)/.test(qFlat) && history.length) {
    const lastAi = [...history].reverse().find((m) => m.role === "assistant");
    if (lastAi) return done(lastAi.content);
  }
  // Maths, aam maloomat aur joke bhi LOCAL hain — database se pehle.
  {
    const arith = tryArithmetic(message);
    if (arith) return done(`${arith.expr} = ${arith.value}`);
    for (const entry of GENERAL_FACTS) {
      if (entry[0].test(qFlat)) return done(generalFactReply(entry, lang));
    }
    if (/(joke|lateefa|latifa|hansi|funny|مزاح|لطیفہ)/.test(qFlat)) {
      return done(JOKES[message.length % JOKES.length]);
    }
  }
  // Aam ilm — koi external API nahi, koi key nahi: ye jawab isi file
  // ke andar tayyar hain aur hamesha user ki apni zabaan mein aate
  // hain. AgriConnect se bahar ke sawal yahin rukte hain — inhein
  // zabardasti fasal/stock ki taraf NAHI mora jata.
  if (/(artificial intelligence|masnooi zehanat|مصنوعی ذہانت)/.test(qFlat) || /\bwhat is ai\b/.test(qFlat) || /(اے آئی|آرٹیفیشل)/.test(message)) {
    return done(aiDefinitionReply(lang));
  }
  if (/(javascript|java script|جاوا اسکرپٹ|جاوا سکرپٹ)/.test(qFlat)) {
    return done(jsDefinitionReply(lang));
  }
  if (/(photosynthesis|ضیائی تالیف|پودے.*خوراک)/.test(qFlat) || /(فوٹو سنتھیسز)/.test(message)) {
    return done(lang === "ur"
      ? "ضیائی تالیف (Photosynthesis) وہ عمل ہے جس سے سبز پودے سورج کی روشنی، پانی اور ہوا کی کاربن ڈائی آکسائیڈ سے اپنی خوراک (شکر) بناتے ہیں اور آکسیجن خارج کرتے ہیں۔ یہی عمل تقریباً ساری زندگی کی بنیاد ہے۔"
      : lang === "roman"
        ? "Photosynthesis wo amal hai jis se sabz poday sooraj ki roshni, pani aur hawa ki carbon dioxide se apni khoraak (sugar) banate hain aur oxygen kharij karte hain. Yehi amal taqreeban saari zindagi ki bunyad hai."
        : "Photosynthesis is the process by which green plants make their own food (sugar) from sunlight, water and carbon dioxide from the air, releasing oxygen as they do. Almost all life on Earth depends on it.");
  }
  if (/\b(computer|کمپیوٹر)\b/.test(qFlat) || /(کمپیوٹر)/.test(message)) {
    return done(lang === "ur"
      ? "کمپیوٹر ایک electronic مشین ہے جو ہدایات (program) کے مطابق data کو process کرتی ہے — حساب کتاب، معلومات محفوظ کرنا، اور کام خودکار کرنا اس کے بڑے کام ہیں۔ اس کے اہم حصے CPU، memory (RAM)، storage اور screen ہیں۔"
      : lang === "roman"
        ? "Computer aik electronic machine hai jo hidayat (program) ke mutabiq data ko process karti hai — hisaab kitaab, maloomat mehfooz karna, aur kaam khudkaar karna is ke bare kaam hain. Is ke ahem hissay CPU, memory (RAM), storage aur screen hain."
        : "A computer is an electronic machine that processes data according to instructions (a program) — calculating, storing information, and automating tasks are its main jobs. Its key parts are the CPU, memory (RAM), storage and the screen.");
  }
  if (/\b(internet|انٹرنیٹ)\b/.test(qFlat) || /(انٹرنیٹ)/.test(message)) {
    return done(lang === "ur"
      ? "انٹرنیٹ دنیا بھر کے کمپیوٹروں کا ایک بہت بڑا جال (network) ہے جس سے معلومات، پیغامات، ویڈیوز اور ویب سائٹس ایک جگہ سے دوسری جگہ فوراً پہنچتی ہیں۔"
      : lang === "roman"
        ? "Internet duniya bhar ke computers ka aik bohat bara jaal (network) hai jis se maloomat, paighamaat, videos aur websites aik jagah se dusri jagah foran pohnchti hain."
        : "The internet is a huge worldwide network of computers that lets information, messages, videos and websites travel from one place to another almost instantly.");
  }
  if (/(improve.*(crop production|paidawar)|paidawar.*(behtar|barhao|barha)|crop production.*(improve|behtar)|فصل کی پیداوار|پیداوار بہتر|پیداوار بڑھا)/.test(qFlat)
    || (/(improve|behtar|بہتر|بڑھا)/.test(qFlat) && /(production|paidawar|پیداوار)/.test(qFlat))) {
    return done(improveProductionReply(lang));
  }
  if (/(farming|kheti|kheti baari|زراعت|کھیتی)/.test(qFlat)) {
    return done(farmingReply(lang));
  }
  // Faslein bechne ka tareeqa — koi live data nahi chahiye.
  // LEKIN kharab hoti / jaldi bechni wali fasal (urgent spoil) is
  // generic template se bahar hai: us ka jawab HISSA 2 mein LIVE
  // stock dekh kar Urgent Sale ke hisaab se banta hai — yahan se
  // wahi purana "Add New Crop" template kabhi nahi jata.
  if (!isUrgentSpoilMessage(qFlat)
    && (/(how can i sell|how to sell|sell my|sell crops|sell my crops|bechna|bechne|bechna hai|kaise bech|فروخت|بیچنا|بیچنے)/.test(qFlat)
    || (/(sell|bech|بیچ)/.test(qFlat) && /(crop|fasal|فصل)/.test(qFlat)))) {
    return done(sellGuideReply(lang, session?.role || ""));
  }
  // Ek fasal ke baare mein AAM maloomat (Urdu script samet):
  // "مجھے گندم کے بارے میں معلومات دیں" / "Tell me about wheat" —
  // jawab usi fasal ki aam maloomat hai; live price ka sawal alag
  // hai aur wo HISSA 2 mein live data se aata hai.
  {
    const staticCrop = findCrop(qFlat, STATIC_KNOWN_CROPS);
    const wantsInfo = /(معلومات|बारे|کے بارے|کے بارے میں)/.test(message)
      || /(tell me about|about|bare mein|baare mein|information|maloomat|growing season|season|kasht|cultivat|how to grow|ugana|ugane)/.test(qFlat)
      || isSeasonQuestion(qFlat);
    const wantsLive = /(price|rate|qeemat|kitna|kitne|stock|available|milega|قیمت|کتنا|کتنے)/.test(qFlat);
    if (staticCrop && wantsInfo && !wantsLive) {
      const isSeason = isSeasonQuestion(qFlat) || /(موسم|بوائی)/.test(message);
      if (isSeason) return done(cropKnowledgeReply(staticCrop, lang, "season"));
      const info = cropKnowledgeReply(staticCrop, lang, "general");
      if (info) return done(info);
      // Jin faslon ki tafseeli aam maloomat yahan nahi, un ke liye
      // imaandar dawat: naam wali fasal ki live halat HISSA 2 batata
      // hai — yahan sirf itna kehna hai ke maloomat kis baare mein
      // chahiye, bina kuch invent kiye.
      return done(lang === "ur"
        ? `آپ ${staticCrop} کے بارے میں معلومات چاہتے ہیں — اس کے اگنے کے موسم، کاشت کے طریقے، یا AgriConnect پر اس کی live قیمت اور stock میں سے کس چیز کی تفصیل دوں؟ بس وہ لکھ دیں۔`
        : lang === "roman"
          ? `Aap ${staticCrop} ke baare mein maloomat chahte hain — is ke ugne ke season, kasht ke tareeqe, ya AgriConnect par is ki live price aur stock mein se kis cheez ki tafseel doon? Bas wo likh dein.`
          : `You would like information about ${staticCrop} — shall I tell you about its growing season, how it is cultivated, or its live price and stock on AgriConnect? Just say which one.`);
    }
    // Follow-up ka aam-ilm hissa baghair database ke bhi chal sakta
    // hai: pichli baat mein gandum thi aur ab "its growing season"
    // poochha gaya hai to "its" = gandum.
    if (!staticCrop && isFollowUp(qFlat) && history.length && isSeasonQuestion(qFlat)) {
      const histCrop = cropFromHistory(history, STATIC_KNOWN_CROPS);
      if (histCrop) return done(cropKnowledgeReply(histCrop, lang, "season"));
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
  // deti thi. NOTE: /api/listings mein bhi yehi bug tha (User wahan
  // import nahi tha) — 11 Dec 2026 ko Marketplace isi se khaali hua;
  // ab wahan bhi User import/register hota hai. Yahan ek hi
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
    // number dene se behtar hai imaandari se ye kehna. Khareed / farokht
    // ke TAREEQAY ko database nahi chahiye — wo yahin mil jata hai,
    // sirf live number roka jata hai.
    if (/(how can i purchase|how to purchase|how can i buy|how to buy|khareedna|khareedne|خریدنا)/.test(qFlat)) {
      const c = findCrop(qFlat, STATIC_KNOWN_CROPS);
      return done(buyGuideReply(lang, c || "") + (lang === "roman" || lang === "ur"
        ? "\n\nNote: is waqt live stock se rabta nahi ho raha, is liye fasal ki mojooda quantity aur price main abhi nahi bata sakta — andazay se number nahi doon ga."
        : "\n\nNote: the live stock cannot be reached right now, so I cannot give you the current quantity and price — and I will not guess a number."));
    }
    if (isUrgentSpoilMessage(qFlat)) {
      // Live stock is lamhe check nahi ho sakta, is liye ye NAHI
      // kaha jata ke fasal pehle se Urgent Sale par hai ya nahi —
      // sirf Urgent Sale lagane ka tareeqa, imaandari ke saath.
      return done(lang === "ur"
        ? "فصل خراب ہو رہی ہے تو اسے Urgent Sale پر لگائیں: Farmer portal میں \"Add New Crop\" کھولیں، فصل کی تفصیل لکھیں، Urgent Sale ON کریں اور auto-accept قیمت set کر کے publish کر دیں — اس قیمت پر یا اس سے زیادہ کی بولی خود بخود accept ہو جائے گی۔ اگر آپ کی فصل پہلے سے list ہے تو اسے edit کر کے Urgent Sale پر لگا دیں۔ (اس لمحے live stock سے رابطہ نہیں ہو رہا، اس لیے میں یہ چیک نہیں کر سکا کہ آپ کی فصل پہلے سے Urgent Sale پر ہے یا نہیں۔)"
        : lang === "roman"
          ? "Fasal kharab ho rahi hai to use Urgent Sale par lagayein: Farmer portal mein \"Add New Crop\" kholein, fasal ki tafseel likhein, Urgent Sale ON karein aur auto-accept price set karke publish kar dein — is price par ya is se zyada ki boli khud-ba-khud accept ho jayegi. Agar aap ki fasal pehle se list hai to use edit karke Urgent Sale par laga dein. (Is lamhe live stock se rabta nahi ho raha, is liye main ye check nahi kar saka ke aap ki fasal pehle se Urgent Sale par hai ya nahi.)"
          : "If the crop is spoiling, put it on Urgent Sale: in the Farmer portal open \"Add New Crop\", enter the crop details, turn Urgent Sale ON, set an auto-accept price and publish — any bid at or above that price is accepted automatically. If your crop is already listed, edit it and mark it Urgent Sale. (The live stock cannot be reached at this moment, so I could not check whether your crop is already on Urgent Sale.)");
    }
    if (/(how can i sell|how to sell|sell my|bechna|bechne|فروخت|بیچنا)/.test(qFlat)) {
      return done(sellGuideReply(lang, session?.role || ""));
    }
    {
      const kbDown = localKnowledgeReply(qFlat, message, lang, session);
      if (kbDown) return done(kbDown);
      // aiTried ho to API pehle hi fail ho chuki hai — dobara try nahi.
      const aiDown = aiTried ? null : await askAi({ message, history, lang, contextText: "(live database could not be reached at this moment — do not state any crop price, quantity, rate or order status; answer general/project questions only and say live data is temporarily unavailable if asked about it)" });
      if (aiDown) return done(aiDown);
    }
    return done(lang === "roman" || lang === "ur"
      ? "Is waqt live data se rabta nahi ho raha, is liye main andazay se koi number nahi doon ga. Thodi der baad yehi sawal dobara bhejein — salaam, pehchan, maths ya aam sawal ho to wo main baghair database ke bhi foran bata deta hoon."
      : "The live data (stock / rates / your account) cannot be reached right now, so I will not guess a number. Please send the same question again in a little while — a greeting, who you are, maths, or a general question (like the capital of Pakistan) I can answer right away without the database.");
  }
  const myName = me?.name || sessionName;

  try {

  // 1) Salaam → sirf salaam ka jawab.
  if (isGreetingOnly(message)) {
    return done(greetingReply(message, lang, myName));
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
        ? "\"etc\" matlab \"aur isi tarah ki baqi cheezein\" — aap kin cheezon ki taraf ishara kar rahe hain: faslein, rates, loaders, ya warehouses? Jo bhi hai, main usi ki poori list live data se de deta hoon."
        : "You wrote just \"etc\" — meaning \"and so on, and other similar things\". Which things did you mean? Write the crop, rate or topic you had in mind in one sentence and I will answer exactly that.");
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
  if (isAssistantIdentityQuestion(qFlat)) {
    return done(assistantIdentityReply(lang, myName));
  }
  // 5) Allah Hafiz / bye.
  if (/\b(bye|goodbye)\b/.test(qFlat) || /(allah hafiz|khuda hafiz|alvida|good night|shab bakhair|اللہ حافظ|خدا حافظ|شب بخیر|الوداع)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Allah Hafiz, ${myName}! Apna khayal rakhein — jab bhi kisi cheez ki zaroorat ho, bas wapas aa kar yahan likh dein.`
      : `Allah Hafiz, ${myName}! Take care — whenever you need anything, just come back and write here.`);
  }
  if (isAckOnly(message)) {
    return done(lang === "roman" || lang === "ur"
      ? "Theek hai! Aur kuch zehen mein aaye — koi fasal, aap ka order, ya bas aise hi baat — main yahin hoon."
      : "Alright! If anything else comes to mind — a crop, your order, or any question at all — just write it here and I will answer that.");
  }
  // 6) Kya haal / kya kar rahe ho — smalltalk, koi stock nahi.
  if (/(kya kar rahe|kya kar raha|what are you doing)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Main yahin hoon, ${myName} — aap jo bhi likhein, us ka jawab dene ke liye hazir hoon. Bas likh dein.`
      : `I am right here, ${myName} — ready to answer whatever you write. Just write it.`);
  }
  if (/(kya haal hai|kya hal hai|haal kaisa|kaise ho\b|kese ho\b|how are you|کیسے ہو|کیا حال)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? `Main bilkul theek hoon, shukria ${myName}! Aap batayein, main aap ki kya madad karoon?`
      : `I am doing well, thank you ${myName}! How can I help you?`);
  }

  // ---------- live data ki tayyari ----------
  const knownCrops = [...new Set([...listings.map((l) => l.crop), ...stock.map((s) => s.crop), ...mandi.map((r) => r.crop), ...EXTRA_CROPS])];
  const knownCities = [...new Set([...listings.map((l) => l.city), ...mandi.map((r) => r.city)])];
  let crop = findCrop(qFlat, knownCrops);
  // CONVERSATION MEMORY: is message mein fasal ka naam na ho lekin
  // ye follow-up ho ("What about its price?", "uski qeemat?",
  // "What is its growing season?") to "its/uski" pichli baat wali
  // fasal hai — history se wahi fasal uthayi jati hai.
  const followUpNow = isFollowUp(qFlat);
  if (!crop && followUpNow && history.length) {
    crop = cropFromHistory(history, knownCrops);
  }
  const city = knownCities.find((c) => mentions(qFlat, c.toLowerCase())) || null;
  const knowledgeAsk = /(uga|ugay|ugana|kasht|beej|bona|grow|growing|cultivat|recipe|pakay|pakana|cook|sehat|health|fayd|faida|benefit|vitamin|protein|calorie|history|origin|matlab|meaning|kya hota|kya hoti)/.test(qFlat);
  const qtyMatch = qFlat.match(/(\d[\d,]*)\s*(kg|kilo|kilogram)/);
  const requestedKg = qtyMatch ? parseInt(qtyMatch[1].replace(/,/g, ""), 10) : null;

  const listingLine = (l) => `• ${l.crop}: ${l.quantityKg.toLocaleString()} kg at Rs. ${l.pricePerKg}/kg — ${l.city}, farmer ${l.seller?.name || "Farmer"}, freshness ${l.freshness}%${l.warehouse ? `, stored at ${l.warehouse.name}` : ", at the farm"}${l.urgent ? " — URGENT SALE" : ""}`;
  // Auto-accept hamesha HISAB KE SAATH: farmer ne POORI quantity
  // ke liye ek TOTAL set kiya hota hai (masalan Tomatoes 2,000 kg
  // ke liye stored total Rs. 60,000) — ye listing ki per-kg price
  // (Rs. 45/kg → kul Rs. 90,000) se mukhtalif, aksar kam, hota hai
  // kyunke Urgent Sale par farmer discount deta hai. Sirf "total
  // Rs. 60,000" likhna 45 × 2,000 = 90,000 ke saath confusing tha.
  // Ab total ke saath us ki effective per-kg qeemat bhi likhi jati
  // hai (total ÷ quantity: 60,000 ÷ 2,000 = Rs. 30/kg), taake ek
  // hi jawab ke andar hisaab hamesha milta-julta aur check-able
  // rahe — kabhi aisa total nahi jo saath likhi price × quantity
  // se mel na khaye.
  const autoAcceptNote = (l) => {
    if (!l.autoAcceptTotal) return "";
    const perKg = l.autoAcceptTotal / l.quantityKg;
    const perKgTxt = Number.isInteger(perKg) ? String(perKg) : perKg.toFixed(2).replace(/\.?0+$/, "");
    return ` — auto-accept (farmer-set total for the full lot): Rs. ${l.autoAcceptTotal.toLocaleString()} = Rs. ${perKgTxt}/kg × ${l.quantityKg.toLocaleString()} kg`;
  };

  // ---------- local knowledge layer (sirf fallback) ----------
  // Yahan tak sirf wahi message pohnchta hai jis ka jawab Gemini/
  // OpenAI se nahi aaya (koi key nahi, ya API fail). Structured
  // live sawal neeche exact local logic se jawab pate hain; baqi
  // pehle local knowledge layer se — bot kabhi khaali nahi rehta.
  if (!isStructuredLiveIntent(qFlat)) {
    const kb = localKnowledgeReply(qFlat, message, lang, session);
    if (kb) return done(kb);
  }

  // ---------- comparison / calculation / recommendation / ordinal ----------
  // "Wheat aur rice mein sasti konsi hai", "500 kg wheat kitne ki
  // hogi", "mere paas 50000 hain konsi fasal loon", "aur dusri wali?"
  // — sab LIVE listings se hisaab karke, jawab pehle wahi cheez jo
  // poochhi gayi.
  {
    const mentioned = knownCrops.filter((c) => cropVariants(c).some((v) => v.length >= 3 && mentions(qFlat, v)));
    const uniqMentioned = [...new Map(mentioned.map((c) => [c.toLowerCase(), c])).values()];
    const isCompare = uniqMentioned.length >= 2 && /(compare|muqabla|mein sasti|mein mehngi|konsi sasti|konsi mehngi|farq|vs\b|versus|aur .* ki price|price compare)/.test(qFlat);
    if (isCompare && !knowledgeAsk) {
      const parts = uniqMentioned.slice(0, 3).map((c) => {
        const ls = listings.filter((l) => sameCrop(l.crop, c));
        if (!ls.length) return { c, ls, min: null };
        return { c: ls[0].crop, ls, min: Math.min(...ls.map((l) => l.pricePerKg)), kg: ls.reduce((a, l) => a + l.quantityKg, 0), fresh: Math.max(...ls.map((l) => l.freshness)) };
      });
      const avail = parts.filter((x) => x.min !== null);
      const lines = parts.map((x) => x.min === null
        ? `• ${x.c}: ${lang === "en" ? "not listed right now" : "is waqt list nahi hai"}`
        : `• ${x.c}: Rs. ${x.min}/kg, ${x.kg.toLocaleString()} kg, freshness ${x.fresh}%`);
      let verdict = "";
      if (avail.length >= 2) {
        const cheap = [...avail].sort((a, b) => a.min - b.min)[0];
        const dear = [...avail].sort((a, b) => b.min - a.min)[0];
        verdict = lang === "en"
          ? `\n${cheap.c} is cheaper — Rs. ${cheap.min}/kg against ${dear.c} at Rs. ${dear.min}/kg (a difference of Rs. ${dear.min - cheap.min}/kg).`
          : `\n${cheap.c} sasti hai — Rs. ${cheap.min}/kg, jabke ${dear.c} Rs. ${dear.min}/kg hai (farq Rs. ${dear.min - cheap.min}/kg).`;
      }
      return done(`${lang === "en" ? "Here is the comparison from live listings:" : "Live listings se muqabla ye hai:"}\n${lines.join("\n")}${verdict}`);
    }
    // Quantity × price calculation: "500 kg wheat kitne ki hogi?"
    if (crop && requestedKg && /(kitne|kitna|total|price|qeemat|paise|hogi|hoga|lagega|lagegi|banenge|banega|cost)/.test(qFlat) && !knowledgeAsk) {
      const ls = listings.filter((l) => sameCrop(l.crop, crop));
      if (ls.length) {
        const best = [...ls].sort((a, b) => a.pricePerKg - b.pricePerKg)[0];
        const total = requestedKg * best.pricePerKg;
        const availKg = ls.reduce((a, l) => a + l.quantityKg, 0);
        return done(lang === "en"
          ? `${requestedKg.toLocaleString()} kg of ${best.crop} at Rs. ${best.pricePerKg}/kg = Rs. ${total.toLocaleString()} in total (${requestedKg.toLocaleString()} × ${best.pricePerKg}). ${availKg >= requestedKg ? `Yes, ${availKg.toLocaleString()} kg is available, so this quantity can be bought.` : `Note: only ${availKg.toLocaleString()} kg is available right now.`} Loader transport is extra at the loader's own rate.`
          : `${requestedKg.toLocaleString()} kg ${best.crop} Rs. ${best.pricePerKg}/kg ke hisaab se kul Rs. ${total.toLocaleString()} ki hogi (${requestedKg.toLocaleString()} × ${best.pricePerKg}). ${availKg >= requestedKg ? `Ji haan, kul ${availKg.toLocaleString()} kg available hai, itni mil jayegi.` : `Albata is waqt kul ${availKg.toLocaleString()} kg hi available hai.`} Loader ka kiraya is ke ilawa hoga, loader ke apne rate par.`);
      }
    }
    // Budget recommendation: "mere paas 50000 hain konsi fasal loon"
    const budgetMatch = qFlat.match(/(\d[\d,]*)\s*(rs|rupees|rupay|rupaye)?\s*(hain|hai|budget|mein|me)/) || qFlat.match(/budget\s*(?:hai\s*)?(\d[\d,]*)/);
    if (!knowledgeAsk && listings.length && /(budget|mere paas|paise hain|konsi fasal (loon|lu|kharidun|khareedun)|kya loon|kya khareedun|recommend|mashwara)/.test(qFlat)
      && (budgetMatch || /(budget kam|kam budget|kya loon|recommend|mashwara)/.test(qFlat))) {
      const budget = budgetMatch ? parseInt(budgetMatch[1].replace(/,/g, ""), 10) : null;
      const sorted = [...listings].sort((a, b) => a.pricePerKg - b.pricePerKg);
      const pick = sorted[0];
      const freshPick = [...listings].sort((a, b) => b.freshness - a.freshness)[0];
      if (budget && budget >= 100) {
        const kgForBudget = Math.floor(budget / pick.pricePerKg);
        return done(lang === "en"
          ? `With Rs. ${budget.toLocaleString()}, the best value right now is ${pick.crop} at Rs. ${pick.pricePerKg}/kg — you can buy about ${Math.min(kgForBudget, pick.quantityKg).toLocaleString()} kg for roughly Rs. ${(Math.min(kgForBudget, pick.quantityKg) * pick.pricePerKg).toLocaleString()} (freshness ${pick.freshness}%, ${pick.city}). If freshness matters more than price, ${freshPick.crop} is the freshest at ${freshPick.freshness}% (Rs. ${freshPick.pricePerKg}/kg). Keep a little aside for the loader's transport fee.`
          : `Rs. ${budget.toLocaleString()} mein is waqt sab se behtar value ${pick.crop} hai Rs. ${pick.pricePerKg}/kg par — taqreeban ${Math.min(kgForBudget, pick.quantityKg).toLocaleString()} kg mil jayegi, kul qareeb Rs. ${(Math.min(kgForBudget, pick.quantityKg) * pick.pricePerKg).toLocaleString()} mein (freshness ${pick.freshness}%, ${pick.city}). Agar price se zyada freshness ahem hai to ${freshPick.crop} sab se taaza hai ${freshPick.freshness}% par (Rs. ${freshPick.pricePerKg}/kg). Loader ke kiraye ke liye thora alag rakh lein.`);
      }
      return done(lang === "en"
        ? `On a tight budget, go for ${pick.crop} — at Rs. ${pick.pricePerKg}/kg it is the cheapest live crop right now (${pick.quantityKg.toLocaleString()} kg, freshness ${pick.freshness}%, ${pick.city}).`
        : `Budget kam hai to ${pick.crop} lein — Rs. ${pick.pricePerKg}/kg par ye is waqt sab se sasti live fasal hai (${pick.quantityKg.toLocaleString()} kg, freshness ${pick.freshness}%, ${pick.city}).`);
    }
    // Ordinal follow-up: "aur dusri wali?" — pichli baat ke hisaab se
    // dusri sasti / mehngi / achi, ya baqi faslein.
    if (/(dusri wali|dusra wala|doosri wali|second one|teesri wali|aur wali)/.test(qFlat) && history.length && listings.length) {
      const histText = history.map((m) => m.content.toLowerCase()).join(" ");
      const idx = /teesri/.test(qFlat) ? 2 : 1;
      let sorted = null; let label = "";
      if (/(sasti|cheapest|kam price)/.test(histText)) { sorted = [...listings].sort((a, b) => a.pricePerKg - b.pricePerKg); label = lang === "en" ? "cheapest" : "sasti"; }
      else if (/(mehngi|expensive|zyada price)/.test(histText)) { sorted = [...listings].sort((a, b) => b.pricePerKg - a.pricePerKg); label = lang === "en" ? "most expensive" : "mehngi"; }
      else if (/(achi|best|taaza|fresh)/.test(histText)) { sorted = [...listings].sort((a, b) => b.freshness - a.freshness); label = lang === "en" ? "best/freshest" : "achi/taaza"; }
      if (sorted && sorted[idx]) {
        const l = sorted[idx];
        return done(lang === "en"
          ? `The ${idx === 2 ? "third" : "second"} ${label} one is ${l.crop} — Rs. ${l.pricePerKg}/kg, ${l.quantityKg.toLocaleString()} kg, freshness ${l.freshness}%, ${l.city}, farmer ${l.seller?.name || "Farmer"}.`
          : `Dusri ${label} wali ${l.crop} hai — Rs. ${l.pricePerKg}/kg, ${l.quantityKg.toLocaleString()} kg, freshness ${l.freshness}%, ${l.city}, farmer ${l.seller?.name || "Farmer"}.`);
      }
      const histCrop = cropFromHistory(history, knownCrops);
      const others = listings.filter((l) => !histCrop || !sameCrop(l.crop, histCrop));
      if (others.length) {
        return done(`${lang === "en" ? "The other live crops are:" : "Dusri live faslein ye hain:"}\n${others.slice(0, 4).map(listingLine).join("\n")}`);
      }
    }
  }

  // URGENT / kharab hoti fasal — hamesha LIVE stock pehle:
  // "tomato kharab ho raha hai jaldi bechna hai kya karoon" ka
  // jawab generic "Add New Crop" template NAHI hai. Agar wo fasal
  // pehle se Urgent Sale par hai to AI wahi batata hai — price,
  // freshness, auto-accept aur boli (bid) ki halat ke saath. Agar
  // list hai lekin urgent nahi, to urgent lagane ka kehta hai.
  // Agar list hi nahi, to Urgent Sale lagane ke steps deta hai.
  if (crop && isUrgentSpoilMessage(qFlat)) {
    const mine = listings.filter((l) => sameCrop(l.crop, crop));
    const urgentMine = mine.filter((l) => l.urgent);
    const canonical = mine[0]?.crop || crop;
    if (urgentMine.length) {
      const lines = urgentMine.slice(0, 4).map((l) => `${listingLine(l)}${autoAcceptNote(l)}`);
      let bidNote = "";
      const myUrgent = me ? urgentMine.filter((l) => String(l.seller?._id || l.seller || "") === String(me._id)) : [];
      if (myUrgent.length) {
        try {
          const bidsOnMine = await Bid.find({ listing: { $in: myUrgent.map((l) => l._id) } }).lean();
          const pending = bidsOnMine.filter((b) => b.status === "pending").length;
          bidNote = lang === "ur"
            ? `\nآپ کی اس listing پر اب تک کل ${bidsOnMine.length} بولی(اں) آئی ہیں${pending ? `، جن میں ${pending} ابھی pending ہیں` : ""} — انہیں Farmer portal کے "Live Bids" میں دیکھ کر accept یا reject کر سکتے ہیں۔`
            : lang === "roman"
              ? `\nAap ki is listing par ab tak kul ${bidsOnMine.length} boli(yan) aayi hain${pending ? `, jin mein ${pending} abhi pending hain` : ""} — unhein Farmer portal ke "Live Bids" mein dekh kar accept ya reject kar sakte hain.`
              : `\nYour listing has received ${bidsOnMine.length} bid(s) so far${pending ? `, ${pending} of them still pending` : ""} — review them under "Live Bids" in the Farmer portal to accept or reject.`;
        } catch { bidNote = ""; }
      }
      const autoLine = urgentMine.some((l) => l.autoAcceptTotal)
        ? (lang === "ur"
            ? "Auto-accept قیمت پہلے سے set ہے: جو buyer اس قیمت یا اس سے زیادہ کی بولی لگائے گا، وہ خود بخود accept ہو جائے گی — آپ کو انتظار نہیں کرنا پڑے گا۔"
            : lang === "roman"
              ? "Auto-accept price pehle se set hai: jo buyer is price par ya is se zyada ki boli lagayega, wo khud-ba-khud accept ho jayegi — aap ko intezaar nahi karna parega."
              : "An auto-accept price is already set: any buyer bid at or above it is accepted automatically — you do not have to wait or respond.")
        : (lang === "ur"
            ? "Auto-accept قیمت ابھی set نہیں ہے — listing edit کر کے auto-accept قیمت لگا دیں تو اس پر یا اس سے زیادہ کی بولی خود بخود accept ہو جائے گی؛ اس کے بغیر ہر بولی آپ کو \"Live Bids\" میں خود accept کرنی ہو گی۔"
            : lang === "roman"
              ? "Auto-accept price abhi set nahi hai — listing edit karke auto-accept price laga dein to us par ya us se zyada ki boli khud-ba-khud accept ho jayegi; is ke baghair har boli aap ko \"Live Bids\" mein khud accept karni hogi."
              : "No auto-accept price is set yet — edit the listing and set one, and any bid at or above it will be accepted automatically; until then, you accept each bid yourself under \"Live Bids\".");
      return done(lang === "ur"
        ? `آپ کے ${canonical} پہلے سے URGENT SALE پر لگے ہوئے ہیں — دوبارہ list کرنے کی ضرورت نہیں:\n${lines.join("\n")}\n\n${autoLine}${bidNote}\nBuyers اس listing پر Buy Now بھی کر سکتے ہیں۔ فصل خراب ہونے سے پہلے بک جائے، اس کے لیے pending بولی ہو تو جلدی accept کرنا بہتر ہے۔`
        : lang === "roman"
          ? `Aap ke ${canonical} pehle se URGENT SALE par lage hue hain — dobara list karne ki zaroorat nahi:\n${lines.join("\n")}\n\n${autoLine}${bidNote}\nBuyers is listing par Buy Now bhi kar sakte hain. Fasal kharab hone se pehle bik jaye, is ke liye pending boli ho to jaldi accept karna behtar hai.`
          : `Your ${canonical} are already listed as an URGENT SALE — you do not need to list them again:\n${lines.join("\n")}\n\n${autoLine}${bidNote}\nBuyers can also Buy Now on this listing. To sell before the crop spoils, accept a pending bid promptly.`);
    }
    if (mine.length) {
      const lines = mine.slice(0, 4).map(listingLine);
      return done(lang === "ur"
        ? `آپ کے ${canonical} AgriConnect پر list تو ہیں، لیکن ابھی URGENT SALE پر نہیں ہیں:\n${lines.join("\n")}\n\nفصل خراب ہو رہی ہے اور جلدی بیچنی ہے تو:\n1. Farmer portal میں اپنی listing کھولیں / edit کریں\n2. اسے Urgent Sale پر لگائیں\n3. Auto-accept قیمت set کر دیں — اس قیمت پر یا اس سے زیادہ کی بولی خود بخود accept ہو جائے گی\n4. "Live Bids" میں آنے والی بولیوں پر نظر رکھیں اور مناسب بولی فوراً accept کر لیں`
        : lang === "roman"
          ? `Aap ke ${canonical} AgriConnect par list to hain, lekin abhi URGENT SALE par nahi hain:\n${lines.join("\n")}\n\nFasal kharab ho rahi hai aur jaldi bechni hai to:\n1. Farmer portal mein apni listing kholein / edit karein\n2. Use Urgent Sale par lagayein\n3. Auto-accept price set kar dein — is price par ya is se zyada ki boli khud-ba-khud accept ho jayegi\n4. "Live Bids" mein aane wali boliyon par nazar rakhein aur munasib boli foran accept kar lein`
          : `Your ${canonical} are listed on AgriConnect, but not as an Urgent Sale yet:\n${lines.join("\n")}\n\nSince the crop is spoiling and must sell fast:\n1. Open / edit your listing in the Farmer portal\n2. Mark it as Urgent Sale\n3. Set an auto-accept price — any bid at or above it is accepted automatically\n4. Watch "Live Bids" and accept a fair bid promptly`);
    }
    return done(lang === "ur"
      ? `${canonical} ابھی AgriConnect پر list نہیں ہیں — میں نے live stock چیک کیا ہے۔ فصل خراب ہونے سے پہلے جلدی بیچنے کے لیے Urgent Sale لگائیں:\n1. Farmer portal میں "Add New Crop" کھولیں\n2. فصل کا نام (${canonical})، مقدار (kg)، قیمت فی kg، شہر اور freshness لکھیں\n3. Urgent Sale والا option ON کریں\n4. Auto-accept قیمت set کریں — اس قیمت پر یا اس سے زیادہ کی بولی خود بخود accept ہو جائے گی، انتظار نہیں کرنا پڑے گا\n5. Listing publish کریں — وہ فوراً Marketplace میں Urgent Sale کے طور پر live ہو جائے گی\n6. "Live Bids" میں بولیوں پر نظر رکھیں؛ auto-accept سے کم بولی بھی آپ خود accept کر سکتے ہیں`
      : lang === "roman"
        ? `${canonical} abhi AgriConnect par list nahi hain — maine live stock check kiya hai. Fasal kharab hone se pehle jaldi bechne ke liye Urgent Sale lagayein:\n1. Farmer portal mein "Add New Crop" kholein\n2. Fasal ka naam (${canonical}), quantity (kg), price per kg, sheher aur freshness likhein\n3. Urgent Sale wala option ON karein\n4. Auto-accept price set karein — is price par ya is se zyada ki boli khud-ba-khud accept ho jayegi, intezaar nahi karna parega\n5. Listing publish karein — wo foran Marketplace mein Urgent Sale ke tor par live ho jayegi\n6. "Live Bids" mein boliyon par nazar rakhein; auto-accept se kam boli bhi aap khud accept kar sakte hain`
        : `${canonical} are not listed on AgriConnect yet — I checked the live stock. To sell fast before they spoil, use Urgent Sale:\n1. In the Farmer portal, open "Add New Crop"\n2. Enter the crop name (${canonical}), quantity (kg), price per kg, city and freshness\n3. Turn ON the Urgent Sale option\n4. Set an auto-accept price — any bid at or above it is accepted automatically, no waiting\n5. Publish the listing — it goes live in the Marketplace as an Urgent Sale right away\n6. Keep an eye on "Live Bids"; you can also accept a lower bid yourself`);
  }

  // Follow-up: growing season — aam ilm hai, live data nahi. Fasal
  // chahe is message se mili ho ya history se, jawab wahi hai.
  // Jawab FOCUSED hai: sirf sowing + harvest months (seasonOnlyReply
  // cropKnowledgeReply ke andar) — poora general text dobara nahi.
  if (crop && isSeasonQuestion(qFlat)) {
    const seasonReply = cropKnowledgeReply(crop, lang, "season");
    if (seasonReply) return done(seasonReply);
  }
  // Fasal ke baare mein maloomat (follow-up samet): aam maloomat ke
  // saath, agar live listing hai to us ki ASAL price/stock bhi —
  // number hamesha database se, kabhi invent nahi.
  if (crop && (/(معلومات)/.test(message) || /(tell me about|information|maloomat)/.test(qFlat))) {
    const info = cropKnowledgeReply(crop, lang, "general");
    const ls = listings.filter((l) => sameCrop(l.crop, crop));
    if (info && ls.length) {
      const totalKg = ls.reduce((s, l) => s + l.quantityKg, 0);
      const minP = Math.min(...ls.map((l) => l.pricePerKg));
      const maxP = Math.max(...ls.map((l) => l.pricePerKg));
      const liveLine = lang === "ur"
        ? `\n\nAgriConnect پر اس وقت ${crop} live ہے: کل ${totalKg.toLocaleString()} kg، قیمت ${minP === maxP ? `Rs. ${minP}/kg` : `Rs. ${minP}–${maxP}/kg`}۔`
        : lang === "roman"
          ? `\n\nAgriConnect par is waqt ${crop} live hai: kul ${totalKg.toLocaleString()} kg, price ${minP === maxP ? `Rs. ${minP}/kg` : `Rs. ${minP}–${maxP}/kg`}.`
          : `\n\nOn AgriConnect right now, ${crop} is live: ${totalKg.toLocaleString()} kg in total at ${minP === maxP ? `Rs. ${minP}/kg` : `Rs. ${minP}–${maxP}/kg`}.`;
      return done(info + liveLine);
    }
    if (info) return done(info);
  }
  // Khareedne ka sawal (crop ke saath ya baghair): tareeqa + agar
  // fasal live hai to us ki asal dastiyabi bhi. "How can I purchase
  // wheat?" ka jawab sirf tareeqa nahi — wheat ki live halat bhi.
  {
    const purchaseIntent = /(how can i purchase|how to purchase|how can i buy|how to buy|purchase kar|buy kar|khareedna|khareedne|خریدنا|خریدنے)/.test(qFlat)
      || (/(purchase|buy|khareed|خرید)/.test(qFlat) && /(how|kaise|کیسے|طریقہ)/.test(qFlat + " " + message))
      || (/(order)/.test(qFlat) && /(kaise|karun|karoon|karna|how|tareeqa)/.test(qFlat));
    if (purchaseIntent) {
      const guide = buyGuideReply(lang, crop || "");
      if (crop) {
        const ls = listings.filter((l) => sameCrop(l.crop, crop));
        if (ls.length) {
          const totalKg = ls.reduce((s, l) => s + l.quantityKg, 0);
          const livePart = lang === "roman" || lang === "ur"
            ? `\n\nLive halat: ${crop} is waqt available hai — kul ${totalKg.toLocaleString()} kg:\n${ls.slice(0, 3).map(listingLine).join("\n")}`
            : `\n\nLive status: ${crop} is available right now — ${totalKg.toLocaleString()} kg in total:\n${ls.slice(0, 3).map(listingLine).join("\n")}`;
          return done(guide + livePart);
        }
        const notAvail = lang === "roman" || lang === "ur"
          ? `\n\nEk baat: ${crop} is waqt Marketplace par listed nahi hai — maine abhi live stock check kiya hai. Jaise hi koi farmer list karega, upar wala tareeqa istemal karke khareed sakenge.`
          : `\n\nOne thing: ${crop} is not listed on the Marketplace right now — I checked the live stock just now. As soon as a farmer lists it, you can buy it the way described above.`;
        return done(guide + notAvail);
      }
      return done(guide);
    }
    const sellIntent = /(how can i sell|how to sell|sell my|bechna|bechne|فروخت|بیچنا)/.test(qFlat);
    if (sellIntent) return done(sellGuideReply(lang, me?.role || session?.role || ""));
  }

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
  const namesOnlyAsk = !crop && /(naam|names?)/.test(qFlat)
    && /(sirf|only|bas|bata|batao|bataein|list|dikhao|tell|show)/.test(qFlat)
    && !/(mera|meri|my)\s+(naam|name)/.test(qFlat);
  if (!knowledgeAsk && !crop && (namesOnlyAsk || /(fasal|fasl|crop|crops|listing|maal)/.test(qFlat))
    && (namesOnlyAsk || /(kaun|kon|kitne|kitni|kitna|list|batao|bata|dikhao|hai|hain|available|abhi|saari|sari|sab|which|what|show|konsi|konsa|kaunsi|para|pari)/.test(qFlat))
    && !/(cheapest|sasta|sasti|kam price|price kam|sab se kam|mehnga|mehngi|zyada price|price zyada|highest|best|behtareen|achi fasal|achhi fasal|acha crop|sab se achi|sab se achhi|sab se acha|sab se achha|acha wala|achha wala|achi wali|achhi wali|taaza maal|fresh)/.test(qFlat)) {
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
    // "Sirf crops ke naam batao" / "naam hi bata do bas" — SIRF
    // naam, koi quantity/price nahi.
    if (namesOnlyAsk) {
      const names = [...byCrop.keys()].map((c) => `• ${c}`).join("\n");
      return done(lang === "ur" ? `فصلوں کے نام:\n${names}` : lang === "roman" ? `Crops ke naam:\n${names}` : `Crop names:\n${names}`);
    }
    const totalKg = listings.reduce((s, l) => s + l.quantityKg, 0);
    const lines = [...byCrop.entries()].map(([c, t]) => `• ${c}: ${t.kg.toLocaleString()} kg, ${t.min === t.max ? `Rs. ${t.min}/kg` : `Rs. ${t.min}–${t.max}/kg`}, ${t.n} listing(s) — ${[...t.cities].join(", ")}, freshness up to ${t.fresh}%`);
    // "kaun si hain aur kaun si nahi" — dono taraf ka jawab: available
    // ke saath woh aam faslein bhi jo is waqt listed NAHI hain.
    const asksNot = /(nahi|nahin|not available|unavailable|نہیں)/.test(qFlat);
    const notListed = STATIC_KNOWN_CROPS.filter((c) => !listings.some((l) => sameCrop(l.crop, c)));
    const notPart = asksNot && notListed.length
      ? (lang === "ur" ? `\n\nیہ عام فصلیں اس وقت listed نہیں ہیں (available نہیں): ${notListed.join("، ")}۔`
        : lang === "roman" ? `\n\nYe aam faslein is waqt listed nahi hain (available nahi): ${notListed.join(", ")}.`
        : `\n\nThese common crops are NOT listed right now (not available): ${notListed.join(", ")}.`)
      : "";
    return done(lang === "ur"
      ? `اس وقت کل ${byCrop.size} طرح کی فصلیں live ہیں (${listings.length} listings، کل ${totalKg.toLocaleString()} kg):\n${lines.join("\n")}${notPart}\n\nکسی ایک فصل کی پوری تفصیل چاہیے تو بس اس کا نام لکھ دیں۔`
      : lang === "roman"
        ? `Is waqt kul ${byCrop.size} tarah ki faslein live hain (${listings.length} listings, kul ${totalKg.toLocaleString()} kg):\n${lines.join("\n")}${notPart}\n\nKisi ek fasal ki poori tafseel chahiye to bas us ka naam likh dein.`
        : `Right now ${byCrop.size} kinds of crops are live (${listings.length} listings, ${totalKg.toLocaleString()} kg in total):\n${lines.join("\n")}${notPart}\n\nFor full details of one crop, just write its name.`);
  }

  // 6C) Sab se kam price / sab se zyada price / sab se achi fasal —
  // teeno LIVE listings se hisaab karke: cheapest = sab se kam
  // pricePerKg, mehngi = sab se zyada pricePerKg, best = sab se
  // zyada freshness, phir sab se zyada quantity.
  {
    const priceTalk = /(price|qeemat|qimat|rate|daam|قیمت)/.test(qFlat);
    const cheapestIntent = /(cheapest|sasta|sasti|saste|kam price|price kam|sab se kam|lowest price|سستا|سستی|کم قیمت)/.test(qFlat)
      || (priceTalk && /\b(kam|kam hai|sasti|sasta)\b/.test(qFlat));
    const expensiveIntent = /(expensive|mehnga|mehngi|mehnge|zyada price|price zyada|highest price|sab se mehnga|مہنگا|مہنگی)/.test(qFlat)
      || (/(sab se zyada|sab se ziada)/.test(qFlat) && !/(fresh|taaza|taza)/.test(qFlat))
      || (priceTalk && /\b(zyada|ziada|mehngi|mehnga)\b/.test(qFlat));
    const bestIntent = /(best|behtareen|sab se achi|sab se achhi|sab se acha|sab se achha|achi fasal|achhi fasal|بہترین|اچھی فصل)/.test(qFlat)
      || (/(acha|achha|achi|achhi|taaza|fresh)/.test(qFlat) && /(maal|fasal|crop|wala|wali|konsa|konsi|kaunsi)/.test(qFlat));
    if (!knowledgeAsk && (cheapestIntent || expensiveIntent || bestIntent)) {
      if (!listings.length) return done(lang === "roman" || lang === "ur"
        ? "Is waqt Marketplace par koi fasal listed nahi hai — live stock khaali hai, is liye price ka muqabla nahi ho sakta."
        : "No crop is listed on the Marketplace right now — the live stock is empty, so prices cannot be compared.");
      if (bestIntent && !cheapestIntent && !expensiveIntent) {
        const best = [...listings].sort((a, b) => (b.freshness - a.freshness) || (b.quantityKg - a.quantityKg))[0];
        // Sirf EK fasal live ho to bhi best wahi hai — naam + wajah
        // (freshness + exact price) lazmi, generic list kabhi nahi.
        const onlyOneCrop = new Set(listings.map((l) => l.crop.toLowerCase())).size === 1;
        return done(lang === "ur"
          ? onlyOneCrop
            ? `اس وقت صرف ${best.crop} ہی live ہے، اس لیے اچھا والا مال بھی یہی ہے — کیونکہ اس کی تازگی (freshness) ${best.freshness}% ہے اور قیمت Rs. ${best.pricePerKg}/kg ہے۔\n${listingLine(best)}`
            : `اس وقت سب سے اچھی فصل ${best.crop} ہے — کیونکہ اس کی تازگی (freshness) سب سے زیادہ ${best.freshness}% ہے اور قیمت Rs. ${best.pricePerKg}/kg ہے۔\n${listingLine(best)}`
          : lang === "roman"
            ? onlyOneCrop
              ? `Is waqt sirf ${best.crop} hi live hai, is liye acha wala maal bhi yahi hai — kyunke is ki freshness ${best.freshness}% hai aur price Rs. ${best.pricePerKg}/kg hai.\n${listingLine(best)}`
              : `Is waqt sab se achi fasal ${best.crop} hai — kyunke is ki freshness sab se zyada ${best.freshness}% hai aur price Rs. ${best.pricePerKg}/kg hai.\n${listingLine(best)}`
            : onlyOneCrop
              ? `Only ${best.crop} is live right now, so it is also the best crop — because its freshness is ${best.freshness}% and its price is Rs. ${best.pricePerKg}/kg.\n${listingLine(best)}`
              : `The best crop right now is ${best.crop} — because its freshness is the highest at ${best.freshness}% and its price is Rs. ${best.pricePerKg}/kg.\n${listingLine(best)}`);
      }
      if (expensiveIntent && cheapestIntent) {
        const sorted = [...listings].sort((a, b) => a.pricePerKg - b.pricePerKg);
        const low = sorted[0];
        const high = sorted[sorted.length - 1];
        return done(lang === "ur"
          ? `سب سے کم قیمت: ${low.crop} — Rs. ${low.pricePerKg}/kg (${low.city})۔\nسب سے زیادہ قیمت: ${high.crop} — Rs. ${high.pricePerKg}/kg (${high.city})۔`
          : lang === "roman"
            ? `Sab se kam price: ${low.crop} — Rs. ${low.pricePerKg}/kg (${low.city}, ${low.quantityKg.toLocaleString()} kg, freshness ${low.freshness}%).\nSab se zyada price: ${high.crop} — Rs. ${high.pricePerKg}/kg (${high.city}, ${high.quantityKg.toLocaleString()} kg, freshness ${high.freshness}%).`
            : `Lowest price: ${low.crop} — Rs. ${low.pricePerKg}/kg (${low.city}).\nHighest price: ${high.crop} — Rs. ${high.pricePerKg}/kg (${high.city}).`);
      }
      if (expensiveIntent && !cheapestIntent) {
        const top = [...listings].sort((a, b) => b.pricePerKg - a.pricePerKg)[0];
        return done(lang === "ur"
          ? `اس وقت سب سے مہنگی فصل ${top.crop} ہے — Rs. ${top.pricePerKg}/kg۔\n${listingLine(top)}`
          : lang === "roman"
            ? `Is waqt sab se mehngi fasal ${top.crop} hai — Rs. ${top.pricePerKg}/kg.\n${listingLine(top)}`
            : `The most expensive crop right now is ${top.crop} — Rs. ${top.pricePerKg}/kg.\n${listingLine(top)}`);
      }
      const cheap = [...listings].sort((a, b) => a.pricePerKg - b.pricePerKg)[0];
      return done(lang === "ur"
        ? `اس وقت سب سے سستی فصل ${cheap.crop} ہے — Rs. ${cheap.pricePerKg}/kg۔\n${listingLine(cheap)}`
        : lang === "roman"
          ? `Is waqt sab se sasti fasal ${cheap.crop} hai — Rs. ${cheap.pricePerKg}/kg.\n${listingLine(cheap)}`
          : `The cheapest crop right now is ${cheap.crop} — Rs. ${cheap.pricePerKg}/kg.\n${listingLine(cheap)}`);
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
      return `• ${w.name} — ${w.city}${w.address ? `, ${w.address}` : ""}: capacity ${(w.capacityKg || 0).toLocaleString()} kg, abhi stored ${storedKg.toLocaleString()} kg, khaali ${freeKg.toLocaleString()} kg, storage rate ${w.ratePerKg > 0 ? `Rs. ${w.ratePerKg}/kg` : "manager ne abhi set nahi kiya"}`;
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
  if (/(meri boli|mera bid|my bid|boli aayi|boli aai|kitni boli|bid ka status|میری بولی)/.test(qFlat) || (me?.role === "farmer" && /(boli|bid|بولی)/.test(qFlat) && !/(lagani|lagana|lagti|lagta|how|kaise|kese|tareeqa)/.test(qFlat))) {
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
    return done(lang === "ur"
      ? `اس وقت ${loaders.length} loader دستیاب ہیں، ہر ایک کا اپنا rate ہے:\n${lines.join("\n")}\n\nLoader منتخب کرنے کے لیے Buyer portal میں Transport & Loaders کھولیں اور Request this Loader دبائیں۔`
      : `${lang === "roman" ? `Is waqt ${loaders.length} loader available hain, har ek ka apna rate hai:` : `There are ${loaders.length} loaders available right now:`}\n${lines.join("\n")}\n\nLoader choose karne ke liye Buyer portal mein Transport & Loaders (Farmer portal mein Loaders) kholein — wahan har loader ka rate dikhta hai, Request this Loader se seedhi request bhejein ya Call Loader se call karein. Checkout par bhi loader choose kar sakte hain.`);
  }

  // 10) Payment ka tareeqa.
  if (!crop && /(payment|paisay|paise|pesa|raqam|jazzcash|easypaisa|ادائیگی|رقم|پیسے)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? "Payment is tarah hoti hai:\n• Buy Now ke waqt aap JazzCash, Easypaisa, Bank Transfer, Card ya Cash on Delivery choose karte hain\n• Aap ki raqam AgriConnect ke paas mehfooz (held) rehti hai — farmer ko foran nahi jati\n• Jab loader fasal pohncha deta hai aur delivery complete ho jati hai, tab hi raqam farmer ko release hoti hai\nApne order ki payment status dekhne ke liye My Orders → View Full Order Details kholein."
      : "Payment works like this:\n• At Buy Now you choose JazzCash, Easypaisa, Bank Transfer, Card or Cash on Delivery\n• Your money stays safely HELD with AgriConnect — it does not go to the farmer straight away\n• Only when the loader delivers the crop and the delivery is complete is the payment RELEASED to the farmer\nTo see your order's payment status, open My Orders → View Full Order Details.");
  }

  // 11) Mandi rates — agar ek crop poochha hai to sirf usi ke rates.
  // MANDI RATE SIRF live mandi_rates table se aata hai. User ki
  // apni LISTING price kabhi mandi rate NAHI banti aur kisi sheher
  // ke liye invent NAHI hoti: jis sheher ka rate board par nahi,
  // us ka rate nahi bataya jata. Listing price agar di jaye to
  // sirf "listing price" ke wazeh label ke saath, alag line mein.
  if (/(mandi|bhaao|bhao|منڈی)/.test(qFlat)) {
    if (crop) {
      const mine = mandi.filter((r) => sameCrop(r.crop, crop));
      const ls = listings.filter((l) => sameCrop(l.crop, crop));
      const listingLineOnly = ls.length
        ? (lang === "ur"
            ? `\n\nنوٹ: یہ mandi rate نہیں ہے — AgriConnect پر ${crop} کی listing price اس وقت ${listingPriceLabel(ls)} ہے۔`
            : lang === "roman"
              ? `\n\nNote: ye mandi rate NAHI hai — AgriConnect par ${crop} ki listing price is waqt ${listingPriceLabel(ls)} hai.`
              : `\n\nNote: this is NOT a mandi rate — the listing price of ${crop} on AgriConnect right now is ${listingPriceLabel(ls)}.`)
        : "";
      if (!mine.length) return done(lang === "ur"
        ? `${crop} کا mandi rate اس وقت live mandi board پر موجود نہیں ہے — میں نے ابھی board چیک کیا ہے، اس لیے کسی بھی شہر کا mandi rate میں اندازے سے نہیں بتاؤں گا۔${listingLineOnly}`
        : lang === "roman"
          ? `${crop} ka mandi rate is waqt live mandi board par maujood nahi hai — maine abhi board check kiya hai, is liye kisi bhi sheher ka mandi rate main andazay se nahi bataoon ga.${listingLineOnly}`
          : `There is no mandi rate for ${crop} on the live mandi board right now — I checked the board just now, so I will not guess a mandi rate for any city.${listingLineOnly}`);
      const marketLine = ls.length
        ? (lang === "ur"
            ? `\n\nموازنہ کے لیے (یہ mandi rate نہیں، listing price ہے): AgriConnect Marketplace پر ${crop} اس وقت ${listingPriceLabel(ls)} میں مل رہی ہے۔`
            : lang === "roman"
              ? `\n\nCompare karne ke liye (ye mandi rate nahi, listing price hai): AgriConnect Marketplace par ${crop} is waqt ${listingPriceLabel(ls)} mein mil rahi hai.`
              : `\n\nFor comparison (this is a listing price, not a mandi rate): ${crop} is available on the AgriConnect Marketplace at ${listingPriceLabel(ls)}.`)
        : (lang === "roman" || lang === "ur" ? `\nAlbata ${crop} is waqt AgriConnect Marketplace par sale ke liye list nahi hai.` : `\nNote: ${crop} is not listed for sale on the AgriConnect Marketplace right now.`);
      const rateValues = mine.map((r) => r.ratePerKg);
      const allSameRate = mine.length > 1 && rateValues.every((v) => v === rateValues[0]);
      if (allSameRate) {
        // Board par is fasal ka rate HAR sheher mein EK hi darj hai
        // (purana seed har sheher ke liye ek hi base rate daalta
        // tha — Wheat teeno shehron mein Rs. 34, jo listing price
        // jaisa lagta tha). Ek hi number ko teen "alag" sheher
        // rates ki tarah pesh karna ghalat hai: imaandari se wahi
        // kehna hai ke board par rate same hai. Jab board par har
        // sheher ka apna rate hoga (naya seed / Admin update), to
        // neeche wala rasta khud alag alag sheher rates dikhayega.
        const cityNames = mine.map((r) => r.city).join(", ");
        return done((lang === "ur"
          ? `آج ${crop} کا mandi rate live board پر تینوں شہروں (${cityNames}) میں SAME ہے: Rs. ${rateValues[0]}/kg — board پر ہر شہر کے لیے الگ rate درج نہیں ہے۔`
          : lang === "roman"
            ? `Aaj ${crop} ka mandi rate live mandi board par teeno shehron (${cityNames}) mein SAME hai: Rs. ${rateValues[0]}/kg — board par har sheher ke liye alag rate darj nahi hai.`
            : `Today's mandi rate for ${crop} is the SAME in all the cities on the live board (${cityNames}): Rs. ${rateValues[0]}/kg — the board does not list a separate rate per city.`) + marketLine);
      }
      return done(`${lang === "roman" || lang === "ur" ? `Aaj ${crop} ka mandi rate (live mandi board se) ye hai:` : `Today's mandi rate for ${crop} (from the live mandi board):`}\n${mine.map((r) => `• ${r.city}: Rs. ${r.ratePerKg}/kg`).join("\n")}${marketLine}`);
    }
    if (!mandi.length) return done("Abhi mandi rates available nahi hain — board khaali hai.");
    const byCrop = new Map();
    for (const r of mandi) { const a = byCrop.get(r.crop) || []; a.push(r); byCrop.set(r.crop, a); }
    const lines = [...byCrop.entries()].map(([c, rs]) => {
      const sameRate = rs.length > 1 && rs.every((r) => r.ratePerKg === rs[0].ratePerKg);
      return sameRate
        ? `• ${c}: Rs. ${rs[0].ratePerKg}/kg (${lang === "roman" || lang === "ur" ? "teeno shehron mein same" : "same in all cities"})`
        : `• ${c}: ${rs.map((r) => `${r.city} Rs. ${r.ratePerKg}`).join(", ")}/kg`;
    });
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
    // MASHWARA HAMESHA USER KE APNE ROLE / PORTAL KA HOTA HAI (JWT
    // se mila role): Farmer ko kabhi Buyer portal nahi bheja jata,
    // aur Buyer ko hi "Favourites & Alerts" ka price-alert mashwara
    // milta hai kyunke wo sirf Buyer portal mein hai.
    const myRole = me?.role || session?.role || "";
    const guide = myRole === "farmer"
      ? (lang === "ur"
          ? `اپنی فصل بیچنے کے لیے ان rates سے موازنہ کر کے اپنے Farmer portal میں "Add New Crop" سے لسٹنگ لگائیں۔`
          : lang === "roman"
            ? `Apni fasal bechne ke liye in rates se muqabla karke apne Farmer portal mein "Add New Crop" se listing lagayein.`
            : `To sell your own crop, compare with these rates and list it from "Add New Crop" in your Farmer portal.`)
      : (lang === "ur"
          ? `خریدنے کے لیے: Marketplace کھولیں، "${canonical}" تلاش کریں، پھر لسٹنگ پر Buy Now دبائیں — یا وہیں اپنی بولی (bid) لگا دیں۔`
          : lang === "roman"
            ? `Khareedne ke liye: Marketplace kholein, "${canonical}" search karein, phir listing par Buy Now dabayein — ya wahan apni boli (bid) laga dein.`
            : `To buy it: open the Marketplace, search "${canonical}", then tap Buy Now on the listing — or place your bid there.`);
    if (!all.length) {
      const whName = storedOfCrop[0]?.warehouse?.name || "warehouse";
      const storedNote = storedKg > 0
        ? (lang === "ur"
            ? `\nالبتہ ${storedKg.toLocaleString()} کلو ${canonical} ${whName} میں پڑی ہے، لیکن ابھی وہ فروخت کے لیے لسٹ نہیں ہے۔`
            : lang === "roman"
              ? `\nAlbata ${storedKg.toLocaleString()} kg ${canonical} ${whName} mein pari hai, lekin abhi wo sale ke liye list nahi hai.`
              : `\nNote: ${storedKg.toLocaleString()} kg of ${canonical} is stored at ${whName}, but it is not listed for sale right now.`)
        : "";
      const head = lang === "ur"
        ? `${canonical} اس وقت AgriConnect پر فروخت کے لیے موجود نہیں ہے — میں نے ابھی live stock چیک کیا ہے، اس کی کوئی لسٹنگ نہیں ہے۔`
        : lang === "roman"
          ? `${canonical} is waqt AgriConnect par sale ke liye available NAHI hai — maine abhi live stock check kiya hai, is ki koi listing nahi hai.`
          : `${canonical} is NOT available for sale on AgriConnect right now — I checked the live stock just now and there is no ${canonical} listing.`;
      const advice = myRole === "farmer"
        ? (lang === "ur"
            ? `آپ Farmer ہیں — اگر آپ کے پاس ${canonical} ہے تو اپنے Farmer portal میں "Add New Crop" سے خود لسٹ کر دیں؛ buyers اسے فوراً دیکھ سکیں گے۔ یا یہیں آج کا ${canonical} کا mandi rate پوچھ لیں۔`
            : lang === "roman"
              ? `Aap Farmer hain — agar aap ke paas ${canonical} hai to apne Farmer portal mein "Add New Crop" se khud list kar dein; buyers use foran dekh sakenge. Ya yahin aaj ka ${canonical} ka mandi rate pooch lein.`
              : `You are a Farmer — if you have ${canonical}, list it yourself from "Add New Crop" in your Farmer portal and buyers will see it right away. Or ask me for today's mandi rate for ${canonical} here.`)
        : myRole === "buyer"
          ? (lang === "ur"
              ? `آپ یہ کر سکتے ہیں: اپنے Buyer portal میں "Favourites & Alerts" کھول کر ${canonical} کا price alert لگا دیں — جیسے ہی کوئی کسان ${canonical} لسٹ کرے گا، آپ کو اطلاع مل جائے گی۔`
              : lang === "roman"
                ? `Aap ye kar sakte hain: apne Buyer portal mein "Favourites & Alerts" khol kar ${canonical} ka price alert laga dein — jaise hi koi farmer ${canonical} list karega, aap ko notification mil jayega.`
                : `What you can do: open "Favourites & Alerts" in your Buyer portal and set a price alert for ${canonical} — you will be notified the moment a farmer lists it.`)
          : (lang === "ur"
              ? `جیسے ہی کوئی کسان ${canonical} لسٹ کرے گا، وہ Marketplace میں نظر آئے گی۔`
              : lang === "roman"
                ? `Jaise hi koi farmer ${canonical} list karega, wo Marketplace mein nazar aayegi.`
                : `As soon as a farmer lists ${canonical}, it will appear in the Marketplace.`);
      return done(`${head}${storedNote}\n\n${advice}`);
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

  // 14B) Warehouse booking ka tareeqa — "booking kaise karun" ka
  // jawab stock ki list nahi, booking ke steps hain.
  if (!knowledgeAsk && /(booking|book kar|book karna|store kar|storage)/.test(qFlat)
    && /(kaise|how|tareeqa|tariqa|karun|karoon|karna hai|chahiye)/.test(qFlat)
    && /(warehouse|godam|godaam|storage|booking)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? "Warehouse booking is tarah hoti hai:\n1. Farmer portal mein Warehouse Booking kholein — saare warehouses naam, city, khaali jagah (free space) aur storage rate ke saath dikhte hain\n2. Book a Warehouse form mein warehouse choose karein, apni crop aur quantity (kg) likhein, From/To dates dein\n3. Send Booking Request dabayein — booking usi Warehouse Manager ke Incoming Bookings mein pohanch jati hai\n4. Manager Approve kare to crop warehouse stock mein add ho jati hai aur aap ko My Bookings mein Approved status dikhta hai\nKonsa warehouse book karna hai? Naam ya city likhein, main us ki khaali jagah aur rate bata deta hoon."
      : "Warehouse booking works like this:\n1. In the Farmer portal, open Warehouse Booking — every warehouse shows with its city, free space and storage rate\n2. In the Book a Warehouse form, choose the warehouse, your crop and quantity (kg), and the From/To dates\n3. Tap Send Booking Request — the booking reaches that Warehouse Manager's Incoming Bookings\n4. When the manager approves, the crop is added to the warehouse stock and you see Approved under My Bookings\nWhich warehouse do you want to book? Write its name or city and I will tell you its free space and rate.");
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
    return done(`Is waqt ${urgent.length} Urgent Sale(s) live hain:\n${urgent.slice(0, 6).map((l) => `${listingLine(l)}${autoAcceptNote(l)}`).join("\n")}\n\nYe faslein jaldi bik rahi hain — Marketplace mein Urgent wali listing khol kar foran Buy Now kar dein.`);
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
  if (!knowledgeAsk && /(full report|stock report|sab kuch|sara stock|saara stock|sari faslein|poora stock|pura stock|kya kya hai|kya kya available|everything|all stock|total stock|kaun kaun si faslein|kon kon si faslein|kaun si faslein hain|faslein hain aur)/.test(qFlat)) {
    const byCrop = new Map();
    for (const l of listings) { const c = byCrop.get(l.crop) || { kg: 0, n: 0, min: l.pricePerKg, max: l.pricePerKg }; c.kg += l.quantityKg; c.n += 1; c.min = Math.min(c.min, l.pricePerKg); c.max = Math.max(c.max, l.pricePerKg); byCrop.set(l.crop, c); }
    const lines = [...byCrop.entries()].map(([c, t]) => `• ${c}: ${t.kg.toLocaleString()} kg in ${t.n} listing(s), ${t.min === t.max ? `Rs. ${t.min}/kg` : `Rs. ${t.min}–${t.max}/kg`}`);
    const notListed = STATIC_KNOWN_CROPS.filter((c) => !listings.some((l) => sameCrop(l.crop, c)));
    const notLine = notListed.length
      ? (lang === "ur" ? `\n\nیہ عام فصلیں اس وقت listed نہیں ہیں (available نہیں): ${notListed.join("، ")}۔`
        : lang === "roman" ? `\n\nYe aam faslein is waqt listed nahi hain (available nahi): ${notListed.join(", ")}.`
        : `\n\nThese common crops are NOT listed right now (not available): ${notListed.join(", ")}.`)
      : "";
    if (!lines.length) return done((lang === "roman" ? "Is waqt live stock khaali hai — Marketplace par koi fasal listed nahi hai." : "Live stock is empty right now — no crop is listed in the Marketplace.") + notLine);
    return done(`${lang === "roman" ? "Abhi available faslein ye hain" : lang === "ur" ? "ابھی available فصلیں یہ ہیں" : "Crops available right now"} — total ${listings.reduce((s, l) => s + l.quantityKg, 0).toLocaleString()} kg Marketplace par:\n${lines.join("\n")}${notLine}`);
  }

  // 17) How-to: bid lagana / order karna / ye app kya hai.
  if (/(bid|boli|بولی)/.test(qFlat)) {
    return done(lang === "ur"
      ? "بولی اس طرح لگتی ہے:\n1. Marketplace میں فصل کی listing کھولیں\n2. \"Place Bid\" میں اپنی قیمت فی kg لکھ کر بولی بھیج دیں\n3. Farmer آپ کی بولی Live Bids میں دیکھے گا — accept کرے تو order بن جائے گا اور آپ کو notification ملے گی\n4. پھر My Orders میں جا کر address لکھیں اور loader منتخب کریں\nکس فصل پر بولی لگانی ہے؟ نام لکھیں، میں اس کی current price بتا دیتا ہوں۔"
      : lang === "roman"
        ? "Boli (bid) is tarah lagti hai:\n1. Marketplace mein fasal ki listing kholein\n2. \"Place Bid\" mein apni per-kg price likhein aur bid bhej dein\n3. Farmer aap ki boli dekhega — accept kare to order khud ban jayega aur aap ko notification milegi\n4. Phir My Orders mein ja kar address aur loader choose karein\nKis fasal par boli lagani hai? Naam likhein, main us ki current price bata deta hoon."
        : "Bidding works like this:\n1. Open the crop's listing in the Marketplace\n2. In \"Place Bid\", write your price per kg and send the bid\n3. The farmer sees your bid — if he accepts, the order is created and you get a notification\n4. Then go to My Orders to add your address and choose a loader\nWhich crop do you want to bid on? Write its name and I will tell you its current price.");
  }
  if (/(order kaise|order karna|khareed|buy kaise|kaise khareed|kaise order|خرید|آرڈر کیسے)/.test(qFlat)) {
    return done(lang === "roman" || lang === "ur"
      ? "Order is tarah hota hai:\n1. Marketplace kholein aur fasal search karein\n2. Listing khol kar Buy Now dabayein — ya apni price ki boli (bid) laga dein\n3. Payment method choose karein — raqam delivery tak AgriConnect ke paas mehfooz rehti hai\n4. My Orders → View Full Order Details mein apna poora address likhein aur loader choose karein\n5. Loader fasal utha kar aap ke darwaze tak pohnchayega\nKis fasal ka order karna hai? Naam likhein, main us ki live quantity aur price bata deta hoon."
      : "Ordering works like this:\n1. Open the Marketplace and search the crop\n2. Open the listing and tap Buy Now — or place your own bid\n3. Choose a payment method — the money stays safely held with AgriConnect until delivery\n4. In My Orders → View Full Order Details, write your full address and choose a loader\n5. The loader picks the crop up and delivers it to your door\nWhich crop do you want to order? Write its name and I will tell you its live quantity and price.");
  }
  if (/(kya kar sakte|kya kar sakti|kya kya kar|tum kya kar|aap kya kar|kya hai ye|ye kya hai|ye app|yeh app|madad|help|مدد)/.test(qFlat)) {
    return done("Main AgriConnect ka AI Assistant hoon. Aap mujh se ye pooch sakte hain:\n• Kisi bhi fasal ke baare mein — \"Gandum kitni hai?\" — main live stock dekh kar quantity, price, freshness aur jagah bataoon ga\n• Aaj ka mandi rate — kisi bhi fasal ka, sheher ke hisaab se\n• Warehouse mein kya para hai\n• Mausam ki advisory\n• Urgent Sale ya sab se sasti fasal\n• Loader ke rates aur vehicles\n• Aap ke apne order ya boli ki halat (login ke baad)\n• Ya koi bhi aam sawal ya baat — main aap ka message parh kar usi ka jawab doon ga");
  }

  // 18) Aam sawal / aam sentence — USI ka jawab. Koi external AI
  // API nahi hai aur na chahiye: saari samajh isi file ki local
  // logic hai — intent pehchan, zabaan pehchan, history, live data.
  // (a) Maths.
  const arith = tryArithmetic(message);
  if (arith) {
    return done(lang === "roman" || lang === "ur" ? `${arith.expr} = ${arith.value}` : `${arith.expr} = ${arith.value}`);
  }
  // (b) Mashhoor aam maloomat.
  for (const entry of GENERAL_FACTS) {
    if (entry[0].test(qFlat)) return done(generalFactReply(entry, lang));
  }
  // (c) Aam ilm jo HISSA 1 se kisi wajah se reh gaya ho.
  if (/(artificial intelligence|مصنوعی ذہانت)/.test(qFlat)) return done(aiDefinitionReply(lang));
  if (/(javascript|java script)/.test(qFlat)) return done(jsDefinitionReply(lang));
  if (/(farming|kheti|زراعت|کھیتی)/.test(qFlat)) return done(farmingReply(lang));
  if (/(production|paidawar|پیداوار)/.test(qFlat) && /(improve|behtar|بہتر)/.test(qFlat)) return done(improveProductionReply(lang));
  // (d) Joke ki farmaish.
  if (/(joke|lateefa|latifa|hansi|funny|مزاح|لطیفہ)/.test(qFlat)) {
    return done(JOKES[message.length % JOKES.length]);
  }
  // (e) Follow-up jo sirf history se samajh aaye aur upar kahin na
  // gaya ho: pichli fasal ki price poochhi gayi hai to wo live data
  // se yahin jawab pati hai.
  if (!crop && followUpNow && history.length && /(price|rate|qeemat|قیمت)/.test(qFlat)) {
    const histCrop = cropFromHistory(history, knownCrops);
    if (histCrop) {
      const ls = listings.filter((l) => sameCrop(l.crop, histCrop));
      if (!ls.length) return done(lang === "roman" || lang === "ur"
        ? `${histCrop} is waqt AgriConnect par listed nahi hai — maine abhi live stock check kiya hai, is liye is ki koi live price maujood nahi.`
        : `${histCrop} is not listed on AgriConnect right now — I checked the live stock just now, so there is no live price for it.`);
      const totalKg = ls.reduce((s, l) => s + l.quantityKg, 0);
      return done(lang === "roman" || lang === "ur"
        ? `${histCrop} ki live price ye hai — kul ${totalKg.toLocaleString()} kg available hai:\n${ls.slice(0, 5).map(listingLine).join("\n")}`
        : `The live price of ${histCrop} — ${totalKg.toLocaleString()} kg available in total:\n${ls.slice(0, 5).map(listingLine).join("\n")}`);
    }
  }
  // (f) Wazeh na honay wala message: alfaz pehchane hi na jayein
  // (gibberish) ya sawal aadha ho — jawab invent NAHI hota, tameez
  // se wazahat maangi jati hai, user ki apni zabaan mein.
  const ws = words(message);
  const fillerOnly = new Set(["hmm", "hm", "umm", "um", "uh", "huh", "test", "testing", "check", "mic"]);
  if (ws.length === 0 || (ws.length <= 3 && ws.every((w) => fillerOnly.has(w)))) {
    return done(vagueReply(lang));
  }
  const COMMON_WORDS = new Set([
    "the", "a", "an", "is", "are", "was", "were", "what", "why", "when", "where", "which", "who", "how", "can", "could", "would", "should", "do", "does", "did", "i", "you", "we", "they", "he", "she", "it", "this", "that", "my", "your", "our", "me", "him", "her", "us", "them", "please", "tell", "give", "show", "want", "need", "like", "know", "about", "for", "to", "of", "in", "on", "at", "and", "or", "but", "if", "so", "very", "much", "many", "more", "good", "best", "help", "thanks", "thank", "hello", "hi", "yes", "no", "ok",
    "kya", "hai", "hain", "ka", "ki", "ke", "mein", "se", "ko", "ne", "aur", "ye", "wo", "mera", "meri", "aap", "tum", "mujhe", "batao", "karo", "karna", "chahiye", "nahi", "kab", "kahan", "kaise", "kyun", "kaun", "kitna", "kitne", "acha", "theek",
  ]);
  const latinWs = ws.filter((w) => /^[a-z]+$/.test(w));
  const gibberish = latinWs.length >= 2 && latinWs.every((w) => !COMMON_WORDS.has(w) && !ROMAN_URDU_WORDS.has(w) && !FUZZY_STOP.has(w));
  const looksLikeQuestion = message.includes("?") || /^(kya|kitn|kahan|kab|kyun|kiun|kaise|kaun|kon|what|why|when|where|which|who|how|is|are|do|does|can|could|would|should|batao|bata)\b/i.test(message.trim());
  // BANNED templates yahan se khatam hain: na echo-deflection
  // ("You said X — which part shall I go into…"), na "X ke baare
  // mein pakki maloomat maujood nahi" — ye dono samajh aane wali
  // baat ("assalamualaikum", "ap kia h") par bhi chal jate thay
  // jab Gemini quota (429/503) par fail hota tha. Ab: asal
  // gibberish par tameez se wazahat, samajh aane wale sawal par
  // imaandar jawab ke is lamhe tafseel nahi de pa raha + live
  // data wali cheezon ki dawat, aur aam baat par fitri tasdeeq.
  if (gibberish) {
    return done(lang === "ur"
      ? "یہ الفاظ مجھے واضح نہیں ہوئے — آپ کس بارے میں بات کر رہے ہیں؟ تھوڑا سا اور بتا دیں، میں اسی پر جواب دوں گا۔"
      : lang === "roman"
        ? "Ye alfaz mujhe wazeh nahi hue — aap kis baare mein baat kar rahe hain? Thora sa aur bata dein, main usi par jawab doon ga."
        : "Those words did not come through clearly to me — what are you talking about? Tell me a little more and I will answer on that.");
  }
  if (looksLikeQuestion) {
    return done(lang === "ur"
      ? "اس سوال کی تفصیل میں اس لمحے نہیں دے پا رہا، اور اندازے سے غلط بات بھی نہیں کہنا چاہتا۔ AgriConnect کی فصلوں، قیمتوں، mandi rates، warehouse، loader، اپنے order یا اس project کے بارے میں پوچھیں تو live data سے فوراً جواب دوں گا — یا یہی سوال تھوڑا اور واضح کر دیں، میں پھر کوشش کرتا ہوں۔"
      : lang === "roman"
        ? "Is sawal ki tafseel main is lamhe nahi de pa raha, aur andazay se ghalat baat bhi nahi kehna chahta. AgriConnect ki faslon, prices, mandi rates, warehouse, loader, apne order ya is project ke baare mein poochein to live data se foran jawab doon ga — ya yehi sawal thora aur wazeh kar dein, main phir koshish karta hoon."
        : "I cannot give you the detail on that question at this moment, and I do not want to guess and mislead you. Ask me about AgriConnect's crops, prices, mandi rates, warehouses, loaders, your orders or this project and I will answer right away from the live data — or put this question a little differently and I will try again.");
  }
  return done(lang === "ur"
    ? "سمجھ گیا، آپ کی بات سن لی ہے۔ اس پر میں ابھی تفصیل سے جواب نہیں دے پا رہا — لیکن AgriConnect کی کسی فصل، قیمت، order، loader یا warehouse کے بارے میں کچھ پوچھنا ہو تو بول دیں، live data سے جواب دوں گا۔"
    : lang === "roman"
      ? "Samajh gaya, aap ki baat sun li hai. Is par main abhi tafseel se jawab nahi de pa raha — lekin AgriConnect ki kisi fasal, price, order, loader ya warehouse ke baare mein kuch poochna ho to bol dein, live data se jawab doon ga."
      : "Got it, I hear you. I cannot go into detail on that just now — but if you want to ask about a crop, a price, an order, a loader or a warehouse on AgriConnect, just say so and I will answer from the live data.");
  } catch {
    // Live-data wale hisse mein koi bhi exception aaye — jawab phir bhi
    // JSON mein, ISI message ke baare mein aata hai. Kabhi 500 nahi,
    // kabhi generic network error nahi.
    return done(lang === "roman" || lang === "ur"
      ? "Maaf kijiye, is lamhe live data se jawab nahi ban saka. Thodi dair mein dobara koshish karein — salaam, pehchan, maths ya aam baat ho to wo main baghair data ke bhi foran bata deta hoon."
      : "Sorry, I could not build the answer from live data just now. Please try again in a little while — a greeting, who you are, maths or general talk I can answer right away without any data.");
  }
}
