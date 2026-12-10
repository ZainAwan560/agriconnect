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
  loader: [
    "Assalam o Alaikum",
    "Main kaun hoon?",
    "Loader ka rate kya hai?",
    "How much wheat is in stock?",
    "Aaj wheat ka mandi rate kya hai?",
    "Warehouse mein kya para hai?",
    "What is on Urgent Sale right now?",
    "Payment kaise milti hai?",
  ],
  warehouse: [
    "Assalam o Alaikum",
    "Main kaun hoon?",
    "Warehouse mein kya para hai?",
    "How much wheat is in stock?",
    "Aaj wheat ka mandi rate kya hai?",
    "Loader ka rate kya hai?",
    "Which crop is the cheapest?",
  ],
  admin: [
    "Assalam o Alaikum",
    "Main kaun hoon?",
    "How much wheat is in stock?",
    "Aaj ke mandi rates kya hain?",
    "Warehouse mein kya para hai?",
    "Loader ka rate kya hai?",
    "What is on Urgent Sale right now?",
    "Full stock report",
  ],
  general: [
    "Assalam o Alaikum",
    "Aap kaun hain?",
    "How much wheat is in stock?",
    "Aaj wheat ka mandi rate kya hai?",
    "Warehouse mein kya para hai?",
    "Loader ka rate kya hai?",
    "What is on Urgent Sale right now?",
    "Order kaise karte hain?",
  ],
};

const WELCOME = {
  farmer:
    "Assalam-o-Alaikum! Main aap ka AI Assistant hoon — aap ke farm business ke liye. Jo poochna hai, bas likh dein: “Meri boli kitni aayi?”, “Meri kamai kitni hai?”, “Mera order kahan hai?”, aaj ka mandi rate, ya warehouse ki halat — main live data dekh kar sirf usi cheez ka jawab doon ga jo aap poochhen ge.",
  buyer:
    "Assalam-o-Alaikum! I am your AI Assistant. Write anything — about a crop, your order, or any question at all — and I will read your message and answer exactly that. For crops I check the live stock first: whether it is available, how much, the price, and where it is.",
  loader:
    "Assalam-o-Alaikum! I am your AI Assistant. Write anything — about delivery jobs, loader rates, a crop, or any question at all — and I will read your message and answer exactly that, from the live data.",
  warehouse:
    "Assalam-o-Alaikum! I am your AI Assistant. Write anything — about stored stock, warehouses, a crop, or any question at all — and I will read your message and answer exactly that, from the live data.",
  admin:
    "Assalam-o-Alaikum! I am the AgriConnect AI Assistant. Write anything — live stock, mandi rates, warehouses, loaders, or any question at all — and I will read your message and answer exactly that, from the live data.",
  general:
    "Assalam-o-Alaikum! I am the AgriConnect AI Assistant. Write anything — a crop question, a rate, or any question at all — and I will read your message and answer exactly that. For crops I check the live stock first: whether it is available, how much, the price, and where it is.",
};

const SUBTITLE = {
  farmer: "Aap ke farm business ke liye — live data se jawab",
  buyer: "Live stock, mandi rates & your orders",
  loader: "Jobs, rates aur live stock — jo poochhen, usi ka jawab",
  warehouse: "Stored stock aur live data — jo poochhen, usi ka jawab",
  admin: "Live platform data — jo poochhen, usi ka jawab",
  general: "Reads your message, answers your message",
};

export default function AiAssistant({ audience = "buyer" }) {
  const farmer = audience === "farmer";
  const [msgs, setMsgs] = useState([
    { from: "ai", text: WELCOME[audience] || WELCOME.buyer },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [asking, setAsking] = useState(false);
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
    if (/^(assalam|salam|salaam|hello|hi|hey|aoa)\b/.test(t)) {
      return "Walaikum Salam! Main AgriConnect ka AI Assistant hoon. Jo bhi poochna hai, bas likh dein — main aap ka message parh kar usi ka jawab doon ga.";
    }
    if (/^etc\.?$/.test(t) || t === "وغیرہ") {
      return 'Aap ne sirf "etc" likha hai — matlab "aur isi tarah ki baqi cheezein". Kin cheezon ki baat ho rahi hai? Jis fasal, rate ya baat ka zikr tha, wo ek jumle mein likh dein — main usi ka jawab doon ga.';
    }
    if (/(aap kaun|tum kaun|who are you|aap ka naam|tumhara naam)/.test(t)) {
      return "Main AgriConnect ka AI Assistant hoon. Mera kaam hai aap ka message parh kar usi ka jawab dena — live stock se kisi fasal ki quantity, price, freshness aur jagah, loader ke rates, aap ke order ki halat, ya koi bhi sawal jo aap poochein.";
    }
    if (/(capital of pakistan|pakistan (ka|ki) capital|pakistan ka darul)/.test(t)) {
      return "Pakistan ka capital Islamabad hai.";
    }
    if (/(main kaun|mera naam|who am i)/.test(t)) {
      return "Aap ke is sawal ka jawab aap ke AgriConnect account se aata hai. Agar aap login hain to apne portal ke AI Assistant se yehi poochein — wahan main aap ka naam, role aur sheher aap ke account se bata doon ga.";
    }
    const looksQ = q.includes("?") || /^(kya|kitn|kahan|kab|kyun|kaise|kaun|what|why|when|where|which|who|how|batao)\b/i.test(q.trim());
    return looksQ
      ? `Aap ka sawal hai: "${q}" — is ka live jawab is lamhe server se nahi aa saka. Yehi sawal ek baar phir bhejein, main usi ka jawab doon ga. Kisi fasal ka naam likhein to main live stock se usi ki quantity, price aur jagah bata doon ga.`
      : `Aap ne kaha: "${q}" — samajh gaya, note kar liya. Is ke baare mein aap kya janna chahte hain? Ek jumle mein likh dein — ya kisi fasal ka naam likhein, main live stock dekh kar usi ke baare mein bataoon ga.`;
  }

  async function send(text) {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    setInput("");
    setMsgs((m) => [...m, { from: "me", text: q }]);
    setBusy(true);
    try {
      const r = await fetch("/api/ai/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: q }) });
      const raw = await r.text();
      let d = null;
      try { d = JSON.parse(raw); } catch { d = null; }
      const reply = d && typeof d.reply === "string" && d.reply.trim() ? d.reply : null;
      setMsgs((m) => [...m, { from: "ai", text: reply || localFallback(q) }]);
    } catch {
      setMsgs((m) => [...m, { from: "ai", text: localFallback(q) }]);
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
      </header>
      <div ref={scrollRef} className="h-80 space-y-2.5 overflow-y-auto overscroll-contain bg-[#fbfdf8] p-4">
        {msgs.map((m, i) => (
          <div
            key={i}
            className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
              m.from === "me"
                ? "ml-auto rounded-br-md bg-gradient-to-br from-[#16a34a] to-[#14532d] text-white shadow-sm"
                : "rounded-bl-md border border-[#e3edd8] bg-white text-[#1a2e1a] shadow-[0_1px_2px_rgba(20,40,20,0.05)]"
            }`}
          >
            {m.text}
          </div>
        ))}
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
          placeholder={asking ? "Asking for microphone permission — choose Allow…" : farmer ? "Apne farm ke baare mein poochein…" : "Apna sawal likhein…"}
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
