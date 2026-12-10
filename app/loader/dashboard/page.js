// Loader portal — open jobs, my deliveries, status buttons
// (Picked Up -> On The Way -> Delivered), live location, rates.
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";

const NAV = [
  { href: "/loader/dashboard", label: "Jobs", icon: "🚚" },
  { href: "/loader/dashboard#mine", label: "My Deliveries", icon: "📦" },
  { href: "/loader/dashboard#rates", label: "Rates & Vehicle", icon: "₨" },
];
const NEXT = { accepted: "picked_up", picked_up: "on_the_way", on_the_way: "delivered" };
const LABEL = { picked_up: "Picked Up", on_the_way: "On The Way", delivered: "Delivered" };

export default function LoaderDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const load = () => fetch("/api/deliveries").then((r) => r.json()).then((d) => setDeliveries(d.deliveries || []));
  useEffect(() => { fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user)); load(); }, []);
  if (!me) return <p className="p-6 text-sm">Loading your portal…</p>;
  const mine = deliveries.filter((d) => d.loader === me._id);
  async function advance(d) {
    const status = d.status === "available" ? "accepted" : NEXT[d.status];
    if (!status) return;
    await fetch("/api/deliveries", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deliveryId: d._id, status }) });
    load();
  }
  return (
    <PortalShell user={me} nav={NAV} onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open Jobs" value={deliveries.filter((d) => d.status === "available").length} />
        <StatCard label="My Deliveries" value={mine.length} />
        <StatCard label="Delivered" value={mine.filter((d) => d.status === "delivered").length} />
        <StatCard label="My Rate" value={me.ratePerKg ? `Rs. ${me.ratePerKg}/kg` : "Not set"} />
      </div>
      <h3 className="mt-6 font-extrabold">Delivery Jobs</h3>
      <div className="mt-2 space-y-2">
        {deliveries.map((d) => (
          <div key={d._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] p-4">
            <div className="text-sm">
              <p className="font-bold">{d.crop} · {d.quantityKg.toLocaleString()} kg</p>
              <p className="text-[#5f7161]">Pickup: {d.pickupAddress || d.fromCity} → Deliver: {d.deliveryAddress || d.toCity}</p>
              <p className="text-xs font-semibold text-[#14532d]">Status: {d.status}{d.currentLocation ? ` · 📍 ${d.currentLocation}` : ""}</p>
            </div>
            {(d.status === "available" || NEXT[d.status]) && (
              <button type="button" onClick={() => advance(d)} className="rounded-full bg-[#14532d] px-4 py-2 text-sm font-bold text-white">
                {d.status === "available" ? "Accept Job" : LABEL[NEXT[d.status]]}
              </button>
            )}
          </div>
        ))}
        {!deliveries.length && <p className="text-sm text-[#5f7161]">No jobs right now.</p>}
      </div>
      <p id="rates" className="mt-6 rounded-2xl bg-[#f4f8ec] p-4 text-sm">Vehicle: <b>{me.vehicleType || "Not set"}</b> · Capacity: <b>{me.vehicleCapacityKg || 0} kg</b> · Rate: <b>Rs. {me.ratePerKg || 0}/kg</b> — ye profile se set hota hai.</p>
    </PortalShell>
  );
}
