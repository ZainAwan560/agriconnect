"use client";
// Public navbar — ORIGINAL preview wala: VIP gold strip, icon wale nav
// buttons (Home active = dark green pill), Marketplace dropdown
// (menu-stagger line-by-line), gradient Sign Up, aur mobile par
// HALF-page drawer (72% wide, max 340px) jisme options line-by-line
// aate hain, neeche AgriConnect tagline ke upar Login / Sign Up —
// phone ki navigation bar se clear (pb-safe jaisi padding ke saath).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LeafLogo from "./LeafLogo";

const CATEGORIES = ["All", "Wheat", "Rice", "Corn", "Potatoes", "Tomatoes", "Onions"];

export default function SiteHeader() {
  const pathname = usePathname();
  const active = pathname === "/marketplace" ? "market" : "home";
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = () => setMobileOpen(false);
  const navBtn =
    "flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 hover:-translate-y-px";

  // Drawer khula ho to: Escape band kare, page peeche still rahe,
  // desktop width par khud band ho jaye.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => { if (e.key === "Escape") setMobileOpen(false); };
    const onResize = () => { if (window.innerWidth >= 1024) setMobileOpen(false); };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#e3edd8] bg-white/95 shadow-[0_4px_24px_rgba(20,83,45,0.1)] backdrop-blur">
        <div className="gold-strip h-1" aria-hidden="true" />
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-x-3 px-4 py-2.5">
          <Link href="/" aria-label="AgriConnect home" className="shrink-0 py-1">
            <LeafLogo />
          </Link>
          <nav className="hidden items-center justify-center gap-1 lg:flex" aria-label="Main">
            <Link
              href="/"
              aria-current={active === "home" ? "page" : undefined}
              className={`${navBtn} ${active === "home" ? "bg-[#14532d] text-white shadow" : "text-[#1a2e1a] hover:bg-[#eef6e4]"}`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M12 3 2.5 11h2.7v9h5.3v-5.5h3V20h5.3v-9h2.7L12 3Z" /></svg>
              Home
            </Link>
            <div className="relative">
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
                className={`${navBtn} ${active === "market" ? "bg-[#14532d] text-white shadow" : "text-[#1a2e1a] hover:bg-[#eef6e4]"}`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" /></svg>
                Marketplace
                <span aria-hidden="true" className="text-[10px]">▾</span>
              </button>
              {menuOpen && (
                <div className="menu-stagger absolute left-0 top-full z-40 mt-2 w-52 overflow-hidden rounded-2xl border border-[#dce8d2] bg-white py-1.5 shadow-xl">
                  {CATEGORIES.map((c) => (
                    <Link
                      key={c}
                      href={`/marketplace?category=${c}`}
                      onClick={() => setMenuOpen(false)}
                      className="block w-full px-4 py-2.5 text-left text-sm font-medium text-[#1a2e1a] hover:bg-[#f0fdf4]"
                    >
                      {c === "All" ? "All Crops" : c}
                    </Link>
                  ))}
                  <Link
                    href="/marketplace?urgent=1"
                    onClick={() => setMenuOpen(false)}
                    className="block w-full border-t border-[#eef3e6] px-4 py-2.5 text-left text-sm font-semibold text-[#b91c1c] hover:bg-[#fef2f2]"
                  >
                    Urgent Sales
                  </Link>
                </div>
              )}
            </div>
            <Link href="/#how" className={`${navBtn} text-[#1a2e1a] hover:bg-[#eef6e4]`}>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9.5 18h5M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.7 1 1.3 1 2.5h6c0-1.2.2-1.8 1-2.5A6 6 0 0 0 12 3Z" /></svg>
              How It Works
            </Link>
            <Link href="/#about" className={`${navBtn} text-[#1a2e1a] hover:bg-[#eef6e4]`}>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M8 11a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Zm8 0a3.5 3.5 0 1 1 1.5-6.7A4.5 4.5 0 0 1 16 11ZM2 20c0-3 2.7-5 6-5s6 2 6 5v1H2v-1Zm15.6.6c-.3-2.3-1.6-3.9-3.6-4.8 1-.4 2.1-.6 3-.6 2.8 0 5 1.7 5 4.4v1h-4.4Z" /></svg>
              About
            </Link>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/login"
              className="btn-premium hidden items-center gap-2 rounded-full border-2 border-[#14532d] bg-white px-5 py-2 text-sm font-bold text-[#14532d] transition-colors hover:bg-[#f0fdf4] sm:flex"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h13" /></svg>
              Login
            </Link>
            <Link
              href="/register"
              className="btn-premium hidden items-center gap-2 rounded-full bg-gradient-to-r from-[#14532d] to-[#16a34a] px-5 py-2 text-sm font-bold text-white shadow transition-colors hover:from-[#16a34a] hover:to-[#14532d] sm:flex"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M9 11a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7ZM2 20c0-3.3 3-5.5 7-5.5s7 2.2 7 5.5V21H2v-1Zm16.5-9.5v3h3v2h-3v3h-2v-3h-3v-2h3v-3h2Z" /></svg>
              Sign Up
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-expanded={mobileOpen}
              aria-controls="site-mobile-menu"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              className="grid h-11 w-11 place-items-center rounded-full border-2 border-[#14532d] text-[#14532d] transition-colors hover:bg-[#f0fdf4] lg:hidden"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu — HALF-page drawer: left se slide-in, peeche page
          halki dim ke saath dikhta hai; dim side par tap / Escape /
          koi option drawer band kar deta hai. */}
      {mobileOpen &&
        createPortal(
          <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Site menu">
            <button
              type="button"
              aria-label="Close menu"
              onClick={closeMobile}
              className="anim-fade absolute inset-0 h-full w-full cursor-default bg-[#0a2e16]/25"
            />
            <div id="site-mobile-menu" className="anim-drawer absolute inset-y-0 left-0 flex w-[72%] max-w-[340px] flex-col bg-white shadow-[18px_0_44px_rgba(20,83,45,0.28)]">
              <div className="border-b border-[#eef3e6] px-4 pb-3 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#9aa79a]">Menu</span>
                  <button
                    type="button"
                    onClick={closeMobile}
                    aria-label="Close menu"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#dce8d2] text-[#14532d] transition hover:bg-[#f0fdf4] active:scale-95"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </div>
                <div className="mt-2.5">
                  <LeafLogo />
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
                <nav className="menu-stagger grid" aria-label="Mobile">
                  <Link href="/" onClick={closeMobile} aria-current={active === "home" ? "page" : undefined} className={`relative flex items-center gap-3 border-b border-[#e3edd9] px-4 py-3 text-left text-[15px] font-bold ${active === "home" ? "text-[#14532d]" : "text-[#1a2e1a]"}`}>
                    {active === "home" && (
                      <span className="absolute left-0 top-1/2 h-7 w-[3.5px] -translate-y-1/2 rounded-full bg-gradient-to-b from-[#f59e0b] to-[#d97706]" aria-hidden="true" />
                    )}
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#d97706]" fill="currentColor" aria-hidden="true"><path d="M12 3 2.5 11h2.7v9h5.3v-5.5h3V20h5.3v-9h2.7L12 3Z" /></svg>
                    Home
                  </Link>
                  <p className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#5f7161]">Marketplace</p>
                  <div className="grid px-1">
                    {CATEGORIES.map((c) => (
                      <Link
                        key={c}
                        href={`/marketplace?category=${c}`}
                        onClick={closeMobile}
                        className="flex items-center border-b border-[#e3edd9] px-4 py-2.5 text-left text-sm font-semibold text-[#14532d]"
                      >
                        {c === "All" ? "All Crops" : c}
                        <span className="ml-auto text-base leading-none text-[#d97706]" aria-hidden="true">›</span>
                      </Link>
                    ))}
                    <Link href="/marketplace?urgent=1" onClick={closeMobile} className="border-b border-[#e3edd9] px-4 py-2.5 text-left text-sm font-bold text-[#b91c1c]">
                      Urgent Sales
                    </Link>
                    <Link href="/marketplace" onClick={closeMobile} className="border-b border-[#e3edd9] px-4 py-2.5 text-left text-sm font-bold text-[#14532d]">
                      Open Marketplace →
                    </Link>
                  </div>
                  <Link href="/#how" onClick={closeMobile} className="flex items-center gap-3 border-b border-[#e3edd9] px-4 py-3 text-left text-[15px] font-bold text-[#1a2e1a]">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#d97706]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9.5 18h5M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.7 1 1.3 1 2.5h6c0-1.2.2-1.8 1-2.5A6 6 0 0 0 12 3Z" /></svg>
                    How It Works
                  </Link>
                  <Link href="/#about" onClick={closeMobile} className="flex items-center gap-3 border-b border-[#e3edd9] px-4 py-3 text-left text-[15px] font-bold text-[#1a2e1a]">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#d97706]" fill="currentColor" aria-hidden="true"><path d="M8 11a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Zm8 0a3.5 3.5 0 1 1 1.5-6.7A4.5 4.5 0 0 1 16 11ZM2 20c0-3 2.7-5 6-5s6 2 6 5v1H2v-1Zm15.6.6c-.3-2.3-1.6-3.9-3.6-4.8 1-.4 2.1-.6 3-.6 2.8 0 5 1.7 5 4.4v1h-4.4Z" /></svg>
                    About
                  </Link>
                </nav>
              </div>
              {/* Drawer footer: tagline Login / Sign Up ke UPAR hai,
                  buttons phone ki navigation bar se clear rehte hain. */}
              <div className="border-t-2 border-[#e3edd9] px-3 pb-3 pt-2">
                <Link href="/#how" onClick={closeMobile} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px] font-semibold text-[#41543f]">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#d97706]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" /><path d="M9.6 9.2A2.6 2.6 0 1 1 12 11.9v1.3" /><path d="M12 16.8h.01" /></svg>
                  Help — How It Works
                  <span className="ml-auto text-lg leading-none opacity-60" aria-hidden="true">›</span>
                </Link>
                <div className="px-1 pb-1 pt-1 text-center">
                  <p className="text-[13px] font-extrabold tracking-wide text-[#14532d]">AgriConnect <span className="font-bold text-[#d97706]">· Grow Together</span></p>
                  <p className="mt-0.5 text-[11px] font-medium leading-snug text-[#5f7161]">Pakistan&apos;s trusted farm marketplace — farmer se seedha buyer tak, bina middleman.</p>
                </div>
                <div className="grid grid-cols-2 gap-2 px-1 pb-1 pt-2 sm:hidden" style={{ paddingBottom: "max(0.25rem, env(safe-area-inset-bottom))" }}>
                  <Link href="/login" onClick={closeMobile} className="rounded-full border-2 border-[#14532d] py-3 text-center text-sm font-bold text-[#14532d]">Login</Link>
                  <Link href="/register" onClick={closeMobile} className="rounded-full bg-[var(--accent)] py-3 text-center text-sm font-bold text-[var(--on-accent)]">Sign Up</Link>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
