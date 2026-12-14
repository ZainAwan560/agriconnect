"use client";
// AI Assistant chat — POORI screen ki WhatsApp-style chat (jaise
// kisi banday se chat ho rahi ho): upar sirf chat header (AgriConnect
// logo avatar, "AI Assistant", online), beech mein messages poori
// screen bhare hue, neeche chipka hua input bar (mic + send). Is
// page par portal ka header, Search menu bar, sidebar aur neeche
// wala AgriConnect footer/logo BILKUL nahi hai (PortalShell chat
// page par sab chhupa deta hai); toggle tak rasai header ke chhote
// menu (⋮) button se hai aur back (←) portal home le jata hai.
// Background bilkul WHITE hai (user ka hukum) — beige/sabz tint
// peeche nahi. Assistant ke safed bubbles border+shadow ke saath,
// user ke halke sabz-tint bubbles gehre text ke saath taake white
// par dono saaf parhe jayein. Bubble ka
// size/font aam mobile chat jaisa — bara nahi. Koi suggestion questions /
// chips NAHI hain — user jo dil chahe khud likhta hai. Koi gradient,
// glow ya robot wala AI look bhi nahi; rang AgriConnect ke apne
// sabz/safed theme ke hain. Chat BILKUL KHALI khulti hai — koi
// ready-made welcome / Assalamualaikum bubble nahi (user ka hukum);
// baat tabhi shuru hoti hai jab user khud pehla message bheje.
// AI chat mein double-tick / read-tick
// system BILKUL NAHI hai (user ka hukum) — bubble ke neeche sirf
// waqt dikhta hai, koi sent/read tick nahi. (Banday-se-banday
// wali Messages chat apni jagah waisi hi hai; ye pabandi sirf
// AI Assistant chat par hai.)
// Har sawal /api/ai/assistant ko jata hai jo LIVE Atlas data padh
// kar sirf usi sawal ka jawab deta hai — "aap kaun hain?" par
// assistant ki pehchan, "main kaun hoon?" par user ki apni pehchan.
// Voice input: pehle getUserMedia se asal Allow prompt, phir
// recognition; sentence mukammal ho to khud send ho jata hai.
import { useEffect, useRef, useState } from "react";
import { LeafLogoMark } from "./LeafLogo";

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
  // AI jawab mein double-tick nishan kabhi screen par na aaye —
  // tick system AI chat se mukammal hata diya gaya hai.
  out = out.replace(/✓{2,}/g, "");
  return out.trim();
}

// Bubble ke neeche chhota sa waqt, jaise aam chat apps mein hota
// hai ("11:42 PM").
function clockTime(ts) {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function AiAssistant() {
  // Khali chat: koi welcome bubble nahi — pehla bubble user ka
  // apna message hota hai, phir assistant jawab deta hai.
  const [msgs, setMsgs] = useState([]);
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
  const inputRef = useRef(null);
  // Naya message / typing dots aate hi chat narmi se sab se neeche
  // scroll ho jati hai, jaise aam chat apps mein hota hai.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs, busy]);
  // Input bar lambi baat par khud barhta hai (zyada se zyada ~4
  // lines), phir andar scroll hota hai — screen kabhi nahi phat-ti.
  // Height kabhi 48px se kam NAHI hoti: pehle scrollHeight chhota
  // milne par khana dab jata tha aur placeholder aadha cut dikhta
  // tha (user ki screenshot). +2 border ki motai hai, jo
  // scrollHeight mein shamil nahi hoti.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(48, Math.min(el.scrollHeight + 2, 120))}px`;
  }, [input]);
  // Keyboard handling: input par tap karte hi composer keyboard ke
  // UPAR aa jata hai, kabhi us ke peeche nahi chhupta. Jahan layout
  // viewport khud sikud jata hai (Android Chrome, layout.js mein
  // interactiveWidget: "resizes-content" + h-dvh) wahan ye inset 0
  // rehta hai; jahan sirf visual viewport sikudta hai (iOS Safari)
  // wahan keyboard ki unchai jitni jagah neeche chhod di jati hai,
  // jis se input bar keyboard ke bilkul upar baith jata hai aur
  // type karna aaram se hota hai.
  const [keyboardInset, setKeyboardInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardInset(inset > 60 ? Math.round(inset) : 0);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);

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
    // Nayi chat bhi bilkul khali — koi welcome bubble nahi.
    setMsgs([]);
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
    setMsgs((m) => [...m, { from: "me", text: q, time: Date.now() }]);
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
      setMsgs((m) => [...m, { from: "ai", text: reply || stripMarkdown(localFallback(q)), time: Date.now() }]);
    } catch {
      setMsgs((m) => [...m, { from: "ai", text: stripMarkdown(localFallback(q)), time: Date.now() }]);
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

  // Back (←): chat band karke portal home — hash hata do, PortalShell
  // khud home page dikha deta hai (page reload nahi hota).
  function backToPortal() {
    window.history.pushState(null, "", window.location.pathname);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  // Menu (⋮): portal ka toggle drawer yahin se khulta hai — chat
  // screen par aur koi menu bar nahi hai.
  function openPortalMenu() {
    window.dispatchEvent(new CustomEvent("agc:open-portal-menu"));
  }

  return (
    // Poori screen sirf chat hai: header upar, messages beech mein
    // (andar scroll), input bar neeche chipka hua. Parent (PortalShell
    // chat page) height phone ki screen (dvh) se bandhta hai —
    // keyboard khulte hi screen chhoti ho jati hai aur input bar
    // keyboard ke upar rehta hai, kabhi us ke peeche nahi chhupta.
    // Koi gol kinara, border ya card wala dibba nahi — chat screen
    // ke kinaron tak phaili hui hai, bilkul WhatsApp ki tarah.
    <section
      className="flex h-full min-h-0 flex-col overflow-hidden bg-white"
      style={keyboardInset ? { paddingBottom: `${keyboardInset}px` } : undefined}
      aria-label="AI Assistant chat"
    >
      {/* Header: saada safed, jaise kisi banday se chat khuli ho —
          chhota back, AgriConnect logo avatar, naam, neeche
          "online"; right par chhote New chat aur menu button. */}
      <header className="flex shrink-0 items-center gap-1.5 border-b border-[#e5e7eb] bg-white px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-[0_1px_2px_rgba(20,40,20,0.05)]">
        <button
          type="button"
          onClick={backToPortal}
          aria-label="Back to portal"
          className="grid h-10 w-8 shrink-0 place-items-center rounded-full text-[#14532d] transition hover:bg-[#eef6e4] active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
        </button>
        {/* Asal AgriConnect logo — wahi LeafLogoMark jo navbar /
            portals mein lagta hai, koi generic leaf nishan nahi. */}
        <span className="relative shrink-0" aria-hidden="true">
          <LeafLogoMark />
          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#22c55e]" />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[16px] font-semibold text-[#1a2e1a]">AI Assistant</p>
          <p className="truncate text-[12px] text-[#3f7a4d]">{busy ? "Typing…" : "online"}</p>
        </div>
        <button
          type="button"
          onClick={newConversation}
          disabled={busy}
          aria-label="New chat — clear this conversation"
          title="New chat"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#14532d] transition hover:bg-[#eef6e4] active:scale-95 disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" /></svg>
        </button>
        <button
          type="button"
          onClick={openPortalMenu}
          aria-label="Open portal menu"
          aria-haspopup="dialog"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#14532d] transition hover:bg-[#eef6e4] active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
        </button>
      </header>

      {/* Messages: peeche bilkul WHITE background, assistant ke
          safed bubbles (border+shadow) left, user ke halke sabz
          tint wale bubbles right — dono white par saaf parhe jate hain.
          Ek hi banday ke lagatar messages qareeb qareeb, doosre ki
          baari par zyada fasla — bilkul aam chat ki tarah. */}
      <div ref={scrollRef} aria-live="polite" className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-3 py-3 sm:px-6">
        {msgs.map((m, i) => {
          // Urdu script wala bubble Nastaliq font + RTL direction
          // mein dikhta hai, taake اردو jawab sahi parha jaye.
          const urduText = /[؀-ۿݐ-ݿ]/.test(m.text);
          const mine = m.from === "me";
          const sameAsPrev = i > 0 && msgs[i - 1].from === m.from;
          return (
            <div key={i} className={`flex ${mine ? "justify-end" : "justify-start"} ${i === 0 ? "" : sameAsPrev ? "mt-1" : "mt-3.5"}`}>
              {/* Bubble aam mobile chat jaisa: zyada se zyada ~82%
                  chaura, 14.5px font, halki padding — bara nahi. */}
              <div
                dir="auto"
                className={`max-w-[82%] whitespace-pre-line break-words rounded-xl px-3 py-2 text-[14.5px] shadow-[0_1px_1px_rgba(20,40,20,0.10)] [overflow-wrap:anywhere] sm:max-w-[68%] lg:max-w-[56%] ${urduText ? "font-urdu" : "leading-[1.42]"} ${
                  mine ? "rounded-tr-sm border border-[#bfe3b4] bg-[#d9fdd3] text-[#12291a]" : "rounded-tl-sm border border-[#e5e7eb] bg-white text-[#1a2e1a] shadow-[0_1px_3px_rgba(0,0,0,0.10)]"
                }`}
              >
                {m.text}
                {/* Sirf waqt — koi double tick / read tick nahi. */}
                {m.time ? (
                  <span className={`mt-0.5 block text-right text-[10px] leading-none ${mine ? "text-[#4b7a57]" : "text-[#8a938a]"}`}>
                    {clockTime(m.time)}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
        {busy && (
          <div className="mt-3.5 flex justify-start" aria-label="AI Assistant is typing">
            <div className="flex items-center gap-1 rounded-xl rounded-tl-sm border border-[#e5e7eb] bg-white px-3 py-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.10)]">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8aa184]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8aa184]" style={{ animationDelay: "0.15s" }} />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8aa184]" style={{ animationDelay: "0.3s" }} />
            </div>
          </div>
        )}
      </div>

      {/* Input bar screen ke bilkul neeche chipka hua: safed gol
          khana, saath mic aur sabz send button — teeno ek hi
          unchai (48px) ke, neeche se aligned. Lambi baat par khana
          barhta hai; Enter = send, Shift+Enter = nayi line. Neeche
          hamesha kam se kam 12px jagah (ya phone ki safe-area, jo
          zyada ho) rehti hai taake poora input bar phone ki
          navigation bar ke UPAR saaf dikhe — daba/cut kabhi nahi.
          Keyboard khulne par section ki neeche wali jagah
          (keyboardInset) isay keyboard ke upar utha deti hai. */}
      <form
        className="flex shrink-0 items-end gap-2 bg-white px-2.5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onSubmit={(e) => { e.preventDefault(); send(); inputRef.current?.focus(); }}
      >
        <button
          type="button"
          onClick={mic}
          disabled={asking}
          aria-label={listening ? "Listening — tap to stop" : "Voice input"}
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-full shadow-[0_1px_2px_rgba(20,40,20,0.12)] transition ${listening ? "bg-[#fee2e2] text-[#b91c1c]" : "border border-[#e5e7eb] bg-white text-[#14532d] hover:bg-[#f0fdf4]"} disabled:opacity-50`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></svg>
        </button>
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          dir="auto"
          enterKeyHint="send"
          onFocus={() => {
            // Tap karte hi keyboard khulta hai aur composer us ke
            // upar aa jata hai (keyboardInset / dvh); aakhri
            // messages bhi saath neeche scroll ho jate hain taake
            // baat-cheet keyboard ke peeche na chhupe.
            window.setTimeout(() => {
              const el = scrollRef.current;
              if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
            }, 300);
          }}
          placeholder={asking ? "Microphone ki permission dein — Allow choose karein…" : listening ? "Sun raha hoon, bol dein…" : langMode === "ur" ? "پیغام لکھیں…" : langMode === "en" ? "Message" : "Message likhein…"}
          aria-label="Your message"
          className="max-h-[120px] min-h-12 min-w-0 flex-1 resize-none overflow-y-auto rounded-[24px] border border-[#e5e7eb] bg-white px-4 py-3 text-[15px] leading-[1.4] text-[#1a2e1a] shadow-[0_1px_2px_rgba(20,40,20,0.12)] placeholder:text-[#8aa184]"
        />
        <button
          type="submit"
          disabled={!input.trim() || busy}
          aria-label="Send message"
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#14532d] text-white shadow-[0_1px_2px_rgba(20,40,20,0.18)] transition hover:bg-[#166534] active:scale-95 disabled:opacity-40"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21.8 12 3.4 3.6l-.01 6.53L14 12 3.39 13.87l.01 6.53Z" /></svg>
        </button>
      </form>
    </section>
  );
}
