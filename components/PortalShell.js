"use client";
// Portal shell — ORIGINAL preview wala (Ndugu clean white):
//  • Desktop: white sidebar (232px) — LeafLogo + "{Role} Portal" badge,
//    "MENU" label, menu-stagger nav (active = soft green pill + white
//    icon chip), neeche user card (avatar, naam, city, stars) + Logout.
//  • Top bar: title, Ndugu search (menu ko live filter karta hai;
//    Enter = is portal ka main tab), Farmer-only EN/اردو toggle,
//    notification CENTER (chhota centered modal, peeche blur),
//    user naam/role + avatar.
//  • Mobile: HALF-page drawer (72%, max 340px) — upar gradient user
//    profile card (gold-ring avatar, naam, role, city, stars, Verified),
//    menu items line-by-line thin dividers ke saath, gold active bar,
//    neeche Help / Settings / Logout.
//  • Neeche chhota footer (logo + tagline + copyright).
// Urdu SIRF Farmer dashboard mein, halki si — baaki portals fully English.
//
// HAR MENU OPTION APNA ALAG PAGE: dashboard ke saare sections ek hi
// lambi page par stacked NAHI hain. Toggle/sidebar mein jis option par
// click karo, sirf wahi section apne page ki tarah khulta hai (URL hash
// bhi badal jata hai, masalan /farmer/dashboard#bids); baaki sections
// upar/neeche nazar nahi aate. Bina hash ke portal ka home page dikhta
// hai. Sections mounted rehte hain (sirf hidden hote hain) taake form
// aur AI Assistant ki chat page badalne par reset na ho.
import { Children, Fragment, cloneElement, isValidElement, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LeafLogo from "./LeafLogo";

export const NAV_ICON_PATHS = {
  grid: ["M4 4h7v7H4z", "M13 4h7v7h-7z", "M4 13h7v7H4z", "M13 13h7v7h-7z"],
  list: ["M9 6h11", "M9 12h11", "M9 18h11", "M4 6h.01", "M4 12h.01", "M4 18h.01"],
  plus: ["M12 5v14", "M5 12h14"],
  tag: ["M9.6 3H5.25A2.25 2.25 0 0 0 3 5.25v4.32c0 .6.24 1.17.66 1.59l9.58 9.58c.7.7 1.78.87 2.61.33a18.1 18.1 0 0 0 5.22-5.22c.54-.83.37-1.91-.33-2.61l-9.58-9.58A2.25 2.25 0 0 0 9.6 3Z", "M6.5 6.5h.01"],
  receipt: ["M5 3h14v18l-2.33-1.55L14.33 21l-2.33-1.55L9.67 21 7.33 19.45 5 21V3Z", "M9 8h6", "M9 12h6"],
  warehouse: ["M3 21h18", "M5 21V9.5L12 4l7 5.5V21", "M9.5 21v-6h5v6", "M9.5 11.5h5"],
  truck: ["M3 7h11v9H3z", "M14 10h4l3 3v3h-7z", "M7 19a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 7 19Z", "M17.5 19a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z", "M8.8 16h6.9"],
  star: ["M11.48 3.5a.56.56 0 0 1 1.04 0l2.13 5.11 5.52.44c.5.04.7.66.32 1.04l-4.2 3.6 1.28 5.38a.56.56 0 0 1-.84.61L12 16.7l-4.73 2.98a.56.56 0 0 1-.84-.6l1.28-5.39-4.2-3.6a.56.56 0 0 1 .32-1.04l5.52-.44L11.48 3.5Z"],
  cart: ["M2.25 3h1.39c.51 0 .96.34 1.09.84l.38 1.44M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.22c1.12-2.3 2.1-4.68 2.92-7.14a60.1 60.1 0 0 0-16.54-1.84M7.5 14.25 5.11 5.27M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z"],
  clipboard: ["M9 4.5h6V8H9z", "M9 6H6.9A1.9 1.9 0 0 0 5 7.9V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.9A1.9 1.9 0 0 0 17.1 6H15", "m9 14.5 2 2 4-4.5"],
  inbox: ["M3 13.5 5.6 5h12.8L21 13.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5.5Z", "M3 13.5h5l1.25 2.5h5.5L16 13.5h5"],
  wallet: ["M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v1", "M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2Z", "M16.5 13.5h.01"],
  users: ["M15.5 19v-1.4c0-2.1-1.6-3.6-3.5-3.6s-3.5 1.5-3.5 3.6V19", "M12 11a3.25 3.25 0 1 0 0-6.5A3.25 3.25 0 0 0 12 11Z", "M20.5 19v-1.2c0-1.7-1-3-2.5-3.5", "M15.8 5.1a3.25 3.25 0 0 1 0 5.8"],
  sprout: ["M12 21v-7", "M12 14c0-3.2-2.6-5-6.5-5 0 3.8 2.3 5.5 6.5 5Z", "M12 11c0-3.2 2.6-5 6.5-5 0 3.8-2.3 5.5-6.5 5Z"],
  card: ["M3 6a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 6v12a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V6Z", "M3 10h18", "M7 15h4"],
  box: ["M12 3 4 7v10l8 4 8-4V7l-8-4Z", "M4 7l8 4 8-4", "M12 11v10"],
  calendar: ["M4.5 5.5h15V20h-15z", "M4.5 10h15", "M8 3.5v4", "M16 3.5v4", "m9 15.5 2 2 4-4"],
  gauge: ["M4 15a8 8 0 1 1 16 0", "M12 15l4.5-4.5", "M3.5 19h17"],
  profile: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M6.2 18.6c.9-2.1 3.2-3.2 5.8-3.2s4.9 1.1 5.8 3.2"],
  bell: ["M6 9.5a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13.5 6 9.5", "M10 19a2.25 2.25 0 0 0 4 0"],
  logout: ["M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3", "M10 8l-4 4 4 4", "M6 12h13"],
  chat: ["M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 8.5-8.5 8.38 8.38 0 0 1 8.5 8.5Z"],
  heart: ["M19.8 4.6a5 5 0 0 0-7.1 0L12 5.3l-.7-.7a5 5 0 1 0-7.1 7.1l7.8 7.8 7.8-7.8a5 5 0 0 0 0-7.1Z"],
  chart: ["M4 20V10", "M10 20V4", "M16 20v-7", "M2.5 20h19"],
  cloud: ["M17.5 18.5a4.5 4.5 0 0 0 .4-8.98 6.5 6.5 0 0 0-12.6 1.3A4 4 0 0 0 6 18.5h11.5Z", "M8 21h.01", "M12 21h.01", "M16 21h.01"],
  spark: ["M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z", "M19 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"],
  thermo: ["M10 4a2 2 0 0 1 4 0v9.3a4.5 4.5 0 1 1-4 0V4Z", "M12 9v7"],
  shield: ["M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3Z", "m9 11.5 2 2 4-4"],
  help: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M9.6 9.2A2.6 2.6 0 1 1 12 11.9v1.3", "M12 16.8h.01"],
  gear: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M12 3v2.4", "M12 18.6V21", "M3 12h2.4", "M18.6 12H21", "M5.5 5.5l1.7 1.7", "M16.8 16.8l1.7 1.7", "M18.5 5.5l-1.7 1.7", "M7.2 16.8l-1.7 1.7"],
};

export function NavIcon({ name, className = "h-5 w-5" }) {
  const paths = NAV_ICON_PATHS[name] ?? NAV_ICON_PATHS.grid ?? [];
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export function Stars({ value, size = "text-sm" }) {
  const full = Math.round(value || 0);
  return (
    <span className={`${size} text-[#d97706]`} aria-label={`${value || 0} out of 5 stars`}>
      {"★".repeat(full)}{"☆".repeat(Math.max(0, 5 - full))}
      <span className="ml-1 font-medium text-[#5f7161]">{value > 0 ? Number(value).toFixed(1) : "New"}</span>
    </span>
  );
}

const ROLE_LABEL = { admin: "Admin", farmer: "Farmer", buyer: "Buyer", loader: "Loader", warehouse: "Warehouse Manager" };

function timeAgo(iso) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// Notification CENTER — bell se chhota centered modal khulta hai,
// peeche blurred green backdrop; /api/notifications se LIVE data.
function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const kindIcon = { order: "receipt", bid: "tag", transport: "truck", delivery: "truck", payment: "card", warehouse: "warehouse", chat: "chat", info: "bell" };
  const load = () =>
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((d) => { setNotes(d.notifications || []); setUnread(d.unread || 0); setLoading(false); })
      .catch(() => setLoading(false));
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open ]);
  async function markAll() {
    await fetch("/api/notifications", { method: "PATCH" }).catch(() => {});
    load();
  }
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative grid h-9 w-9 place-items-center rounded-full border border-[#e5e7eb] bg-white text-[#41543f] transition-colors hover:bg-[#f0fdf4] hover:text-[#14532d]"
      >
        <NavIcon name="bell" className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#dc2626] px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-start justify-center p-4 pt-[6dvh] sm:items-center sm:pt-4" role="dialog" aria-modal="true" aria-label="Notifications">
            <button
              type="button"
              aria-label="Close notifications"
              onClick={() => setOpen(false)}
              className="anim-fade absolute inset-0 h-full w-full cursor-default bg-[#0a2e16]/45 backdrop-blur-sm"
            />
            <div className="anim-pop relative flex max-h-[80dvh] w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-[#dce8d2] bg-white shadow-2xl">
              <div className="flex items-center gap-2.5 border-b border-[#eef3e6] px-4 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#14532d] text-white">
                  <NavIcon name="bell" className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate font-bold text-[#14532d]">Notifications</p>
                  <p className="text-[11px] font-medium text-[#8aa184]">{unread > 0 ? `${unread} unread` : "You are all caught up"}</p>
                </div>
                {unread > 0 && (
                  <button type="button" onClick={markAll} className="shrink-0 rounded-full bg-[#f0fdf4] px-3 py-1.5 text-xs font-bold text-[#16a34a] transition hover:bg-[#dcfce7]">
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#5f7161] transition hover:bg-[#f4f8ec]"
                >
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
              <div className="menu-stagger min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {loading ? (
                  <p className="px-4 py-5 text-sm text-[#5f7161]">Loading activity…</p>
                ) : notes.length === 0 ? (
                  <p className="px-4 py-5 text-sm leading-relaxed text-[#5f7161]">
                    No activity yet. Orders, bids, transport updates, delivery steps and payments will appear here.
                  </p>
                ) : (
                  notes.map((n) => (
                    <div key={n._id} className={`flex gap-3 border-b border-[#f1f6ea] px-4 py-3 last:border-0 ${n.isRead ? "" : "bg-[#f0fdf4]"}`}>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#e4efdb] text-[#14532d]">
                        <NavIcon name={kindIcon[n.kind] ?? "bell"} className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-bold leading-snug text-[#1a2e1a]">{n.title}</p>
                        <p className="mt-0.5 break-words text-xs leading-relaxed text-[#5f7161]">{n.message}</p>
                        <p className="mt-1 text-[11px] font-medium text-[#8aa184]">{timeAgo(n.createdAt)}</p>
                      </div>
                      {!n.isRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#16a34a]" aria-label="Unread" />}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

// Dashboard children ko "pages" mein baantta hai: jis top-level section
// ki id menu ke kisi hash se milti hai wo apna page hai; bina id wala
// content portal ka home page hai. Sirf active page visible rehta hai,
// baaki display:none — content, buttons aur state sab waisa ka waisa.
// data-portal-always wale banners (Admin ke err/msg) har page par
// dikhte hain.
export function pageChildren(children, sectionIds, activeId) {
  return Children.map(children, (child) => {
    if (!isValidElement(child)) return child;
    if (child.type === Fragment) {
      return cloneElement(child, null, pageChildren(child.props.children, sectionIds, activeId));
    }
    const id = child.props.id;
    if (id && sectionIds.has(id)) {
      const visible = id === activeId;
      return cloneElement(child, {
        className: `${child.props.className || ""}${visible ? " anim-page" : ""}`,
        style: { ...(child.props.style || {}), marginTop: 0, ...(visible ? {} : { display: "none" }) },
        "aria-hidden": visible ? undefined : true,
      });
    }
    if (child.props["data-portal-always"]) return child;
    if (!activeId) return child;
    return cloneElement(child, {
      style: { ...(child.props.style || {}), display: "none" },
      "aria-hidden": true,
    });
  });
}

export default function PortalShell({ user, nav, title, children, onLogout }) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [hash, setHash] = useState("");
  const isFarmer = user.role === "farmer";
  const [lang, setLang] = useState("en");
  useEffect(() => {
    try { setLang(window.localStorage.getItem("agc-lang") === "ur" ? "ur" : "en"); } catch { /* private mode */ }
    const onHash = () => setHash(window.location.hash);
    onHash();
    // Menu / page ke andar ke same-page links (masalan "#add" wala
    // button) bhi naya page kholte hain: click par hash foran set karo,
    // warna Next ka pushState hashchange fire nahi karta aur purana
    // page hi dikhta rehta.
    const onClick = (e) => {
      const a = e.target.closest?.("a[href]");
      if (!a) return;
      const url = new URL(a.href, window.location.href);
      if (url.pathname === window.location.pathname) setHash(url.hash);
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  const toggleLang = () => {
    setLang((l) => {
      const next = l === "en" ? "ur" : "en";
      try { window.localStorage.setItem("agc-lang", next); } catch { /* private mode */ }
      return next;
    });
  };
  const [menuSearch, setMenuSearch] = useState("");
  // Messages unread badge — ChatPanel poll karke total bhejta hai,
  // taake menu mein hi pata chale ke naya message aaya hai.
  const [chatUnread, setChatUnread] = useState(0);
  useEffect(() => {
    const onUnread = (e) => setChatUnread(Number(e.detail) || 0);
    window.addEventListener("agc:chat-unread", onUnread);
    return () => window.removeEventListener("agc:chat-unread", onUnread);
  }, []);
  const visibleNav = useMemo(
    () => (menuSearch.trim() ? nav.filter((n) => n.label.toLowerCase().includes(menuSearch.trim().toLowerCase())) : nav),
    [nav, menuSearch]
  );
  const mainHref = nav[0]?.href || pathname;
  const sectionIds = useMemo(
    () => new Set(nav.map((n) => n.href.split("#")[1]).filter(Boolean)),
    [nav]
  );
  const activeId = hash.startsWith("#") && sectionIds.has(hash.slice(1)) ? hash.slice(1) : "";
  // AI Assistant page (Farmer #assistant / Buyer #ai) POORI screen par
  // sirf chat hai — WhatsApp ki tarah: na portal header, na Search
  // menu bar, na sidebar, na neeche AgriConnect footer/logo. Sirf
  // chat ka apna header (logo avatar + AI Assistant + online),
  // messages aur neeche input bar. Toggle tak rasai chat header ke
  // chhote menu (⋮) button se hai, jo yehi drawer kholta hai
  // (agc:open-portal-menu event) — desktop par bhi, kyunke chat page
  // par sidebar chhupa hota hai.
  const chatPage = activeId === "ai" || activeId === "assistant";
  useEffect(() => {
    const onOpenMenu = () => setMobileNavOpen(true);
    window.addEventListener("agc:open-portal-menu", onOpenMenu);
    return () => window.removeEventListener("agc:open-portal-menu", onOpenMenu);
  }, []);
  const isActive = (n) => {
    const [p, h] = n.href.split("#");
    if (p !== pathname) return false;
    return h ? activeId === h : !activeId;
  };
  const settingsItem = nav.find((n) => /profile|rates/i.test(n.label)) || nav[nav.length - 1];
  const helpItem = nav.find((n) => /complaint|support/i.test(n.label)) || settingsItem;
  const activeNav = nav.find((n) => isActive(n));
  const heading = activeId && activeNav ? activeNav.label : title || activeNav?.label || `${ROLE_LABEL[user.role] || "Portal"}`;
  // Naya page khulte hi upar se shuru ho — purane page ki scroll
  // position naye page par carry nahi hoti.
  const firstHash = useRef(true);
  useEffect(() => {
    if (firstHash.current) {
      firstHash.current = false;
      if (!hash) return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [hash]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e) => { if (e.key === "Escape") setMobileNavOpen(false); };
    const onResize = () => { if (!chatPage && window.innerWidth >= 768) setMobileNavOpen(false); };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileNavOpen, chatPage]);

  const navLabel = (n, inDrawer) => (
    <span className="min-w-0 flex-1 leading-tight">
      {isFarmer && lang === "ur" && n.urdu ? (
        <>
          <span className="font-urdu block text-left text-[13.5px] font-semibold leading-[1.8]">{n.urdu}</span>
          <span className="block text-[10.5px] text-[#8a978a]">{n.label}</span>
        </>
      ) : (
        <>
          <span className="block">{n.label}</span>
          {isFarmer && n.urdu && (
            <span className={`font-urdu block text-left text-[11.5px] font-normal leading-[1.8] ${inDrawer ? "text-[#8a978a]" : "text-[#8a978a]"}`}>{n.urdu}</span>
          )}
        </>
      )}
    </span>
  );

  return (
    <div className={chatPage ? "anim-fade h-dvh overflow-hidden bg-white" : "anim-fade min-h-screen bg-white md:flex"}>
      {/* Desktop sidebar — Ndugu style: clean white, light border.
          Chat page par sidebar bhi nahi — poori screen sirf chat. */}
      <aside className={chatPage ? "hidden" : "sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-[#e8ece5] bg-white md:flex"}>
        <div className="border-b border-[#f1f4ec] px-4 pb-3 pt-4">
          <LeafLogo />
          <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#f0fdf4] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#166534]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" aria-hidden="true" />
            {ROLE_LABEL[user.role]} Portal
          </p>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Portal">
          <p className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#9aa79a]">Menu</p>
          <ul className="menu-stagger grid gap-0.5">
            {visibleNav.map((n) => {
              const act = isActive(n);
              return (
                <li key={n.href + n.label}>
                  <Link
                    href={n.href}
                    aria-current={act ? "page" : undefined}
                    className={`group relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-all duration-200 ${
                      act ? "bg-[#dcfce7] font-bold text-[#14532d]" : "text-[#5f7161] hover:bg-[#f4f8ec] hover:text-[#14532d]"
                    }`}
                  >
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-md transition-colors ${act ? "bg-white text-[#16a34a] shadow-sm" : "text-[#8a978a] group-hover:text-[#16a34a]"}`}>
                      <NavIcon name={n.icon} className="h-4 w-4" />
                    </span>
                    {navLabel(n, false)}
                    {n.label === "Messages" && chatUnread > 0 && (
                      <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-[#16a34a] px-1.5 text-[11px] font-extrabold text-white" aria-label={`${chatUnread} unread messages`}>
                        {chatUnread}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          {visibleNav.length === 0 && (
            <p className="px-2 py-3 text-[12px] leading-relaxed text-[#8a978a]">No menu item matches “{menuSearch}”. Clear the search above to see the full menu.</p>
          )}
        </nav>
        <div className="border-t border-[#f1f4ec] p-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#f8faf7] px-2.5 py-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#16a34a] text-sm font-extrabold text-white" aria-hidden="true">
              {user.name?.charAt(0).toUpperCase() || "A"}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[13px] font-bold text-[#1a2e1a]">{user.name}</span>
              <span className="block text-[11px] text-[#8a978a]">{user.city || ROLE_LABEL[user.role]}</span>
            </span>
            <Stars value={user.rating || 0} size="text-[11px]" />
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-1.5 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-semibold text-[#b91c1c] transition-colors hover:bg-[#fef2f2]"
          >
            <NavIcon name="logout" className="h-[18px] w-[18px]" /> Logout
          </button>
        </div>
      </aside>

      <div className={chatPage ? "h-full min-w-0" : "min-w-0 flex-1"}>
        {/* Chat page par portal header (title, bell, Logout, Search
            menu bar) bilkul nahi — sirf chat ka apna header hai. */}
        <header className={chatPage ? "hidden" : "sticky top-0 z-20 border-b border-[#e8ece5] bg-white/95 shadow-[0_1px_8px_rgba(20,40,20,0.04)] backdrop-blur"}>
          <div className="flex items-center gap-3 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5 md:hidden">
              <button
                type="button"
                onClick={() => setMobileNavOpen((o) => !o)}
                aria-expanded={mobileNavOpen}
                aria-controls="portal-mobile-menu"
                aria-label={mobileNavOpen ? "Close portal menu" : "Open portal menu"}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[#e5e7eb] bg-white text-[#14532d] transition-transform active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  {mobileNavOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}
                </svg>
              </button>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[14px] font-extrabold text-[#1a2e1a]">{heading}</p>
                <p className="text-[11px] font-semibold text-[#8a978a]">{ROLE_LABEL[user.role]} Portal · AgriConnect</p>
              </div>
            </div>
            <div className="hidden shrink-0 md:block">
              <h1 className="text-[15px] font-extrabold tracking-tight text-[#1a2e1a]">{heading}</h1>
              <p className="text-[11px] font-medium text-[#8a978a]">{ROLE_LABEL[user.role]} Portal · AgriConnect</p>
            </div>
            <form
              className="mx-auto hidden w-full max-w-md md:block"
              role="search"
              onSubmit={(e) => { e.preventDefault(); window.location.href = mainHref; }}
            >
              <label className="relative block">
                <span className="sr-only">Search portal menu</span>
                <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa79a]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" />
                </svg>
                <input
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Search menu…"
                  aria-label="Search portal menu"
                  className="w-full rounded-full border border-[#e5e7eb] bg-[#f8faf7] py-2 pl-9 pr-4 text-[13px] text-[#1a2e1a] placeholder:text-[#9aa79a] focus:bg-white"
                />
              </label>
            </form>
            <div className="ml-auto flex items-center gap-2.5 md:ml-0">
              {isFarmer && (
                <button
                  type="button"
                  onClick={toggleLang}
                  aria-label={lang === "en" ? "Switch portal language to Urdu" : "Switch portal language to English"}
                  title={lang === "en" ? "Urdu mein dekhein" : "View in English"}
                  className="grid h-9 min-w-9 place-items-center rounded-full border border-[#e5e7eb] bg-white px-2 text-[13px] font-bold text-[#14532d] transition hover:bg-[#f0fdf4]"
                >
                  {lang === "en" ? <span className="font-urdu text-[12px] leading-none">اردو</span> : "EN"}
                </button>
              )}
              <NotificationsBell />
              <div className="hidden text-right sm:block">
                <p className="text-[13px] font-semibold leading-tight text-[#1a2e1a]">{user.name}</p>
                <p className="text-[11px] text-[#8a978a]">{ROLE_LABEL[user.role]}</p>
              </div>
              <span className="hidden h-9 w-9 place-items-center rounded-full bg-[#16a34a] text-sm font-bold text-white min-[420px]:grid" aria-hidden="true">
                {user.name?.charAt(0).toUpperCase() || "A"}
              </span>
              <button type="button" onClick={onLogout} className="rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-[13px] font-semibold text-[#41543f] md:hidden">
                Logout
              </button>
            </div>
          </div>
          <form
            className="px-4 pb-2.5 md:hidden"
            role="search"
            onSubmit={(e) => { e.preventDefault(); setMobileNavOpen(false); window.location.href = mainHref; }}
          >
            <label className="relative block">
              <span className="sr-only">Search portal menu</span>
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa79a]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" />
              </svg>
              <input
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search menu…"
                aria-label="Search portal menu"
                className="w-full rounded-full border border-[#e5e7eb] bg-[#f8faf7] py-2 pl-9 pr-4 text-[13px] text-[#1a2e1a] placeholder:text-[#9aa79a] focus:bg-white"
              />
            </label>
          </form>
        </header>

        {/* Mobile nav — HALF-page drawer (original design) */}
        {mobileNavOpen &&
          createPortal(
            <div className={`fixed inset-0 z-[70] ${chatPage ? "" : "md:hidden"}`} role="dialog" aria-modal="true" aria-label="Portal menu">
              <button
                type="button"
                aria-label="Close portal menu"
                onClick={() => setMobileNavOpen(false)}
                className="anim-fade absolute inset-0 h-full w-full cursor-default bg-[#0a2e16]/25"
              />
              <nav id="portal-mobile-menu" className="anim-drawer absolute inset-y-0 left-0 flex w-[72%] max-w-[340px] flex-col bg-white shadow-[18px_0_44px_rgba(20,83,45,0.28)]" aria-label="Portal">
                <div className="border-b border-[#f1f4ec] px-4 pb-3 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#9aa79a]">Menu</span>
                    <button
                      type="button"
                      onClick={() => setMobileNavOpen(false)}
                      aria-label="Close portal menu"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#e5e7eb] text-[#41543f] transition hover:bg-[#f4f8ec] active:scale-95"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                    </button>
                  </div>
                  <div className="mt-3 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#14532d] to-[#0b3d20] p-3.5 shadow-[0_10px_24px_rgba(11,61,32,0.3)]">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#f59e0b] to-[#d97706] text-lg font-extrabold text-white ring-2 ring-[#fbbf24]/70" aria-hidden="true">
                      {user.name?.charAt(0).toUpperCase() || "A"}
                    </span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-[15px] font-extrabold text-white">{user.name}</span>
                      <span className="mt-0.5 block text-[11.5px] font-bold text-[#fbbf24]">
                        {ROLE_LABEL[user.role]}{user.city ? ` · ${user.city}` : ""}
                      </span>
                      <span className="mt-1 flex items-center gap-1.5">
                        <span className="text-[11px] tracking-wide text-[#fbbf24]" aria-hidden="true">
                          {"★".repeat(Math.round(user.rating || 0))}{"☆".repeat(Math.max(0, 5 - Math.round(user.rating || 0)))}
                        </span>
                        <span className="text-[10.5px] font-medium text-[#a7c9b2]">{user.rating > 0 ? Number(user.rating).toFixed(1) : "New"}</span>
                        {user.verified && (
                          <span className="rounded-full bg-[#f59e0b] px-1.5 py-px text-[9.5px] font-extrabold uppercase tracking-wide text-white">✓ Verified</span>
                        )}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
                  <ul className="menu-stagger grid">
                    {visibleNav.map((n) => {
                      const act = isActive(n);
                      return (
                        <li key={n.href + n.label} className="border-b border-[#e3edd9]">
                          <Link
                            href={n.href}
                            onClick={() => setMobileNavOpen(false)}
                            aria-current={act ? "page" : undefined}
                            className={`relative flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13.5px] font-medium ${act ? "font-bold text-[#14532d]" : "text-[#5f7161]"}`}
                          >
                            {act && (
                              <span className="absolute left-0 top-1/2 h-7 w-[3.5px] -translate-y-1/2 rounded-full bg-gradient-to-b from-[#f59e0b] to-[#d97706]" aria-hidden="true" />
                            )}
                            <span className="grid h-8 w-8 shrink-0 place-items-center text-[#d97706]">
                              <NavIcon name={n.icon} className="h-[18px] w-[18px]" />
                            </span>
                            {navLabel(n, true)}
                            {n.label === "Messages" && chatUnread > 0 && (
                              <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-[#16a34a] px-1.5 text-[11px] font-extrabold text-white" aria-label={`${chatUnread} unread messages`}>
                                {chatUnread}
                              </span>
                            )}
                            <span className={`${n.label === "Messages" && chatUnread > 0 ? "" : "ml-auto"} text-lg leading-none opacity-60`} aria-hidden="true">›</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  {visibleNav.length === 0 && (
                    <p className="px-2 py-3 text-[12px] leading-relaxed text-[#8a978a]">No menu item matches “{menuSearch}”. Clear the search above to see the full menu.</p>
                  )}
                </div>
                <div className="border-t-2 border-[#e3edd9] px-3 py-2">
                  <div className="menu-stagger grid">
                    {helpItem && (
                      <Link href={helpItem.href} onClick={() => setMobileNavOpen(false)} className="flex w-full items-center gap-2.5 border-b border-[#e3edd9] px-3 py-2.5 text-left text-[13.5px] font-semibold text-[#41543f]">
                        <span className="grid h-8 w-8 shrink-0 place-items-center text-[#d97706]">
                          <NavIcon name="help" className="h-[18px] w-[18px]" />
                        </span>
                        Help &amp; Support
                        <span className="ml-auto text-lg leading-none opacity-60" aria-hidden="true">›</span>
                      </Link>
                    )}
                    {settingsItem && (
                      <Link href={settingsItem.href} onClick={() => setMobileNavOpen(false)} className="relative flex w-full items-center gap-2.5 border-b border-[#e3edd9] px-3 py-2.5 text-left text-[13.5px] font-semibold text-[#41543f]">
                        <span className="grid h-8 w-8 shrink-0 place-items-center text-[#d97706]">
                          <NavIcon name="gear" className="h-[18px] w-[18px]" />
                        </span>
                        Settings
                        <span className="ml-auto text-lg leading-none opacity-60" aria-hidden="true">›</span>
                      </Link>
                    )}
                    <button type="button" onClick={onLogout} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[13.5px] font-bold text-[#b91c1c]">
                      <span className="grid h-8 w-8 shrink-0 place-items-center">
                        <NavIcon name="logout" className="h-[18px] w-[18px]" />
                      </span>
                      Logout
                    </button>
                  </div>
                </div>
              </nav>
            </div>,
            document.body
          )}
        <main className={chatPage ? "portal-main h-full w-full" : "portal-main anim-page mx-auto w-full max-w-6xl bg-white px-4 py-5"}>{pageChildren(children, sectionIds, activeId)}</main>
        {/* Chat page ke neeche koi footer / AgriConnect logo nahi —
            input bar hi screen ke aakhir mein chipka rehta hai. */}
        <footer className={chatPage ? "hidden" : "border-t border-[#e8ece5] bg-white"}>
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-2 px-4 py-4 sm:flex-row sm:justify-between">
            <LeafLogo />
            <p className="text-center text-[11px] text-[#8a978a]">Smart Agriculture. Stronger Farmers.</p>
            <p className="text-center text-[11px] text-[#8a978a]">© 2025 AgriConnect. All rights reserved.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
