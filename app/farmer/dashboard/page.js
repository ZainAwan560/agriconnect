// Farmer portal — simple & clean: welcome, 4 stat cards, weather line,
// bara Add Crop button, pending bids, latest crops. (Urdu sirf yahan,
// halki si — baaki portals fully English.)
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";

const NAV = [
  { href: "/farmer/dashboard", label: "Dashboard", icon: "⌂", urdu: "ڈیش بورڈ" },
  { href: "/farmer/dashboard#add", label: "Add Crop", icon: "+", urdu: "فصل شامل کریں" },
  { href: "/marketplace", label: "Marketplace", icon: "▦" },
  { href: "/farmer/dashboard#orders", label: "Orders & Payments", icon: "₨", urdu: "آرڈر اور ادائیگی" },
];

export default function FarmerDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [listings, setListings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ crop: "", category: "Wheat", quantityKg: "", pricePerKg: "", city: "", freshness: 95, urgent: false, autoAcceptTotal: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user));
    fetch("/api/listings").then((r) => r.json()).then((d) => setListings((d.listings || [])));
    fetch("/api/orders").then((r) => r.json()).then((d) => setOrders(d.orders || [])).catch(() => {});
  }, []);
  if (!me) return <p className="p-6 text-sm">Loading your portal…</p>;
  const mine = listings.filter((l) => l.seller?._id === me._id || l.seller === me._id);
  const earned = orders.filter((o) => o.paymentStatus === "released").reduce((s, o) => s + o.totalAmount, 0);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  async function addCrop(e) {
    e.preventDefault();
    const body = { ...form, quantityKg: Number(form.quantityKg), pricePerKg: Number(form.pricePerKg), autoAcceptTotal: form.urgent && form.autoAcceptTotal ? Number(form.autoAcceptTotal) : null, city: form.city || me.city };
    const res = await fetch("/api/listings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setMsg(res.ok ? "Crop live ho gayi — Marketplace mein dikh rahi hai!" : "Crop save nahi hui, dobara try karein.");
    if (res.ok) fetch("/api/listings").then((r) => r.json()).then((d) => setListings(d.listings || []));
  }
  return (
    <PortalShell user={me} nav={NAV} onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <h2 className="font-extrabold text-[#14532d]">Welcome, {me.name} <span className="font-urdu text-sm font-normal text-[#5f7161]">— خوش آمدید، اپنی فصل یہاں سے بیچیں</span></h2>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="My Crops for Sale" value={mine.length} urdu="میری فصلیں" />
        <StatCard label="Orders" value={orders.length} urdu="آرڈر" />
        <StatCard label="In Delivery" value={orders.filter((o) => o.status === "confirmed").length} />
        <StatCard label="Money Earned" value={`Rs. ${earned.toLocaleString()}`} urdu="کمائی" />
      </div>
      <form id="add" onSubmit={addCrop} className="mt-6 space-y-3 rounded-3xl border border-[#e8ece5] p-5">
        <h3 className="font-extrabold">Add Crop <span className="font-urdu text-xs font-normal text-[#5f7161]">نئی فصل شامل کریں</span></h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <input required value={form.crop} onChange={set("crop")} placeholder="Crop name (e.g. Wheat)" aria-label="Crop name" className="rounded-xl border px-4 py-2.5 text-sm" />
          <select value={form.category} onChange={set("category")} aria-label="Category" className="rounded-xl border px-4 py-2.5 text-sm">
            {["Wheat", "Rice", "Corn", "Potatoes", "Tomatoes", "Onions", "Others"].map((c) => <option key={c}>{c}</option>)}
          </select>
          <input required type="number" min="1" value={form.quantityKg} onChange={set("quantityKg")} placeholder="Quantity (kg)" aria-label="Quantity in kg" className="rounded-xl border px-4 py-2.5 text-sm" />
          <input required type="number" min="1" value={form.pricePerKg} onChange={set("pricePerKg")} placeholder="Price per kg (Rs.)" aria-label="Price per kg" className="rounded-xl border px-4 py-2.5 text-sm" />
          <input value={form.city} onChange={set("city")} placeholder={`City (default: ${me.city || "—"})`} aria-label="City" className="rounded-xl border px-4 py-2.5 text-sm" />
          <label className="flex items-center gap-2 text-sm">Freshness {form.freshness}% <input type="range" min="40" max="100" value={form.freshness} onChange={set("freshness")} aria-label="Freshness percent" className="w-full" /></label>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold text-[#991b1b]"><input type="checkbox" checked={form.urgent} onChange={set("urgent")} /> Urgent Sale (crop kharab ho rahi hai)</label>
        {form.urgent && <input type="number" min="1" value={form.autoAcceptTotal} onChange={set("autoAcceptTotal")} placeholder="Auto-accept total (Rs.) — is par ya zyada ki boli foran accept" aria-label="Auto accept total" className="w-full rounded-xl border px-4 py-2.5 text-sm" />}
        {msg && <p role="status" className="rounded-xl bg-[#f0fdf4] px-3 py-2 text-sm font-semibold text-[#166534]">{msg}</p>}
        <button type="submit" className="btn-premium w-full rounded-full bg-[#14532d] py-3 text-base font-bold text-white">+ Add Crop — Live Karein</button>
      </form>
      <h3 className="mt-6 font-extrabold">My Latest Crops</h3>
      <div className="mt-2 space-y-2">
        {mine.slice(0, 5).map((l) => <p key={l._id} className="flex justify-between rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm"><span className="font-semibold">{l.crop} · {l.quantityKg.toLocaleString()} kg</span><span className="font-bold text-[#14532d]">Rs. {l.pricePerKg}/kg · {l.status}</span></p>)}
        {!mine.length && <p className="text-sm text-[#5f7161]">Abhi koi crop nahi — upar se pehli crop add karein.</p>}
      </div>
    </PortalShell>
  );
}
