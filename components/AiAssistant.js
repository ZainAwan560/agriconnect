"use client";
// AI Assistant — dedicated chat. Har sawal /api/ai/assistant ko jata
// hai jo LIVE Atlas data (listings, stock, mandi, loaders, apne orders)
// padh kar sirf usi sawal ka jawab deta hai. Voice input (mic) bhi hai.
import { useEffect, useRef, useState } from "react";

const CHIPS = ["Wheat hai?", "Mandi rates batao", "Loader ka rate kya hai?", "Main kaun hoon?", "Warehouse mein kya hai?"];

export default function AiAssistant() {
  const [msgs, setMsgs] = useState([{ from: "ai", text: "Assalam-o-Alaikum! Main AgriConnect AI Assistant hoon. Live stock, mandi rate, loader ya apne order ke baare mein poochein." }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  async function send(text) {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    setInput("");
    setMsgs((m) => [...m, { from: "me", text: q }]);
    setBusy(true);
    try {
      const d = await fetch("/api/ai/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: q }) }).then((r) => r.json());
      setMsgs((m) => [...m, { from: "ai", text: d.reply || "Abhi jawab nahi mila, dobara try karein." }]);
    } catch { setMsgs((m) => [...m, { from: "ai", text: "Network masla hai — dobara try karein." }]); }
    setBusy(false);
  }

  function mic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setMsgs((m) => [...m, { from: "ai", text: "Is browser mein voice supported nahi hai — Chrome use karein." }]); return; }
    navigator.mediaDevices?.getUserMedia({ audio: true }).then((s) => {
      s.getTracks().forEach((t) => t.stop());
      const rec = new SR(); rec.lang = "ur-PK";
      rec.onresult = (e) => { const said = e.results[0][0].transcript; setListening(false); send(said); };
      rec.onerror = () => setListening(false);
      setListening(true); rec.start();
    }).catch(() => setMsgs((m) => [...m, { from: "ai", text: "Microphone ki permission chahiye — browser mein Allow karein." }]));
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-[#dce8d2] bg-white">
      <header className="flex items-center justify-between bg-[#14532d] px-4 py-3 text-white">
        <p className="font-bold">AI Assistant</p>
        <span className="flex items-center gap-1.5 text-xs"><span className="h-2 w-2 animate-pulse rounded-full bg-[#4ade80]" /> Live</span>
      </header>
      <div className="h-80 space-y-2 overflow-y-auto p-4">
        {msgs.map((m, i) => (
          <div key={i} className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm ${m.from === "me" ? "ml-auto bg-[#14532d] text-white" : "bg-[#f4f8ec] text-[#1a2e1a]"}`}>{m.text}</div>
        ))}
        {busy && <p className="text-sm text-[#5f7161]">AI soch raha hai…</p>}
        <div ref={endRef} />
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 pb-2">
        {CHIPS.map((c) => <button key={c} type="button" onClick={() => send(c)} className="rounded-full border border-[#dce8d2] px-3 py-1.5 text-xs font-semibold text-[#14532d] hover:bg-[#f0fdf4]">{c}</button>)}
      </div>
      <form className="flex items-center gap-2 border-t border-[#eef3e6] p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <button type="button" onClick={mic} aria-label="Voice input" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${listening ? "bg-[#fee2e2]" : "bg-[#f4f8ec]"}`}>🎤</button>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Apna sawal likhein…" aria-label="Your question" className="w-full rounded-full border border-[#dce8d2] px-4 py-2.5 text-sm" />
        <button type="submit" className="shrink-0 rounded-full bg-[#14532d] px-5 py-2.5 text-sm font-bold text-white">Send</button>
      </form>
    </section>
  );
}
