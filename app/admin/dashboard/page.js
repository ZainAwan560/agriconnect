// Admin portal — sirf hidden /admin/login se. Users, crops, orders,
// payments (held vs released), mandi & weather, analytics overview.
// Fully English.
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";

const NAV = [
  { href: "/admin/dashboard", label: "Overview", icon: "⌂" },
  { href: "/admin/dashboard#crops", label: "Crops", icon: "🌾" },
  { href: "/admin/dashboard#mandi", label: "Mandi & Weather", icon: "📈" },
];

export default function AdminDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [listings, setListings] = useState([]);
  const [mandi, setMandi] = useState([]);
  const [wh, setWh] = useState({ warehouses: [], stock: [] });
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user));
    fetch("/api/listings").then((r) => r.json()).then((d) => setListings(d.listings || []));
    fetch("/api/mandi").then((r) => r.json()).then((d) => setMandi(d.rates || []));
    fetch("/api/warehouses").then((r) => r.json()).then((d) => setWh(d));
  }, []);
  if (!me) return <p className="p-6 text-sm">Loading…</p>;
  return (
    <PortalShell user={me} nav={NAV} onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Live Crops" value={listings.length} />
        <StatCard label="Warehouses" value={wh.warehouses.length} />
        <StatCard label="Stock Rows" value={wh.stock.length} />
        <StatCard label="Mandi Rates" value={mandi.length} />
      </div>
      <h3 id="crops" className="mt-6 font-extrabold">Marketplace Crops</h3>
      <div className="mt-2 space-y-2">
        {listings.map((l) => <p key={l._id} className="flex justify-between rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm"><span className="font-semibold">{l.crop} · {l.city} · {l.seller?.name}</span><span className="font-bold text-[#14532d]">Rs. {l.pricePerKg}/kg</span></p>)}
      </div>
      <h3 id="mandi" className="mt-6 font-extrabold">Mandi Rates (live)</h3>
      <div className="mt-2 space-y-2">
        {mandi.map((r) => <p key={r._id} className="flex justify-between rounded-xl border border-[#e8ece5] px-3 py-2 text-sm"><span>{r.crop} · {r.city}</span><b>Rs. {r.ratePerKg}/kg</b></p>)}
      </div>
    </PortalShell>
  );
}
