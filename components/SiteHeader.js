"use client";
// Public navbar — VIP gold strip, Marketplace dropdown, mobile
// hamburger jisme saare options line-by-line (menu-stagger) aate hain.
import { useState } from "react";
import Link from "next/link";
import LeafLogo from "./LeafLogo";

const CATEGORIES = ["All", "Wheat", "Rice", "Corn", "Potatoes", "Tomatoes", "Onions", "Others"];

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 border-b border-[#e3edd8] bg-white/95 shadow backdrop-blur">
      <div className="gold-strip h-1" aria-hidden="true" />
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-2.5">
        <Link href="/" aria-label="AgriConnect home"><LeafLogo /></Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          <Link className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-[#eef6e4]" href="/">Home</Link>
          <div className="relative">
            <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)} className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-[#eef6e4]">
              Marketplace ▾
            </button>
            {menuOpen && (
              <div className="menu-stagger absolute left-0 top-full z-40 mt-2 w-52 rounded-2xl border bg-white py-1.5 shadow-xl">
                {CATEGORIES.map((c) => (
                  <Link key={c} href={`/marketplace?category=${c}`} onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm font-medium hover:bg-[#f0fdf4]">
                    {c === "All" ? "All Crops" : c}
                  </Link>
                ))}
                <Link href="/marketplace?urgent=1" onClick={() => setMenuOpen(false)} className="block border-t px-4 py-2.5 text-sm font-semibold text-[#b91c1c] hover:bg-[#fef2f2]">Urgent Sales</Link>
              </div>
            )}
          </div>
          <Link className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-[#eef6e4]" href="/#how">How It Works</Link>
          <Link className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-[#eef6e4]" href="/#about">About</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="btn-premium hidden rounded-full border-2 border-[#14532d] px-5 py-2 text-sm font-bold text-[#14532d] sm:block">Login</Link>
          <Link href="/register" className="btn-premium hidden rounded-full bg-[#14532d] px-5 py-2 text-sm font-bold text-white sm:block">Sign Up</Link>
          <button type="button" aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} onClick={() => setMobileOpen((o) => !o)} className="grid h-11 w-11 place-items-center rounded-full border-2 border-[#14532d] text-[#14532d] lg:hidden">☰</button>
        </div>
      </div>
      {mobileOpen && (
        <div className="anim-menu border-t bg-white px-4 pb-5 pt-3 lg:hidden">
          <nav className="menu-stagger grid gap-1" aria-label="Mobile">
            <Link href="/" className="rounded-xl px-4 py-3 font-bold hover:bg-[#eef6e4]">Home</Link>
            {CATEGORIES.map((c) => (
              <Link key={c} href={`/marketplace?category=${c}`} className="rounded-xl bg-[#f4f8ec] px-4 py-2.5 text-sm font-semibold text-[#14532d]">{c === "All" ? "All Crops" : c}</Link>
            ))}
            <Link href="/marketplace?urgent=1" className="rounded-xl bg-[#fef2f2] px-4 py-2.5 text-sm font-bold text-[#b91c1c]">Urgent Sales</Link>
            <Link href="/login" className="mt-2 rounded-xl px-4 py-3 font-bold">Login</Link>
            <Link href="/register" className="rounded-xl bg-[#14532d] px-4 py-3 font-bold text-white">Sign Up</Link>
          </nav>
        </div>
      )}
    </header>
  );
}
