// Loader portal — ORIGINAL preview wala: stat cards, Delivery Jobs
// (Accept → Picked Up → On The Way → Delivered, live location),
// My Deliveries, Earnings, Rates & Vehicle card.
// Fully English.
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";
import ChatPanel from "@/components/ChatPanel";
import { fmt } from "@/lib/format";

const NAV = [
  { href: "/loader/dashboard", label: "Available Jobs", icon: "clipboard" },
  { href: "/loader/dashboard#mine", label: "My Deliveries", icon: "truck" },
  { href: "/loader/dashboard#earnings", label: "Earnings", icon: "wallet" },
  { href: "/loader/dashboard#messages", label: "Messages", icon: "chat" },
  { href: "/loader/dashboard#rates", label: "My Rates & Vehicle", icon: "gauge" },
];
const NEXT = { accepted: "picked_up", picked_up: "on_the_way", on_the_way: "delivered" };
const LABEL = { picked_up: "Picked Up", on_the_way: "On The Way", delivered: "Delivered" };
const STATUS = { available: "Available Job", accepted: "Accepted", picked_up: "Picked Up", on_the_way: "On The Way", delivered: "Delivered" };

function JobRow({ d, onAdvance }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] bg-white p-4 shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
      <div className="text-sm">
        <p className="font-bold">{d.crop} · {d.quantityKg.toLocaleString()} kg</p>
        <p className="text-[#5f7161]">Pickup: {d.pickupAddress || d.fromCity} → Deliver: {d.deliveryAddress || d.toCity}</p>
        <p className="text-xs font-semibold text-[#14532d]">Status: {STATUS[d.status] || d.status}{d.currentLocation ? ` · 📍 ${d.currentLocation}` : ""}{d.fee ? ` · Fee ${fmt(d.fee)}` : ""}</p>
      </div>
      {(d.status === "available" || NEXT[d.status]) && (
        <button type="button" onClick={() => onAdvance(d)} className="btn-premium rounded-full bg-[#14532d] px-4 py-2 text-sm font-bold text-white">
          {d.status === "available" ? "Accept Job" : LABEL[NEXT[d.status]]}
        </button>
      )}
    </div>
  );
}

export default function LoaderDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const load = () => fetch("/api/deliveries").then((r) => r.json()).then((d) => setDeliveries(d.deliveries || []));
  useEffect(() => { fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user)); load(); }, []);
  if (!me) return <p className="p-6 text-sm">Loading your portal…</p>;
  const mine = deliveries.filter((d) => d.loader === me._id);
  const done = mine.filter((d) => d.status === "delivered");
  const earned = done.reduce((s, d) => s + (d.fee || 0), 0);
  async function advance(d) {
    const status = d.status === "available" ? "accepted" : NEXT[d.status];
    if (!status) return;
    await fetch("/api/deliveries", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deliveryId: d._id, status }) });
    load();
  }
  return (
    <PortalShell user={me} nav={NAV} title="Available Jobs" onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open Jobs" value={deliveries.filter((d) => d.status === "available").length} hint="Waiting for a loader" />
        <StatCard label="My Deliveries" value={mine.length} hint="Jobs you accepted" />
        <StatCard label="Delivered" value={done.length} hint="Completed trips" />
        <StatCard label="My Rate" value={me.ratePerKg ? `Rs. ${me.ratePerKg}/kg` : "Not set"} hint={me.vehicleType || "Set your vehicle in your profile"} />
      </div>

      <h3 className="mt-6 font-extrabold">Open Jobs — Delivery Jobs</h3>
      <p className="mt-1 text-sm text-[#5f7161]">Buyer order hote hi job yahan aati hai. Accept karein, phir Picked Up → On The Way → Delivered.</p>
      <div className="mt-2 space-y-2">
        {deliveries.map((d) => <JobRow key={d._id} d={d} onAdvance={advance} />)}
        {!deliveries.length && <p className="text-sm text-[#5f7161]">No jobs right now.</p>}
      </div>

      <section id="mine" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">My Deliveries</h2>
        <div className="mt-2 space-y-2">
          {mine.map((d) => <JobRow key={d._id} d={d} onAdvance={advance} />)}
          {!mine.length && <p className="text-sm text-[#5f7161]">You have not accepted any job yet.</p>}
        </div>
      </section>

      <section id="earnings" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Earnings</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <StatCard label="Total Earned" value={fmt(earned)} hint="From completed deliveries" />
          <StatCard label="Deliveries Completed" value={done.length} hint={`${mine.length} jobs accepted in total`} />
        </div>
      </section>

      <section id="messages" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Messages</h2>
        <div className="mt-3"><ChatPanel me={me} /></div>
      </section>

      <section id="rates" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">My Rates &amp; Vehicle</h2>
        <p className="mt-2 rounded-2xl bg-[#f4f8ec] p-4 text-sm">Vehicle: <b>{me.vehicleType || "Not set"}</b> · Capacity: <b>{me.vehicleCapacityKg || 0} kg</b> · Rate: <b>Rs. {me.ratePerKg || 0}/kg</b> — buyers compare loader rates and choose; your rate is shown on every job offer.</p>
      </section>

    </PortalShell>
  );
}
