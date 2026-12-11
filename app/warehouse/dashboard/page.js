// Warehouse Manager portal — ORIGINAL preview wala: capacity stat
// cards, capacity bar, Live Stock (AGC-STK codes + freshness),
// Storage Report & Alerts (freshness / expiry alerts), All Warehouses.
// Upar se: My Warehouses — manager apna warehouse add karta hai
// (naam, city, address, capacity, storage rate) aur edit bhi;
// add hote hi warehouse Farmer ki Warehouse Booking list mein
// live dikhta hai aur booking isi manager ke Incoming Bookings
// mein aati hai.
// Fully English.
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";
import ChatPanel from "@/components/ChatPanel";
import StartChatButton from "@/components/StartChatButton";

const NAV = [
  { href: "/warehouse/dashboard", label: "My Warehouse", icon: "warehouse" },
  { href: "/warehouse/dashboard#my-warehouses", label: "My Warehouses", icon: "plus" },
  { href: "/warehouse/dashboard#stock", label: "Stock Management", icon: "box" },
  { href: "/warehouse/dashboard#storage", label: "Storage Report & Alerts", icon: "thermo" },
  { href: "/warehouse/dashboard#bookings", label: "Incoming Bookings", icon: "inbox" },
  { href: "/warehouse/dashboard#messages", label: "Messages", icon: "chat" },
  { href: "/warehouse/dashboard#all", label: "All Warehouses", icon: "grid" },
];

export default function WarehouseDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [data, setData] = useState({ warehouses: [], stock: [] });
  const [bookings, setBookings] = useState([]);
  const [bookingMsg, setBookingMsg] = useState("");
  const [whForm, setWhForm] = useState({ name: "", city: "", address: "", capacityKg: "", ratePerKg: "", phone: "" });
  const [whMsg, setWhMsg] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editForm, setEditForm] = useState({ name: "", city: "", address: "", capacityKg: "", ratePerKg: "", phone: "" });
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user));
    fetch("/api/warehouses").then((r) => r.json()).then((d) => setData(d));
    loadBookings();
  }, []);
  const loadBookings = () => fetch("/api/bookings").then((r) => r.json()).then((d) => setBookings(d.bookings || [])).catch(() => {});
  const loadStock = () => fetch("/api/warehouses").then((r) => r.json()).then((d) => setData(d)).catch(() => {});
  async function answerBooking(bookingId, action) {
    const res = await fetch("/api/bookings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bookingId, action }) });
    const d = await res.json().catch(() => ({}));
    setBookingMsg(res.ok ? (action === "approve" ? "Booking approve ho gayi — stock warehouse mein add ho gaya!" : "Booking reject kar di gayi.") : d.error || "Jawab nahi gaya, dobara try karein.");
    loadBookings(); loadStock();
  }
  const setWh = (k) => (e) => setWhForm((f) => ({ ...f, [k]: e.target.value }));
  const setEdit = (k) => (e) => setEditForm((f) => ({ ...f, [k]: e.target.value }));
  async function addWarehouse(e) {
    e.preventDefault();
    const res = await fetch("/api/warehouses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...whForm, capacityKg: Number(whForm.capacityKg), ratePerKg: Number(whForm.ratePerKg) || 0 }),
    });
    const d = await res.json().catch(() => ({}));
    setWhMsg(res.ok ? d.message || "Warehouse add ho gaya." : d.error || "Warehouse add nahi hua, dobara try karein.");
    if (res.ok) {
      setWhForm({ name: "", city: "", address: "", capacityKg: "", ratePerKg: "", phone: "" });
      loadStock();
    }
  }
  function startEdit(w) {
    setEditingId(w._id);
    setEditForm({
      name: w.name || "",
      city: w.city || "",
      address: w.address || "",
      capacityKg: w.capacityKg || "",
      ratePerKg: w.ratePerKg || "",
      phone: w.phone || "",
    });
  }
  async function saveEdit(e) {
    e.preventDefault();
    const res = await fetch("/api/warehouses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ warehouseId: editingId, ...editForm, capacityKg: Number(editForm.capacityKg), ratePerKg: Number(editForm.ratePerKg) || 0 }),
    });
    const d = await res.json().catch(() => ({}));
    setWhMsg(res.ok ? d.message || "Warehouse update ho gaya." : d.error || "Update nahi hua, dobara try karein.");
    if (res.ok) {
      setEditingId("");
      loadStock();
    }
  }
  if (!me) return <p className="p-6 text-sm">Loading your portal…</p>;
  const myWarehouses = data.warehouses.filter((w) => (w.manager?._id || w.manager) === me._id);
  const inputCls = "mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal";
  const used = data.stock.reduce((s, x) => s + x.quantityKg, 0);
  const total = data.warehouses.reduce((s, w) => s + w.capacityKg, 0);
  const free = Math.max(0, total - used);
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const alerts = data.stock.filter((s) => s.freshness < 70);
  return (
    <PortalShell user={me} nav={NAV} title="My Warehouse" onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total Capacity" value={`${total.toLocaleString()} kg`} hint={`${data.warehouses.length} warehouse(s)`} />
        <StatCard label="Stored" value={`${used.toLocaleString()} kg`} hint={`${data.stock.length} stock row(s)`} />
        <StatCard label="Free Space" value={`${free.toLocaleString()} kg`} hint="Available for new bookings" />
        <StatCard label="Expiry Alerts" value={alerts.length} hint="Stock below 70% freshness" />
      </div>

      <div className="mt-4 rounded-2xl border border-[#e8ece5] bg-white p-4 shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
        <div className="flex items-center justify-between gap-2 text-sm">
          <p className="font-bold text-[#14532d]">Storage used</p>
          <p className="font-extrabold text-[#14532d]">{pct}%</p>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#e5eedd]">
          <div className={`h-full rounded-full ${pct >= 90 ? "bg-[#dc2626]" : pct >= 70 ? "bg-[#eab308]" : "bg-gradient-to-r from-[#4ade80] to-[#16a34a]"}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-[#5f7161]">{used.toLocaleString()} kg stored of {total.toLocaleString()} kg total capacity.</p>
      </div>

      <section id="my-warehouses" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">My Warehouses</h2>
        <p className="mt-1 text-sm text-[#5f7161]">Apna warehouse add karein — add hote hi Farmer ki Warehouse Booking list mein live dikhega, aur us par booking aapke Incoming Bookings mein aayegi.</p>
        {whMsg && <p role="status" className="mt-2 rounded-xl bg-[#f0fdf4] px-3 py-2 text-sm font-semibold text-[#166534]">{whMsg}</p>}
        <form onSubmit={addWarehouse} className="mt-4 space-y-3 rounded-3xl border border-[#e8ece5] p-5" aria-label="Add warehouse form">
          <h3 className="font-extrabold">Add Your Warehouse</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Warehouse Name
              <input required value={whForm.name} onChange={setWh("name")} placeholder="e.g. Multan Grain Storage" aria-label="Warehouse name" className={inputCls} />
            </label>
            <label className="block text-sm font-semibold">
              City
              <input required value={whForm.city} onChange={setWh("city")} placeholder="City" aria-label="Warehouse city" className={inputCls} />
            </label>
            <label className="block text-sm font-semibold sm:col-span-2">
              Full Address
              <input value={whForm.address} onChange={setWh("address")} placeholder="Plot / street, area, city" aria-label="Warehouse address" className={inputCls} />
            </label>
            <label className="block text-sm font-semibold">
              Capacity (kg)
              <input required type="number" min="1" value={whForm.capacityKg} onChange={setWh("capacityKg")} placeholder="e.g. 50000" aria-label="Warehouse capacity in kg" className={inputCls} />
            </label>
            <label className="block text-sm font-semibold">
              Storage Rate (Rs. per kg)
              <input type="number" min="0" step="any" value={whForm.ratePerKg} onChange={setWh("ratePerKg")} placeholder="e.g. 2" aria-label="Storage rate per kg" className={inputCls} />
            </label>
            <label className="block text-sm font-semibold">
              Phone
              <input value={whForm.phone} onChange={setWh("phone")} placeholder="03xx xxxxxxx" aria-label="Warehouse phone" className={inputCls} />
            </label>
          </div>
          <button type="submit" className="btn-premium w-full rounded-full bg-[#14532d] py-3 text-base font-bold text-white">+ Add Warehouse — Live Karein</button>
        </form>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {myWarehouses.map((w) => (
            <div key={w._id} className="rounded-2xl border border-[#e8ece5] bg-white p-4 shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
              <p className="font-bold text-[#1a2e1a]">{w.name}</p>
              <p className="mt-0.5 text-sm text-[#5f7161]">{w.city}{w.address ? ` · ${w.address}` : ""}</p>
              <p className="mt-1 text-sm font-semibold text-[#14532d]">
                {(w.usedKg ?? 0).toLocaleString()} kg stored · {(w.freeKg ?? w.capacityKg).toLocaleString()} kg free · Capacity {w.capacityKg.toLocaleString()} kg
                {w.ratePerKg ? ` · Rate Rs. ${w.ratePerKg}/kg` : ""}
              </p>
              {editingId === w._id ? (
                <form onSubmit={saveEdit} className="mt-3 space-y-2" aria-label={`Edit ${w.name}`}>
                  <input required value={editForm.name} onChange={setEdit("name")} aria-label="Warehouse name" className={inputCls} />
                  <input required value={editForm.city} onChange={setEdit("city")} aria-label="Warehouse city" className={inputCls} />
                  <input value={editForm.address} onChange={setEdit("address")} aria-label="Warehouse address" className={inputCls} />
                  <div className="grid grid-cols-2 gap-2">
                    <input required type="number" min="1" value={editForm.capacityKg} onChange={setEdit("capacityKg")} aria-label="Warehouse capacity in kg" className={inputCls} />
                    <input type="number" min="0" step="any" value={editForm.ratePerKg} onChange={setEdit("ratePerKg")} aria-label="Storage rate per kg" className={inputCls} />
                  </div>
                  <input value={editForm.phone} onChange={setEdit("phone")} aria-label="Warehouse phone" className={inputCls} />
                  <div className="flex gap-2">
                    <button type="submit" className="btn-premium rounded-full bg-[#16a34a] px-4 py-2 text-sm font-bold text-white">Save Changes</button>
                    <button type="button" onClick={() => setEditingId("")} className="btn-premium rounded-full border-2 border-[#5f7161] px-4 py-2 text-sm font-bold text-[#5f7161]">Cancel</button>
                  </div>
                </form>
              ) : (
                <button type="button" onClick={() => startEdit(w)} className="btn-premium mt-3 rounded-full border-2 border-[#14532d] px-4 py-2 text-sm font-bold text-[#14532d]">Edit Warehouse</button>
              )}
            </div>
          ))}
        </div>
        {!myWarehouses.length && <p className="mt-3 text-sm text-[#5f7161]">Abhi aapka koi warehouse nahi hai — upar se pehla warehouse add karein, Farmer use foran book kar sakega.</p>}
      </section>

      <section id="stock" className="mt-8 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Live Stock</h2>
        <div className="mt-2 space-y-2">
          {data.stock.map((s) => (
            <div key={s._id} className="rounded-xl bg-[#f4f8ec] px-3 py-2.5 text-sm">
              <p className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold">{s.crop} · {s.quantityKg.toLocaleString()} kg · Owner: {s.owner?.name || "—"}{s.warehouse?.name ? ` · ${s.warehouse.name}` : ""}</span>
                <span className="font-bold text-[#14532d]">AGC-STK-{String(s._id).slice(-6).toUpperCase()}</span>
              </p>
              <div className="mt-1.5 flex items-center gap-2" aria-label={`Freshness ${s.freshness} percent`}>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e5eedd]">
                  <div className={`h-full rounded-full ${s.freshness >= 85 ? "bg-[#22c55e]" : s.freshness >= 65 ? "bg-[#eab308]" : "bg-[#f97316]"}`} style={{ width: `${s.freshness}%` }} />
                </div>
                <span className="text-[11px] font-bold text-[#3f6212]">Fresh {s.freshness}%{s.freshness < 70 ? " · ⚠️ Expiry alert" : ""}</span>
              </div>
            </div>
          ))}
          {!data.stock.length && <p className="text-sm text-[#5f7161]">No stock stored yet.</p>}
        </div>
      </section>

      <section id="storage" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Storage Report &amp; Alerts</h2>
        <div className="mt-2 space-y-2">
          {alerts.map((s) => (
            <p key={s._id} className="flex items-center gap-2 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-[13px] font-semibold text-[#92400e]" role="note">
              <span aria-hidden="true">⚠</span>
              <span>{s.crop} freshness is {s.freshness}% — sell soon or start an Urgent Sale before it spoils.</span>
            </p>
          ))}
          {!alerts.length && <p className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3.5 py-2.5 text-[13px] font-semibold text-[#1e40af]">All stored stock is fresh (70%+). No expiry alerts.</p>}
        </div>
      </section>

      <section id="bookings" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Incoming Bookings</h2>
        <p className="mt-1 text-sm text-[#5f7161]">Farmers ki storage bookings — Approve karne par crop stock mein add ho jati hai.</p>
        {bookingMsg && <p role="status" className="mt-2 rounded-xl bg-[#f0fdf4] px-3 py-2 text-sm font-semibold text-[#166534]">{bookingMsg}</p>}
        <div className="mt-3 space-y-2">
          {bookings.map((b) => (
            <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] p-4">
              <div className="text-sm">
                <p className="font-bold">{b.crop} · {Number(b.quantityKg).toLocaleString()} kg → {b.warehouse?.name || "Warehouse"}</p>
                <p className="text-[#5f7161]">Farmer: {b.farmer?.name || "Farmer"}{b.farmer?.city ? ` · ${b.farmer.city}` : ""}{b.startDate && b.endDate ? ` · ${b.startDate} se ${b.endDate}` : ""} · {b.days} din</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {b.farmer?._id && <StartChatButton contact={{ _id: b.farmer._id, name: b.farmer.name || "Farmer", role: "farmer", city: b.farmer.city || "" }} myRole="warehouse" label="Message Farmer" className="btn-premium inline-flex items-center gap-1.5 rounded-full border-2 border-[#16a34a] px-3.5 py-1.5 text-[13px] font-bold text-[#166534]" />}
              {b.status === "pending" ? (
                <div className="flex gap-2">
                  <button type="button" onClick={() => answerBooking(b._id, "approve")} className="btn-premium rounded-full bg-[#16a34a] px-4 py-2 text-sm font-bold text-white">Approve</button>
                  <button type="button" onClick={() => answerBooking(b._id, "reject")} className="btn-premium rounded-full border-2 border-[#dc2626] px-4 py-2 text-sm font-bold text-[#dc2626]">Reject</button>
                </div>
              ) : (
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${b.status === "approved" ? "bg-[#dcfce7] text-[#166534]" : "bg-[#fee2e2] text-[#991b1b]"}`}>{b.status === "approved" ? "Approved — Stored" : "Rejected"}</span>
              )}
              </div>
            </div>
          ))}
          {!bookings.length && <p className="text-sm text-[#5f7161]">No incoming bookings yet — farmer booking bheje to yahan aayegi.</p>}
        </div>
      </section>

      <section id="messages" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Messages</h2>
        <div className="mt-3"><ChatPanel me={me} /></div>
      </section>

      <section id="all" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">All Warehouses</h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {data.warehouses.map((w) => {
            const wUsed = data.stock.filter((s) => s.warehouse === w._id || s.warehouse?._id === w._id).reduce((sum, x) => sum + x.quantityKg, 0);
            return (
              <div key={w._id} className="rounded-2xl border border-[#e8ece5] bg-white p-4 shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
                <p className="font-bold text-[#1a2e1a]">{w.name}</p>
                <p className="mt-0.5 text-sm text-[#5f7161]">{w.city} · {w.address}</p>
                <p className="mt-1 text-sm font-semibold text-[#14532d]">{wUsed.toLocaleString()} kg stored · {(w.freeKg ?? Math.max(0, w.capacityKg - wUsed)).toLocaleString()} kg free · Capacity {w.capacityKg.toLocaleString()} kg{w.ratePerKg ? ` · Rate Rs. ${w.ratePerKg}/kg` : ""}{w.manager?.name ? ` · Manager: ${w.manager.name}` : ""}</p>
                {w.manager?._id && String(w.manager._id) !== String(me._id) && (
                  <div className="mt-2">
                    <StartChatButton contact={{ _id: w.manager._id, name: w.manager.name || "Warehouse Manager", role: "warehouse", city: w.manager.city || w.city || "" }} myRole="warehouse" label="Message Manager" className="btn-premium inline-flex items-center gap-1.5 rounded-full border-2 border-[#7c3aed] px-3.5 py-1.5 text-[13px] font-bold text-[#6d28d9]" />
                  </div>
                )}
              </div>
            );
          })}
          {!data.warehouses.length && <p className="text-sm text-[#5f7161]">No warehouses yet.</p>}
        </div>
      </section>

    </PortalShell>
  );
}
