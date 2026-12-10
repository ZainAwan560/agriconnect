// Warehouse Manager portal — capacity cards, booking requests,
// live stock with AGC-STK codes + freshness + expiry alerts.
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";

const NAV = [
  { href: "/warehouse/dashboard", label: "Stock", icon: "🏭" },
  { href: "/warehouse/dashboard#bookings", label: "Booking Requests", icon: "📥" },
];

export default function WarehouseDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [data, setData] = useState({ warehouses: [], stock: [] });
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user));
    fetch("/api/warehouses").then((r) => r.json()).then((d) => setData(d));
  }, []);
  if (!me) return <p className="p-6 text-sm">Loading your portal…</p>;
  const used = data.stock.reduce((s, x) => s + x.quantityKg, 0);
  const total = data.warehouses.reduce((s, w) => s + w.capacityKg, 0);
  const alerts = data.stock.filter((s) => s.freshness < 70);
  return (
    <PortalShell user={me} nav={NAV} onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total Capacity" value={`${total.toLocaleString()} kg`} />
        <StatCard label="Stored" value={`${used.toLocaleString()} kg`} />
        <StatCard label="Free Space" value={`${(total - used).toLocaleString()} kg`} />
        <StatCard label="Expiry Alerts" value={alerts.length} />
      </div>
      <h3 className="mt-6 font-extrabold">Live Stock</h3>
      <div className="mt-2 space-y-2">
        {data.stock.map((s) => (
          <p key={s._id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm">
            <span className="font-semibold">{s.crop} · {s.quantityKg.toLocaleString()} kg · Owner: {s.owner?.name}</span>
            <span className="font-bold text-[#14532d]">AGC-STK-{String(s._id).slice(-6).toUpperCase()} · Freshness {s.freshness}%{s.freshness < 70 ? " ⚠️ Expiry alert" : ""}</span>
          </p>
        ))}
        {!data.stock.length && <p className="text-sm text-[#5f7161]">No stock stored yet.</p>}
      </div>
      <h3 id="bookings" className="mt-6 font-extrabold">Warehouses</h3>
      <div className="mt-2 space-y-2">
        {data.warehouses.map((w) => <p key={w._id} className="rounded-xl border border-[#e8ece5] px-3 py-2 text-sm"><b>{w.name}</b> · {w.city} · {w.address} · Capacity {w.capacityKg.toLocaleString()} kg</p>)}
      </div>
    </PortalShell>
  );
}
