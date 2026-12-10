"use client";
// Ndugu-style clean white portal shell — light white sidebar, top par
// search (sidebar menu ko live filter karta hai), notifications bell,
// user chip. Farmer, Buyer, Loader, Warehouse, Admin — sab isi shell se.
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LeafLogo from "./LeafLogo";

export default function PortalShell({ user, nav, children, onLogout }) {
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const [drawer, setDrawer] = useState(false);
  const items = useMemo(() => nav.filter((n) => n.label.toLowerCase().includes(q.toLowerCase())), [nav, q]);
  const list = (cls) => (
    <nav className={`menu-stagger grid gap-1 ${cls}`} aria-label="Portal">
      {items.map((n) => (
        <Link key={n.href + n.label} href={n.href} onClick={() => setDrawer(false)}
          className={`flex items-center gap-2.5 rounded-full px-3 py-2 text-[13px] font-semibold ${pathname === n.href ? "bg-[#dcfce7] text-[#14532d]" : "text-[#334155] hover:bg-[#f0fdf4]"}`}>
          <span className={`grid h-6 w-6 place-items-center rounded-full text-xs ${pathname === n.href ? "bg-white" : "bg-[#eef6e4]"}`}>{n.icon}</span>
          {n.label}
          {n.urdu && <span className="font-urdu ml-auto text-[11px] text-[#5f7161]">{n.urdu}</span>}
        </Link>
      ))}
    </nav>
  );
  return (
    <div className="min-h-screen bg-white text-[#1a2e1a]">
      <aside className="fixed inset-y-0 left-0 hidden w-[232px] border-r border-[#e8ece5] bg-white p-4 lg:block">
        <LeafLogo />
        <div className="mt-5">{list("")}</div>
        <div className="absolute bottom-4 left-4 right-4 rounded-2xl border border-[#e8ece5] p-3 text-sm">
          <p className="font-bold">{user.name}</p>
          <p className="text-xs capitalize text-[#5f7161]">{user.role} · ★ {user.rating || 0}</p>
          <button type="button" onClick={onLogout} className="mt-2 w-full rounded-full bg-[#14532d] py-1.5 text-xs font-bold text-white">Logout</button>
        </div>
      </aside>
      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[#e8ece5] bg-white px-4 py-3">
          <button type="button" aria-label="Open menu" onClick={() => setDrawer((d) => !d)} className="grid h-10 w-10 place-items-center rounded-full border lg:hidden">☰</button>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search menu…" aria-label="Search menu"
            className="mx-auto w-full max-w-md rounded-full border border-[#dce8d2] px-4 py-2 text-sm" />
          <span className="hidden items-center gap-2 text-sm font-semibold sm:flex">🔔 <span className="grid h-8 w-8 place-items-center rounded-full bg-[#dcfce7] font-bold text-[#14532d]">{user.name?.[0] || "A"}</span>{user.name}</span>
        </header>
        {drawer && <div className="anim-menu border-b bg-white p-4 lg:hidden">{list("")}</div>}
        <main className="portal-main mx-auto w-full max-w-7xl px-4 py-5">{children}</main>
      </div>
    </div>
  );
}
