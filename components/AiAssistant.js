"use client";
// AI Assistant — ORIGINAL preview wala premium dedicated chat:
// deep-green gradient header (gold spark avatar, LIVE pill, audience
// subtitle), white bordered assistant bubbles, green-gradient user
// bubbles, suggestion chips, typing dots, aur pill composer (mic +
// round send button). Har sawal /api/ai/assistant ko jata hai jo LIVE
// Atlas data padh kar sirf usi sawal ka jawab deta hai — "aap kaun
// hain?" par assistant ki pehchan, "main kaun hoon?" par user ki
// apni pehchan. Voice input: pehle getUserMedia se asal Allow prompt,
// phir recognition; sentence mukammal ho to khud send ho jata hai.
import { useEffect, useRef, useState } from "react";
import { NavIcon } from "./PortalShell";

const CHIPS = {
  buyer: [
    "Assalam o Alaikum",
    "Main kaun hoon?",
    "How much wheat is in stock?",
    "Aaj wheat ka mandi rate kya hai?",
    "Warehouse mein kya para hai?",
    "Loader ka rate kya hai?",
    "Mera order kahan hai?",
    "What is on Urgent Sale right now?",
    "Which crop is the cheapest?",
  ],
  farmer: [
    "Assalam o Alaikum",
    "Main kaun hoon?",
    "Meri boli kitni aayi?",
    "Meri kamai kitni hai?",
    "Mera order kahan hai?",
    "Aaj wheat ka mandi rate kya hai?",
    "Warehouse mein kya para hai?",
    "Loader ka rate kya hai?",
    "How much wheat is in stock?",
  ],
};

const WELCOME = {
  farmer:
    "Assalam-o-Alaikum! Main aap ka AI Assistant hoon — aap ke farm business ke liye. Boli, kamai, order, mandi rate ya warehouse ki halat, jo bhi zehen mein hai bol dein — main live data dekh kar usi ka jawab deta hoon.",
  buyer:
    "Assalam-o-Alaikum! I am your AI Assistant. Talk to me about a crop, your order, or anything at all — for crops I check the live stock first: whether it is available, how much, the price, and where it is.",
};

const SUBTITLE = {
  farmer: "Aap ke farm business ke liye — live data se jawab",
  buyer: "Live stock, mandi rates & your orders",
};

// Chat bubble raw plain text hai — server markdown saaf karke
// bhejta hai, lekin yahan bhi **bold** / # heading / `code` utar
// jata hai taake sitare kabhi screen par nazar na aayein, chahe
// jawab purane server ya local fallback se aaya ho.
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

export default function AiAssistant({ audience = "buyer" }) {
  const farmer = audience === "farmer";
  const [msgs, setMsgs] = useState([
    { from: "ai", text: WELCOME[audience] || WELCOME.buyer },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [asking, setAsking] = useState(false);
  // Chipki hui zabaan (ur / en / roman): placeholder bhi usi
  // zabaan mein dikhta hai — Urdu mode mein "اپنا سوال اردو میں
  // لکھیں…" — taake user ko wazeh ho ke mode lag gaya hai.
  const [langMode, setLangMode] = useState("");
  useEffect(() => {
    try { setLangMode(localStorage.getItem("agc-ai-lang") || ""); } catch { /* ignore */ }
  }, []);
  const scrollRef = useRef(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, busy]);

  // Agar server se jawab kisi wajah se na aaye (function error, ghalat
  // JSON, connection drop) to bhi user ko kabhi ek generic network error
  // NAHI dikhta: ye LOCAL fallback user ke APNE message ko parh kar usi
  // ka jawab deta hai — salaam ka salaam se, "etc" ka "etc" ke baare
  // mein, pehchan ka pehchan se, capital ka Islamabad se — aur baqi
  // sawalon par user ka apna message quote karke usi ke baare mein
  // poochta hai. (Server wala route ab khud bhi hamesha JSON jawab deta
  // hai; ye sirf aakhri hifazat hai.)
  function localFallback(q) {
    const t = q.toLowerCase().trim();
    // BANNED deflection yahan bhi nahi (generic write-your-question):
    // kya poochna hai" kabhi jawab nahi banta. Announcement/filler par
    // makhsoos, fitri baat — topic ki taraf ishara karke.
    if (/(roman( urdu)? (mein|me|mai) (baat|bat|bolo|jawab))/.test(t)) {
      return "Theek hai! Ab se main aap se Roman Urdu mein hi baat karoon ga. Batayein, aaj kis baare mein baat karein?";
    }
    if (/(urdu (mein|me|mai) (baat|bat|bolo|jawab|likho)|urdu (script|language) (mein|me|mai)|talk in urdu|speak( in)? urdu|اردو میں بات|اردو میں بولو)/.test(t)) {
      return "ٹھیک ہے! اب سے میں آپ سے اردو میں ہی بات کروں گا۔ جو پوچھنا ہو، بس لکھ دیں — میں اسی کا جواب دوں گا۔";
    }
    if (/(english (mein|me|mai) (baat|bat|bolo|jawab)|speak( in)? english|talk in english)/.test(t)) {
      return "Alright! From now on I will speak with you in English. Ask me anything.";
    }
    if (/(mera (aik|ek) sawal|aik sawal|ek sawal|i have a question|one question)/.test(t) && !/(kitna|kitne|kitni|kahan|kab|price|rate|chahiye|stock|order)/.test(t)) {
      return "Ji zaroor, main sun raha hoon — kis baare mein hai aap ka sawal? Fasal, order, ya koi aur baat?";
    }
    const vagueWords = new Set(["hmm", "hm", "hmmm", "umm", "um", "uh", "huh", "gg", "blk", "or", "aur", "btaye", "bataein", "bataiye", "boliye", "bolo", "what"]);
    const vws = t.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
    if (vws.length > 0 && vws.length <= 3 && vws.every((w) => vagueWords.has(w))) {
      return "Hmm, main yahin hoon — pichli baat par aur bataoon ya koi nayi baat hai zehen mein?";
    }
    if (/^(assalam|salam|salaam|aoa)\b/.test(t)) {
      return "Walaikum Salam! Main aap ki kya madad kar sakta hoon?";
    }
    if (/^(hello|hi|hey)\b/.test(t)) {
      return "Hello! How can I help you?";
    }
    if (/^etc\.?$/.test(t) || t === "وغیرہ") {
      return '"etc" matlab "aur isi tarah ki baqi cheezein" — aap kin cheezon ki taraf ishara kar rahe hain: faslein, rates, loaders, ya warehouses?';
    }
    if (/(aap kaun|tum kaun|who are you|what are you|aap ka naam|tumhara naam)/.test(t) || /^(ap|aap|tum) (kia|kya|kaun|kon)( h| hai| hain| ho)?[?!.]*$/.test(t)) {
      return "Main AgriConnect ka AI Assistant hoon. Mera kaam hai aap ka message parh kar usi ka jawab dena — live stock se kisi fasal ki quantity, price, freshness aur jagah, loader ke rates, aap ke order ki halat, ya koi bhi sawal jo aap poochein.";
    }
    if (/(capital of pakistan|pakistan (ka|ki) capital|pakistan ka darul)/.test(t)) {
      return "Pakistan ka capital Islamabad hai.";
    }
    if (/(main kaun|mera naam|who am i)/.test(t)) {
      return "Aap ke is sawal ka jawab aap ke AgriConnect account se aata hai. Agar aap login hain to apne portal ke AI Assistant se yehi poochein — wahan main aap ka naam, role aur sheher aap ke account se bata doon ga.";
    }
    if (/(artificial intelligence|مصنوعی ذہانت)/.test(t)) {
      return "Artificial Intelligence (AI) wo technology hai jis mein computer aur machines insaan ki tarah sochna, seekhna aur faislay karna seekh jati hain — jaise awaz pehchanna, zabaan samajhna aur tasveerein pehchanna.";
    }
    if (/(javascript|java script)/.test(t)) {
      return "JavaScript aik programming language hai jo websites ko interactive banane ke liye use hoti hai. HTML se page ka structure banta hai, CSS se khoobsurti, aur JavaScript se us mein harkat aati hai — jaise button dabane par kuch hona ya baghair reload ke nayi maloomat aana.";
    }
    if (/(farming|kheti|زراعت|کھیتی)/.test(t)) {
      return "Farming (kheti baari) ka matlab hai faslein ugana aur maveshi paalna taake khoraak aur khaam maal mile. Is mein zameen ki tayyari, beej bona, pani dena, khaad daalna, keeron se hifazat aur fasal kaatna shamil hai. Pakistan mein Wheat, Rice, Corn, Cotton aur Sugarcane bari faslein hain.";
    }
    if (/(how can i sell|how to sell|sell my|bechna|فروخت|بیچنا)/.test(t)) {
      return "Apni fasal bechne ka tareeqa: Farmer portal mein \"Add New Crop\" se fasal ka naam, quantity, price per kg aur sheher likh kar listing publish karein — buyers Buy Now karenge ya boli lagayenge, aur aap \"Live Bids\" mein boli accept ya reject kar sakte hain. Jaldi bikne wali fasal ke liye Urgent Sale lagayein.";
    }
    if (/(how can i purchase|how to purchase|how can i buy|how to buy|khareedna|خریدنا)/.test(t)) {
      return "Khareedne ka tareeqa: Marketplace mein fasal search karein, listing khol kar quantity, price aur freshness dekhein, phir \"Buy Now\" dabayein ya apni boli laga dein. Payment delivery tak AgriConnect ke paas mehfooz rehti hai, aur \"My Orders\" mein address likh kar loader choose karne par fasal aap tak pohnch jati hai.";
    }
    if (/(agriconnect|ye project|is project|ye system).*(kya|kis liye|maqsad|features|kaise kaam)/.test(t)) {
      return "AgriConnect aik Agriculture Management System hai jo farmer ko seedha buyer se jorta hai — middleman ke baghair. Farmer fasal list karta hai, buyer Buy Now ya boli lagata hai, payment delivery tak mehfooz (escrow) rehti hai, loader fasal pohnchata hai aur warehouse mein storage bhi hota hai. Farmer, Buyer, Loader, Warehouse Manager aur Admin portals hain.";
    }
    if (/(react|next\.js|nextjs|backend|mongodb|node\.js)/.test(t)) {
      return "Ye project Next.js (JavaScript) mein bana hai — frontend React components se, backend API routes bhi Next.js mein, database MongoDB Atlas aur hosting Vercel par hai.";
    }
    if (/(register|sign up|account banana)/.test(t)) {
      return "Register karne ke liye Sign Up dabayein, apna role choose karein (Farmer, Buyer, Loader ya Warehouse Manager), naam, email, phone, sheher aur password likh kar submit karein — phir usi email/password se login karein.";
    }
    if (/(login kaise|log in kaise)/.test(t)) {
      return "Login page par apna role choose karein, register wala email aur password likhein aur Login dabayein — aap seedha apne portal mein pohnch jayenge.";
    }
    if (/(escrow|payment kaise|jazzcash|easypaisa|cash on delivery)/.test(t)) {
      return "Payment escrow model par hai: buyer JazzCash, Easypaisa, Bank Transfer, Card ya Cash on Delivery choose karta hai, raqam delivery tak AgriConnect ke paas mehfooz (held) rehti hai, delivery confirm honay par farmer ko release hoti hai, warna buyer ko refund.";
    }
    if (/(urgent sale|auto accept|auto-accept)/.test(t)) {
      return "Urgent Sale kharab hoti ya jaldi bikne wali fasal ke liye hai: farmer listing Urgent mark karke auto-accept price set kar sakta hai — us price par ya zyada ki boli aaye to order khud ban jata hai.";
    }
    if (/(how are you|kya haal|kaise ho|کیسے ہو)/.test(t)) {
      return "Main bilkul theek hoon, shukria! Aap batayein, main aap ki kya madad karoon?";
    }
    // Aakhri fallback: na echo-deflection ("Aap ne X kaha — kis
    // cheez ki tafseel chahiye"), na generic template — imaandar,
    // fitri jawab.
    return "Samajh gaya, aap ki baat sun li hai. Is lamhe server se live jawab nahi aa saka, is liye main andazay se number nahi doon ga — AgriConnect ki kisi fasal, price, order, loader ya warehouse ke baare mein poochna ho to bol dein, main jawab doon ga.";
  }

  function newConversation() {
    if (busy) return;
    setMsgs([{ from: "ai", text: WELCOME[audience] || WELCOME.buyer }]);
    setInput("");
  }

  async function send(text) {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    setInput("");
    // Conversation memory: pichli baat-cheet (aakhri 10 messages)
    // har naye message ke saath server ko jati hai, taake follow-up
    // sawal ("What about its price?") pichli fasal se samajh aaye.
    // History sirf isi chat ki hai — koi aur user ka data nahi.
    const history = msgs
      .slice(-10)
      .map((m) => ({ role: m.from === "me" ? "user" : "assistant", content: m.text }))
      .filter((m) => m.content && m.content.trim());
    setMsgs((m) => [...m, { from: "me", text: q }]);
    setBusy(true);
    // Urdu mode chipakta hai: "mujhse Urdu mein baat karo" kehne par
    // pasandeeda zabaan mehfooz ho jati hai aur har agle message ke
    // saath server ko jati hai, jab tak user English/Roman na kahe.
    let preferredLang = "";
    try {
      // Zabaan switch chipakta hai — Urdu script, English ya Roman
      // Urdu, jo user kahe wahi mode har agle message ke saath
      // server ko jata hai, jab tak user khud dobara switch na kare.
      // Roman pehle check hota hai: "roman urdu mein baat karo" mein
      // "urdu mein baat" bhi hai, warna ulta Urdu script mode lag jata.
      if (/(roman( urdu)? (mein|me|mai|main) (baat|bat|bolo|bol|jawab|likho)|speak in roman|talk in roman|reply in roman|switch to roman|roman urdu please)/i.test(q)) {
        localStorage.setItem("agc-ai-lang", "roman");
      } else if (/(ab english|english (mein|me|mai|main) (baat|bat|bolo|bol|jawab|likho)|speak( in)? english|talk in english|reply in english|switch to english|english please)/i.test(q)) {
        localStorage.setItem("agc-ai-lang", "en");
      } else if (/(urdu (mein|me|mai|main) (baat|bat|jawab|bolo|bol|likho|likhein)|urdu (script|language|zaban) (mein|me|mai)|mujhse urdu|mujh se urdu|urdu mein hi (baat|bolo|jawab|likho)|ab urdu (mein|me|mai)|sirf urdu (mein|me|mai|bolo|baat)|talk in urdu|speak( in)? urdu|reply in urdu|switch to urdu|urdu please|اردو میں بات|اردو میں جواب|اردو میں بولو|اردو میں لکھو)/i.test(q)) {
        localStorage.setItem("agc-ai-lang", "ur");
      }
      preferredLang = localStorage.getItem("agc-ai-lang") || "";
      setLangMode(preferredLang);
    } catch { preferredLang = ""; }
    try {
      const r = await fetch("/api/ai/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: q, preferredLang, history }) });
      const raw = await r.text();
      let d = null;
      try { d = JSON.parse(raw); } catch { d = null; }
      const reply = d && typeof d.reply === "string" && d.reply.trim() ? stripMarkdown(d.reply) : null;
      setMsgs((m) => [...m, { from: "ai", text: reply || stripMarkdown(localFallback(q)) }]);
    } catch {
      setMsgs((m) => [...m, { from: "ai", text: stripMarkdown(localFallback(q)) }]);
    }
    setBusy(false);
  }

  function mic() {
    if (listening || asking) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setMsgs((m) => [...m, { from: "ai", text: "Is browser mein voice supported nahi hai — Chrome use karein, ya sawal likh kar bhejein." }]);
      return;
    }
    if (document.permissionsPolicy && !document.permissionsPolicy.allowsFeature("microphone")) {
      setMsgs((m) => [...m, { from: "ai", text: "Is window mein microphone share nahi ho raha. Page ko Chrome mein kholein, ya phone Settings → Apps → Browser → Permissions → Microphone → Allow karein." }]);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsgs((m) => [...m, { from: "ai", text: "Is window mein microphone available nahi hai — page ko Chrome mein khol kar try karein." }]);
      return;
    }
    setAsking(true);
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((s) => {
        s.getTracks().forEach((t) => t.stop());
        setAsking(false);
        const rec = new SR();
        rec.lang = "ur-PK";
        rec.interimResults = true;
        rec.onresult = (e) => {
          let said = "";
          let isFinal = false;
          for (const r of e.results) { said += r[0].transcript; if (r.isFinal) isFinal = true; }
          if (isFinal) { setListening(false); send(said); }
          else setInput(said);
        };
        rec.onerror = (e) => {
          setListening(false);
          if (e.error === "not-allowed" || e.error === "service-not-allowed") {
            setMsgs((m) => [...m, { from: "ai", text: "Microphone permission blocked hai. Chrome mein lock icon → Site settings → Microphone → Allow karein, ya phone Settings → Apps → Browser → Permissions → Microphone → Allow karein." }]);
          } else if (e.error === "no-speech") {
            setMsgs((m) => [...m, { from: "ai", text: "Koi awaz sunai nahi di — dobara bol kar try karein." }]);
          } else if (e.error === "audio-capture") {
            setMsgs((m) => [...m, { from: "ai", text: "Microphone busy hai ya available nahi — koi aur app mic use kar rahi ho to band kar ke try karein." }]);
          }
        };
        rec.onend = () => setListening(false);
        setListening(true);
        rec.start();
      })
      .catch((err) => {
        setAsking(false);
        const name = err?.name || "";
        const text =
          name === "NotAllowedError"
            ? "Microphone ki permission nahi mili. Dobara mic dabayein aur Allow choose karein — ya Chrome ke lock icon → Site settings → Microphone → Allow karein."
            : name === "NotFoundError"
              ? "Is device par microphone nahi mila."
              : name === "NotReadableError"
                ? "Microphone busy hai — koi aur app use kar rahi hai. Use band kar ke try karein."
                : "Microphone khul nahi saka — dobara try karein.";
        setMsgs((m) => [...m, { from: "ai", text }]);
      });
  }

  const chips = CHIPS[audience] || CHIPS.buyer;
  return (
    <section className="overflow-hidden rounded-3xl border border-[#dce8d2] bg-white shadow-sm" aria-label="AI Assistant chat">
      <header className="flex items-center gap-3 bg-gradient-to-r from-[#14532d] to-[#0b3d20] px-4 py-3.5 text-white">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#f59e0b] to-[#d97706] shadow">
          <NavIcon name="spark" className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex items-center gap-2 font-extrabold">
            AI Assistant
            <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#4ade80]" /> Live
            </span>
          </p>
          <p className="truncate text-xs text-[#bbf7d0]">{SUBTITLE[audience] || SUBTITLE.buyer}</p>
        </div>
        <button
          type="button"
          onClick={newConversation}
          disabled={busy}
          aria-label="New conversation — clear this chat"
          className="shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25 disabled:opacity-60"
        >
          New chat
        </button>
      </header>
      <div ref={scrollRef} className="h-80 space-y-2.5 overflow-y-auto overscroll-contain bg-[#fbfdf8] p-4">
        {msgs.map((m, i) => {
          // Urdu script wala bubble Nastaliq font + RTL direction
          // mein dikhta hai, taake اردو jawab sahi parha jaye.
          const urduText = /[؀-ۿݐ-ݿ]/.test(m.text);
          return (
            <div
              key={i}
              dir="auto"
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm ${urduText ? "font-urdu" : "leading-relaxed"} ${
                m.from === "me"
                  ? "ml-auto rounded-br-md bg-gradient-to-br from-[#16a34a] to-[#14532d] text-white shadow-sm"
                  : "rounded-bl-md border border-[#e3edd8] bg-white text-[#1a2e1a] shadow-[0_1px_2px_rgba(20,40,20,0.05)]"
              }`}
            >
              {m.text}
            </div>
          );
        })}
        {busy && (
          <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-[#e3edd8] bg-white px-3.5 py-3 shadow-sm" style={{ width: "fit-content" }} aria-label="AI is typing">
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#16a34a]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#16a34a]" style={{ animationDelay: "0.15s" }} />
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#16a34a]" style={{ animationDelay: "0.3s" }} />
          </div>
        )}
      </div>
      <div className="ndugu-scroll flex gap-1.5 overflow-x-auto px-4 pb-2 pt-1 sm:flex-wrap sm:overflow-visible">
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => send(c)} className="shrink-0 rounded-full border border-[#dce8d2] px-3 py-1.5 text-xs font-semibold text-[#14532d] transition hover:bg-[#f0fdf4]">
            {c}
          </button>
        ))}
      </div>
      <form className="flex items-center gap-2 border-t border-[#eef3e6] p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <button
          type="button"
          onClick={mic}
          disabled={asking}
          aria-label={listening ? "Listening — tap to stop" : "Voice input"}
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition ${listening ? "border-[#fecaca] bg-[#fee2e2] text-[#b91c1c]" : "border-[#dce8d2] bg-[#f4f8ec] text-[#14532d]"} disabled:opacity-60`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></svg>
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          dir="auto"
          placeholder={asking ? "Asking for microphone permission — choose Allow…" : langMode === "ur" ? "اپنا سوال اردو میں لکھیں…" : langMode === "en" ? "Write your question…" : farmer ? "Apne farm ke baare mein poochein…" : "Apna sawal likhein…"}
          aria-label="Your question"
          className="w-full rounded-full border border-[#dce8d2] bg-white px-4 py-2.5 text-sm"
        />
        <button type="submit" aria-label="Send message" className="btn-premium grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#14532d] text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21.8 12 3.4 3.6l-.01 6.53L14 12 3.39 13.87l.01 6.53Z" /></svg>
        </button>
      </form>
    </section>
  );
}
