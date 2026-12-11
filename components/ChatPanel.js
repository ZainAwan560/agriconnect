"use client";
// WhatsApp-style proper conversation — chaaron portals (Farmer,
// Buyer, Loader, Warehouse Manager) mein ek hi component:
//  • Left / pehle: conversation list — naam, role, last message,
//    time aur unread badge (WhatsApp ki tarah, latest upar).
//  • Thread khule to bubbles: mere right (green), unke left
//    (white), har message par time, mere par read ticks (✓✓).
//  • Neeche "Start a new chat" people list — chaaron roles ke
//    saare active users, taake Loader seedha Farmer ko, Buyer
//    Warehouse ko, koi bhi kisi ko bhi pehla message bhej sake.
//  • Messages DB mein pair ke hisaab se save hote hain: ek pair =
//    ek hi thread dono taraf. Message wahan pohanchta hai, reply
//    yahan wapas aata hai, phir reply dobara — proper guftagu.
//  • Har 3 second polling: naya message bina reload aa jata hai,
//    khula thread aur likha hua draft kabhi reset nahi hota.
//  • Thread khulte hi us ke unread messages read mark ho jate
//    hain (badge khatam, sender ko blue ticks).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OPEN_CHAT_EVENT, OPEN_CHAT_KEY } from "./StartChatButton";

const ROLE_LABEL = { farmer: "Farmer", buyer: "Buyer", loader: "Loader", warehouse: "Warehouse Manager", admin: "Admin" };
const ROLE_COLOR = { farmer: "bg-[#16a34a]", buyer: "bg-[#d97706]", loader: "bg-[#2563eb]", warehouse: "bg-[#7c3aed]" };

function dayKey(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
function timeLabel(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
function listTimeLabel(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  if (dayKey(iso) === dayKey(now)) return timeLabel(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(iso) === dayKey(yesterday)) return "Yesterday";
  if (now - d < 7 * 24 * 3600 * 1000) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}
function dayLabel(iso) {
  const now = new Date();
  if (dayKey(iso) === dayKey(now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(iso) === dayKey(yesterday)) return "Yesterday";
  return new Date(iso).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
}

function Avatar({ contact, size = "h-11 w-11 text-base" }) {
  return (
    <span className={`grid ${size} shrink-0 place-items-center rounded-full font-extrabold text-white ${ROLE_COLOR[contact?.role] || "bg-[#14532d]"}`} aria-hidden="true">
      {String(contact?.name || "?").trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export default function ChatPanel({ me, initialContact = null, listingId = null, compact = false }) {
  const [contacts, setContacts] = useState(initialContact ? [initialContact] : []);
  const [people, setPeople] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeId, setActiveId] = useState(initialContact?._id || "");
  const [mobileThread, setMobileThread] = useState(Boolean(initialContact));
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [extraContact, setExtraContact] = useState(initialContact || null);
  const threadRef = useRef(null);
  const nearBottomRef = useRef(true);
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const myId = String(me?._id || "");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/messages");
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return;
      setContacts(d.contacts || []);
      setPeople(d.people || []);
      // Poll ka data + abhi bheja hua local message merge karo —
      // race mein bheja message gayab na ho, read status server
      // wala hi rahe.
      setMessages((prev) => {
        const byId = new Map((d.messages || []).map((m) => [String(m._id), m]));
        for (const m of prev) if (!byId.has(String(m._id))) byId.set(String(m._id), m);
        return [...byId.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      });
      window.dispatchEvent(new CustomEvent("agc:chat-unread", { detail: d.totalUnread || 0 }));
    } catch {
      /* agla poll try karega */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  // Kahin se bhi "Message" button dabay (loader list, order, bid,
  // booking…) to wahi bande ka thread yahan khul jaye.
  const openContact = useCallback((contact) => {
    if (!contact?._id) return;
    setExtraContact(contact);
    setActiveId(String(contact._id));
    setMobileThread(true);
    nearBottomRef.current = true;
  }, []);
  useEffect(() => {
    const onOpen = (e) => openContact(e.detail);
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    try {
      const saved = window.sessionStorage.getItem(OPEN_CHAT_KEY);
      if (saved) {
        window.sessionStorage.removeItem(OPEN_CHAT_KEY);
        openContact(JSON.parse(saved));
      }
    } catch {
      /* ignore */
    }
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, [openContact]);

  const allContacts = useMemo(() => {
    const byId = new Map(contacts.map((c) => [String(c._id), c]));
    if (extraContact && !byId.has(String(extraContact._id))) byId.set(String(extraContact._id), extraContact);
    if (initialContact && !byId.has(String(initialContact._id))) byId.set(String(initialContact._id), initialContact);
    return [...byId.values()];
  }, [contacts, extraContact, initialContact]);

  const active = allContacts.find((c) => String(c._id) === String(activeId))
    || people.find((p) => String(p._id) === String(activeId))
    || null;

  const thread = useMemo(
    () => messages.filter(
      (m) =>
        (String(m.sender) === myId && String(m.receiver) === String(activeId)) ||
        (String(m.receiver) === myId && String(m.sender) === String(activeId))
    ),
    [messages, myId, activeId]
  );

  // Thread khula ho aur screen par dikh bhi raha ho to us ke
  // unread messages read mark karo. (Portal sections hidden
  // mounted rehte hain — chhupi hui chat badge nahi kha sakti.)
  const unreadInThread = thread.filter((m) => String(m.receiver) === myId && !m.isRead).length;
  useEffect(() => {
    if (!activeId || !unreadInThread) return;
    const el = threadRef.current;
    if (!el || el.getClientRects().length === 0 || document.visibilityState !== "visible") return;
    fetch("/api/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactId: activeId }),
    })
      .then((r) => r.json().catch(() => ({})))
      .then((d) => {
        setMessages((ms) => ms.map((m) => (String(m.sender) === String(activeId) && String(m.receiver) === myId ? { ...m, isRead: true } : m)));
        setContacts((cs) => cs.map((c) => (String(c._id) === String(activeId) ? { ...c, unreadCount: 0 } : c)));
        if (typeof d.totalUnread === "number") {
          window.dispatchEvent(new CustomEvent("agc:chat-unread", { detail: d.totalUnread }));
        }
      })
      .catch(() => {});
  }, [activeId, unreadInThread, myId]);

  // Naya message aaye to neeche scroll — sirf tab jab user pehle
  // se neeche ho ya message mera ho; purani chat parh raha ho to
  // screen us ke neeche se nahi khisakti.
  const lastMessage = thread[thread.length - 1];
  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    if (nearBottomRef.current || (lastMessage && String(lastMessage.sender) === myId)) {
      el.scrollTop = el.scrollHeight;
    }
  }, [thread.length, activeId, lastMessage, myId]);

  const text = drafts[activeId] || "";
  const setText = (value) => setDrafts((d) => ({ ...d, [activeId]: value }));

  async function send(e) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || !activeId || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receiverId: activeId, body, listingId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d.error || "Message nahi gaya — dobara try karein.");
        return;
      }
      setText("");
      nearBottomRef.current = true;
      if (d.message) {
        setMessages((ms) => (ms.some((m) => String(m._id) === String(d.message._id)) ? ms : [...ms, d.message]));
      }
      load();
    } catch {
      setError("Server se rabta nahi hua — message dobara bhejein.");
    } finally {
      setBusy(false);
    }
  }

  const q = search.trim().toLowerCase();
  const matches = (c) => !q || `${c.name} ${ROLE_LABEL[c.role] || c.role} ${c.city || ""}`.toLowerCase().includes(q);
  const shownContacts = allContacts.filter(matches);
  const contactIds = new Set(allContacts.map((c) => String(c._id)));
  const shownPeople = people.filter((p) => matches(p) && (q || !contactIds.has(String(p._id))));
  const totalUnread = contacts.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const conversationRow = (c) => {
    const isActive = String(c._id) === String(activeId);
    const last = c.lastMessage;
    return (
      <button
        key={c._id}
        type="button"
        onClick={() => { setActiveId(String(c._id)); setMobileThread(true); nearBottomRef.current = true; }}
        aria-current={isActive ? "true" : undefined}
        aria-label={`Chat with ${c.name}, ${ROLE_LABEL[c.role] || c.role}${c.unreadCount ? `, ${c.unreadCount} unread messages` : ""}`}
        className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors ${isActive ? "bg-[#dcfce7]" : "hover:bg-[#f4f8ec]"}`}
      >
        <Avatar contact={c} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-bold text-[#1a2e1a]">{c.name}</span>
            {last?.createdAt && (
              <span className={`shrink-0 text-[11px] font-semibold ${c.unreadCount ? "text-[#16a34a]" : "text-[#8aa184]"}`}>
                {listTimeLabel(last.createdAt)}
              </span>
            )}
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className={`min-w-0 truncate text-[13px] ${c.unreadCount ? "font-bold text-[#1a2e1a]" : "text-[#5f7161]"}`}>
              {last ? `${last.mine ? "You: " : ""}${last.body}` : `${ROLE_LABEL[c.role] || c.role}${c.city ? ` · ${c.city}` : ""} — chat shuru karein`}
            </span>
            {c.unreadCount > 0 && (
              <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-[#16a34a] px-1.5 text-[11px] font-extrabold text-white" aria-hidden="true">
                {c.unreadCount}
              </span>
            )}
          </span>
          <span className="mt-0.5 block text-[11px] font-semibold text-[#8aa184]">
            {ROLE_LABEL[c.role] || c.role}{c.city ? ` · ${c.city}` : ""}{c.verified ? " · ✓ Verified" : ""}
          </span>
        </span>
      </button>
    );
  };

  const personRow = (p) => (
    <button
      key={p._id}
      type="button"
      onClick={() => openContact(p)}
      aria-label={`Start chat with ${p.name}, ${ROLE_LABEL[p.role] || p.role}`}
      className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#f4f8ec]"
    >
      <Avatar contact={p} size="h-9 w-9 text-sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[#1a2e1a]">{p.name}</span>
        <span className="block text-[11px] font-semibold text-[#8aa184]">
          {ROLE_LABEL[p.role] || p.role}{p.city ? ` · ${p.city}` : ""}{p.verified ? " · ✓ Verified" : ""}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-[#f0fdf4] px-2.5 py-1 text-[11px] font-bold text-[#166534]">Message</span>
    </button>
  );

  let lastDay = "";
  return (
    <div className={`flex overflow-hidden rounded-3xl border border-[#e8ece5] bg-white shadow-[0_1px_3px_rgba(20,40,20,0.05)] ${compact ? "h-[26rem]" : "h-[calc(100dvh-15rem)] min-h-[30rem] max-h-[44rem]"}`}>
      {/* Conversation list */}
      {!compact && (
        <div className={`${mobileThread ? "hidden" : "flex"} w-full flex-col border-r border-[#eef3e6] md:flex md:w-[320px] md:shrink-0`}>
          <div className="border-b border-[#eef3e6] px-4 pb-3 pt-3.5">
            <p className="flex items-center gap-2 font-extrabold text-[#14532d]">
              Chats
              {totalUnread > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#16a34a] px-1.5 text-[11px] font-extrabold text-white">{totalUnread}</span>
              )}
            </p>
            <p className="mt-0.5 text-xs text-[#5f7161]">Farmer, Buyer, Loader aur Warehouse — sab se proper chat.</p>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or role…"
              aria-label="Search chats and people"
              className="mt-2.5 w-full rounded-full border border-[#dce8d2] bg-[#f8faf7] px-4 py-2 text-sm"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {!loaded && <p className="px-4 py-4 text-sm text-[#5f7161]">Chats load ho rahi hain…</p>}
            {loaded && shownContacts.length === 0 && (
              <p className="px-4 py-4 text-sm leading-relaxed text-[#5f7161]">
                {q ? "Is naam ki koi chat nahi mili." : "Abhi koi conversation nahi hai. Neeche se kisi ko bhi pehla message bhejein — jawab yahin isi thread mein aayega."}
              </p>
            )}
            <div className="divide-y divide-[#f1f6ea]">{shownContacts.map(conversationRow)}</div>
            {shownPeople.length > 0 && (
              <>
                <p className="bg-[#f8faf7] px-4 pb-1.5 pt-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8aa184]">
                  Start a new chat
                </p>
                <div className="divide-y divide-[#f1f6ea]">{shownPeople.map(personRow)}</div>
              </>
            )}
            {loaded && !shownContacts.length && !shownPeople.length && q && (
              <p className="px-4 py-3 text-sm text-[#5f7161]">Koi banda nahi mila — naam ya role dobara check karein.</p>
            )}
          </div>
        </div>
      )}

      {/* Thread */}
      <div className={`${mobileThread || compact ? "flex" : "hidden"} min-w-0 flex-1 flex-col md:flex`}>
        {active ? (
          <>
            <div className="flex items-center gap-2.5 border-b border-[#eef3e6] bg-[#fbfdf8] px-3.5 py-2.5">
              {!compact && (
                <button
                  type="button"
                  onClick={() => setMobileThread(false)}
                  aria-label="Back to chat list"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#14532d] transition hover:bg-[#eef6e4] md:hidden"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                </button>
              )}
              <Avatar contact={active} size="h-10 w-10 text-sm" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-extrabold text-[#1a2e1a]">{active.name}</p>
                <p className="text-[11px] font-semibold text-[#8aa184]">
                  {ROLE_LABEL[active.role] || active.role}{active.city ? ` · ${active.city}` : ""}{active.verified ? " · ✓ Verified" : ""}
                </p>
              </div>
            </div>
            <div
              ref={threadRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
              }}
              className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain bg-[#eef4e6] px-3.5 py-3"
              aria-live="polite"
              aria-label={`Conversation with ${active.name}`}
            >
              {!thread.length && (
                <div className="mx-auto mt-6 max-w-xs rounded-2xl bg-white px-4 py-3 text-center shadow-sm">
                  <p className="text-sm font-bold text-[#14532d]">{active.name} se chat shuru karein</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#5f7161]">
                    Salaam likh kar bhejein — message un ke portal mein pohanch jayega aur un ka reply yahin isi thread mein aayega.
                  </p>
                </div>
              )}
              {thread.map((m) => {
                const mine = String(m.sender) === myId;
                const day = dayKey(m.createdAt);
                const showDay = day !== lastDay;
                lastDay = day;
                return (
                  <div key={m._id}>
                    {showDay && (
                      <p className="mx-auto my-2.5 w-fit rounded-full bg-white/85 px-3 py-0.5 text-[11px] font-bold text-[#5f7161] shadow-sm">
                        {dayLabel(m.createdAt)}
                      </p>
                    )}
                    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 shadow-sm sm:max-w-[70%] ${
                          mine ? "rounded-br-md bg-[#14532d] text-white" : "rounded-bl-md bg-white text-[#1a2e1a]"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.body}</p>
                        <p className={`mt-0.5 flex items-center justify-end gap-1 text-[10.5px] font-medium ${mine ? "text-white/70" : "text-[#8aa184]"}`}>
                          {timeLabel(m.createdAt)}
                          {mine && (
                            <span
                              className={m.isRead ? "font-extrabold text-[#7dd3fc]" : "text-white/60"}
                              aria-label={m.isRead ? "Read" : "Sent"}
                              title={m.isRead ? "Read" : "Sent"}
                            >
                              ✓✓
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {error && <p role="alert" className="bg-[#fee2e2] px-4 py-2 text-sm font-medium text-[#991b1b]">{error}</p>}
            <form onSubmit={send} className="flex items-end gap-2 border-t border-[#eef3e6] bg-white p-3">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(e);
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder={`Message ${active.name}…`}
                aria-label={`Message ${active.name}`}
                className="max-h-28 min-w-0 flex-1 resize-none rounded-3xl border border-[#dce8d2] bg-[#f8faf7] px-4 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={busy || !text.trim()}
                aria-label="Send message"
                className="btn-premium grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#16a34a] text-white disabled:opacity-40"
              >
                {busy ? (
                  <span className="text-sm font-bold">…</span>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-5 w-5 -translate-x-px translate-y-px" fill="currentColor" aria-hidden="true">
                    <path d="M3.4 20.4 21.8 12 3.4 3.6l-.01 6.53L14 12 3.39 13.87z" />
                  </svg>
                )}
              </button>
            </form>
          </>
        ) : (
          <div className="grid flex-1 place-items-center bg-[#fbfdf8] px-6 py-10 text-center">
            <div>
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#dcfce7] text-[#16a34a]" aria-hidden="true">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 8.5-8.5 8.38 8.38 0 0 1 8.5 8.5Z" /></svg>
              </span>
              <p className="mt-3 font-extrabold text-[#14532d]">Koi chat choose karein</p>
              <p className="mx-auto mt-1 max-w-xs text-sm leading-relaxed text-[#5f7161]">
                Left se conversation kholein ya neeche people list se kisi Farmer, Buyer, Loader ya Warehouse Manager ko pehla message bhejein.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
