// Admin portal — sirf hidden /admin/login se. ORIGINAL preview wala
// overview: stat cards, Marketplace Crops, Mandi & Weather, Warehouses.
// Fully English.
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";
import AiAssistant from "@/components/AiAssistant";
import { fmt } from "@/lib/format";

const NAV = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "grid" },
  { href: "/admin/dashboard#crops", label: "Crops Management", icon: "sprout" },
  { href: "/admin/dashboard#mandi", label: "Mandi & Weather", icon: "cloud" },
  { href: "/admin/dashboard#warehouses", label: "Warehouses", icon: "warehouse" },
  { href: "/admin/dashboard#ai", label: "AI Assistant", icon: "spark" },
];

export default function AdminDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [listings, setListings] = useState([]);
  const [mandi, setMandi] = useState([]);
  const [weather, setWeather] = useState([]);
  const [wh, setWh] = useState({ warehouses: [], stock: [] });
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user));
    fetch("/api/listings").then((r) => r.json()).then((d) => setListings(d.listings || []));
    fetch("/api/mandi").then((r) => r.json()).then((d) => setMandi(d.rates || []));
    fetch("/api/weather").then((r) => r.json()).then((d) => setWeather(d.alerts || [])).catch(() => {});
    fetch("/api/warehouses").then((r) => r.json()).then((d) => setWh(d));
  }, []);
  if (!me) return <p className="p-6 text-sm">Loading…</p>;
  const storedKg = wh.stock.reduce((s, x) => s + x.quantityKg, 0);
  const urgentLive = listings.filter((l) => l.urgent).length;
  return (
    <PortalShell user={me} nav={NAV} title="Dashboard" onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active Crop Listings" value={listings.length} hint="Live on the marketplace" />
        <StatCard label="Urgent Sales Live" value={urgentLive} hint="Spoiling crops selling fast" />
        <StatCard label="Warehouses" value={wh.warehouses.length} hint={`${storedKg.toLocaleString()} kg stored in total`} />
        <StatCard label="Mandi Rates" value={mandi.length} hint="Reference rates by crop & city" />
      </div>

      <section id="crops" className="mt-8 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Marketplace Crops</h2>
        <div className="mt-2 space-y-2">
          {listings.map((l) => (
            <p key={l._id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm">
              <span className="font-semibold">{l.crop} · {l.city} · {l.seller?.name || "Farmer"}{l.urgent ? " · 🔥 Urgent" : ""}</span>
              <span className="font-bold text-[#14532d]">{fmt(l.pricePerKg)}/kg · {l.quantityKg.toLocaleString()} kg</span>
            </p>
          ))}
          {!listings.length && <p className="text-sm text-[#5f7161]">No live crops right now.</p>}
        </div>
      </section>

      <section id="mandi" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Mandi Rates (live)</h2>
        <div className="mt-2 space-y-2">
          {mandi.map((r) => <p key={r._id} className="flex justify-between rounded-xl border border-[#e8ece5] px-3 py-2 text-sm"><span>{r.crop} · {r.city}</span><b>{fmt(r.ratePerKg)}/kg</b></p>)}
          {!mandi.length && <p className="text-sm text-[#5f7161]">No mandi rates set.</p>}
        </div>
        <h3 className="mt-6 font-extrabold">Weather Alerts</h3>
        <div className="mt-2 space-y-2">
          {weather.map((a) => (
            <p key={a._id} className="rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm"><b>{a.title}</b> · {a.city === "All" ? "All Pakistan" : a.city} — {a.message}</p>
          ))}
          {!weather.length && <p className="text-sm text-[#5f7161]">No weather alerts.</p>}
        </div>
      </section>

      <section id="warehouses" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Warehouses</h2>
        <div className="mt-2 space-y-2">
          {wh.warehouses.map((w) => <p key={w._id} className="rounded-xl border border-[#e8ece5] px-3 py-2 text-sm"><b>{w.name}</b> · {w.city} · {w.address} · Capacity {w.capacityKg.toLocaleString()} kg</p>)}
          {!wh.warehouses.length && <p className="text-sm text-[#5f7161]">No warehouses yet.</p>}
        </div>
      </section>

      <div id="ai" className="mt-10 scroll-mt-24"><AiAssistant audience="admin" /></div>
    </PortalShell>
  );
}
