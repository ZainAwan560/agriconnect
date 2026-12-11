"use client";
// Connected-role chat — Buyer↔Farmer, Buyer/Farmer↔Loader,
// Farmer↔Warehouse Manager. Contacts aur messages live DB se
// (/api/messages); har 4 second mein refresh taake doosre portal se
// aaya message bina reload dikh jaye.
import { useCallback, useEffect, useRef, useState } from "react";

const ROLE_LABEL = { farmer: "Farmer", buyer: "Buyer", loader: "Loader", warehouse: "Warehouse Manager", admin: "Admin" };

export default function ChatPanel({ me, initialContact = null, listingId = null, compact = false }) {
  const [contacts, setContacts] = useState(initialContact ? [initialContact] : []);
  const [messages, setMessages] = useState([]);
  const [activeId, setActiveId] = useState(initialContact?._id || "");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const bottomRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/messages");
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return;
      let list = d.contacts || [];
      if (initialContact && !list.some((c) => String(c._id) === String(initialContact._id))) {
        list = [initialContact, ...list];
      }
      setContacts(list);
      setMessages(d.messages || []);
      setActiveId((cur) => cur || initialContact?._id || list[0]?._id || "");
    } catch {
      /* agla poll try karega */
    } finally {
      setLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  const thread = messages.filter(
    (m) =>
      (String(m.sender) === String(me?._id) && String(m.receiver) === String(activeId)) ||
      (String(m.receiver) === String(me?._id) && String(m.sender) === String(activeId))
  );
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [thread.length, activeId]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim() || !activeId) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receiverId: activeId, body: text.trim(), listingId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d.error || "Message nahi gaya — dobara try karein.");
        return;
      }
      setText("");
      setMessages((ms) => [...ms, d.message]);
      load();
    } catch {
      setError("Server se rabta nahi hua — dobara try karein.");
    } finally {
      setBusy(false);
    }
  }

  const active = contacts.find((c) => String(c._id) === String(activeId));
  return (
    <div className="overflow-hidden rounded-3xl border border-[#e8ece5] bg-white shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
      <div className="border-b border-[#eef3e6] px-4 py-3">
        <p className="font-extrabold text-[#14532d]">Messages</p>
        <p className="text-xs text-[#5f7161]">Connected logon se chat — message doosre portal mein foran pohanchta hai.</p>
      </div>
      {contacts.length > 0 && (
        <div className="flex gap-2 overflow-x-auto border-b border-[#eef3e6] px-3 py-2.5 ndugu-scroll" role="tablist" aria-label="Chat contacts">
          {contacts.map((c) => (
            <button
              key={c._id}
              type="button"
              role="tab"
              aria-selected={String(c._id) === String(activeId)}
              onClick={() => setActiveId(c._id)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-bold ${
                String(c._id) === String(activeId) ? "bg-[#14532d] text-white" : "bg-[#f4f8ec] text-[#14532d]"
              }`}
            >
              {c.name} · {ROLE_LABEL[c.role] || c.role}
            </button>
          ))}
        </div>
      )}
      <div className={`${compact ? "h-56" : "h-72"} space-y-2 overflow-y-auto bg-[#fbfdf8] px-4 py-3`} aria-live="polite">
        {!loaded && <p className="text-sm text-[#5f7161]">Chat load ho rahi hai…</p>}
        {loaded && !contacts.length && (
          <p className="text-sm leading-relaxed text-[#5f7161]">
            Abhi koi chat connection nahi hai. Order, bid, delivery job ya warehouse booking hote hi woh banda yahan aa jayega aur aap message bhej sakenge.
          </p>
        )}
        {loaded && contacts.length > 0 && !thread.length && (
          <p className="text-sm text-[#5f7161]">
            {active ? `${active.name} ko pehla message bhejein — salaam se shuru karein.` : "Chat choose karein."}
          </p>
        )}
        {thread.map((m) => {
          const mine = String(m.sender) === String(me?._id);
          return (
            <div key={m._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <p className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${mine ? "bg-[#14532d] text-white" : "bg-[#eef6e4] text-[#1a2e1a]"}`}>
                {m.body}
              </p>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      {error && <p role="alert" className="bg-[#fee2e2] px-4 py-2 text-sm font-medium text-[#991b1b]">{error}</p>}
      <form onSubmit={send} className="flex gap-2 border-t border-[#eef3e6] p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={active ? `${active.name} ko message likhein…` : "Message likhein…"}
          aria-label="Chat message"
          disabled={!activeId}
          className="min-w-0 flex-1 rounded-full border border-[#dce8d2] px-4 py-2.5 text-sm"
        />
        <button type="submit" disabled={busy || !activeId || !text.trim()} className="btn-premium shrink-0 rounded-full bg-[#14532d] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
          {busy ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
}
