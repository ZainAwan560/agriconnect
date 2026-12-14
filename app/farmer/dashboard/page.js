// Farmer portal — ORIGINAL preview wala simple & clean dashboard:
// welcome + halki Urdu line, 4 stat cards (hint + Urdu ke saath), ek
// slim weather line, bara Add Crop button, waiting bids, latest crops,
// quick-link pills — aur neeche My Listings (category circles ke
// saath), Live Bids, Orders & Payments, Warehouses, Delivery Tracking,
// Earnings aur Farmer AI Assistant sections.
// (Urdu sirf yahan, halki si — baaki portals fully English.)
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";
import CropCard from "@/components/CropCard";
import CategoryCircles from "@/components/CategoryCircles";
import OrderCard from "@/components/OrderCard";
import AiAssistant from "@/components/AiAssistant";
import ChatPanel from "@/components/ChatPanel";
import LoaderDirectory from "@/components/LoaderDirectory";
import StartChatButton from "@/components/StartChatButton";
import { fmt } from "@/lib/format";

const NAV = [
  { href: "/farmer/dashboard", label: "Dashboard", icon: "grid", urdu: "ڈیش بورڈ" },
  { href: "/farmer/dashboard#listings", label: "My Listings", icon: "sprout", urdu: "میری فصلیں" },
  { href: "/farmer/dashboard#add", label: "Add New Crop", icon: "plus", urdu: "نئی فصل شامل کریں" },
  { href: "/farmer/dashboard#bids", label: "Live Bids", icon: "tag", urdu: "لائیو بولیاں" },
  { href: "/farmer/dashboard#orders", label: "Orders & Payments", icon: "receipt", urdu: "آرڈرز اور ادائیگی" },
  { href: "/farmer/dashboard#warehouses", label: "Warehouse Booking", icon: "warehouse", urdu: "گودام کی بکنگ" },
  { href: "/farmer/dashboard#loaders", label: "Loaders", icon: "truck", urdu: "لوڈرز" },
  { href: "/farmer/dashboard#deliveries", label: "Delivery Tracking", icon: "truck", urdu: "ڈیلیوری کی صورتحال" },
  { href: "/farmer/dashboard#earnings", label: "Earnings & My Card", icon: "chart", urdu: "کمائی اور میرا کارڈ" },
  { href: "/farmer/dashboard#messages", label: "Messages", icon: "chat", urdu: "پیغامات" },
  { href: "/farmer/dashboard#assistant", label: "AI Assistant", icon: "spark", urdu: "اے آئی اسسٹنٹ" },
];

export default function FarmerDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [listings, setListings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [bids, setBids] = useState([]);
  const [weather, setWeather] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [bookingMsg, setBookingMsg] = useState("");
  const [bookingForm, setBookingForm] = useState({ warehouseId: "", listingId: "", crop: "", quantityKg: "", startDate: "", endDate: "", loaderId: "" });
  const [loaders, setLoaders] = useState([]);
  const [category, setCategory] = useState("All");
  const [listingsLoaded, setListingsLoaded] = useState(false);
  const [form, setForm] = useState({ crop: "", category: "Wheat", quantityKg: "", pricePerKg: "", city: "", freshness: 95, urgent: false, autoAcceptTotal: "" });
  const [msg, setMsg] = useState("");
  const loadBookings = () => fetch("/api/bookings").then((r) => r.json()).then((d) => setBookings(d.bookings || [])).catch(() => {});
  const loadBids = () => fetch("/api/bids").then((r) => r.json()).then((d) => setBids(d.bids || [])).catch(() => {});
  const loadOrders = () => fetch("/api/orders").then((r) => r.json()).then((d) => setOrders(d.orders || [])).catch(() => {});
  const loadListings = () => fetch("/api/listings").then((r) => { if (!r.ok) throw new Error("listings"); return r.json(); }).then((d) => setListings(d.listings || [])).catch(() => {}).finally(() => setListingsLoaded(true));
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user));
    loadListings();
    fetch("/api/orders").then((r) => r.json()).then((d) => setOrders(d.orders || [])).catch(() => {});
    fetch("/api/bids").then((r) => r.json()).then((d) => setBids(d.bids || [])).catch(() => {});
    fetch("/api/weather").then((r) => r.json()).then((d) => setWeather(d.alerts || [])).catch(() => {});
    fetch("/api/warehouses").then((r) => r.json()).then((d) => setWarehouses(d.warehouses || [])).catch(() => {});
    fetch("/api/loaders").then((r) => r.json()).then((d) => setLoaders(d.loaders || [])).catch(() => {});
    loadBookings();
  }, []);
  if (!me) return <p className="p-6 text-sm">Loading your portal…</p>;
  const mine = listings.filter((l) => l.seller?._id === me._id || l.seller === me._id);
  const activeListings = mine.filter((l) => l.status === "active");
  const pendingBids = bids.filter((b) => b.status === "pending");
  const myOrders = orders.filter((o) => o.seller === me._id || o.seller?._id === me._id);
  const activeOrders = myOrders.filter((o) => o.status === "confirmed");
  const completedSales = myOrders.filter((o) => o.paymentStatus === "released");
  const moneyEarned = completedSales.reduce((s, o) => s + o.totalAmount, 0);
  const moneyHeld = myOrders.filter((o) => o.paymentStatus === "held").reduce((s, o) => s + o.totalAmount, 0);
  const counts = { All: mine.length };
  for (const l of mine) counts[l.category] = (counts[l.category] || 0) + 1;
  const shownMine = category === "All" ? mine : mine.filter((l) => l.category === category);
  const w0 = weather[0];
  const tone = w0?.severity === "danger" ? "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]" : w0?.severity === "warning" ? "border-[#fde68a] bg-[#fffbeb] text-[#92400e]" : "border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af]";
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  async function addCrop(e) {
    e.preventDefault();
    const body = { ...form, quantityKg: Number(form.quantityKg), pricePerKg: Number(form.pricePerKg), autoAcceptTotal: form.urgent && form.autoAcceptTotal ? Number(form.autoAcceptTotal) : null, city: form.city || me.city };
    const res = await fetch("/api/listings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setMsg(res.ok ? "Crop live ho gayi — Marketplace mein dikh rahi hai!" : "Crop save nahi hui, dobara try karein.");
    if (res.ok) loadListings();
  }
  async function answerBid(bidId, action) {
    const res = await fetch("/api/bids", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bidId, action }) });
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? (action === "accept" ? "Bid accept ho gayi — order ban gaya, loader ko job bhej di gayi!" : "Bid reject kar di gayi.") : d.error || "Jawab nahi gaya, dobara try karein.");
    loadBids(); loadOrders(); loadListings();
  }
  async function submitBooking(e) {
    e.preventDefault();
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...bookingForm, quantityKg: Number(bookingForm.quantityKg) }),
    });
    const d = await res.json().catch(() => ({}));
    setBookingMsg(res.ok ? d.message || "Booking bhej di gayi — Warehouse Manager ke Incoming Bookings mein pohanch gayi hai. Approve hote hi yahan status badal jayega." : d.error || "Booking nahi gayi, dobara try karein.");
    if (res.ok) loadBookings();
  }
  const setBooking = (k) => (e) => setBookingForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <PortalShell user={me} nav={NAV} title="Dashboard" onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <h2 className="font-extrabold text-[#14532d]">Welcome, {me.name}</h2>
      <p className="font-urdu mt-0.5 text-left text-[13px] leading-[1.9] text-[#3f6212]">خوش آمدید — اپنی فصل یہاں سے بیچیں، بولیاں دیکھیں اور کمائی گنیں۔</p>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="My Crops for Sale" value={activeListings.length} hint="Live on the Marketplace" urdu="فروخت کے لیے فصلیں" />
        <StatCard label="New Bids" value={pendingBids.length} hint="Waiting for your answer" urdu="نئی بولیاں" />
        <StatCard label="Orders in Delivery" value={activeOrders.length} hint="Sold, on the way" urdu="بکے ہوئے آرڈرز" />
        <StatCard label="Money Earned" value={fmt(moneyEarned)} hint={`${completedSales.length} completed sale(s)`} urdu="کل کمائی" />
      </div>

      {w0 && (
        <p className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[13px] font-semibold ${tone}`} role="note">
          <span aria-hidden="true">☁</span>
          <span className="min-w-0 truncate">Weather: {w0.title}{weather.length > 1 ? ` (+${weather.length - 1} more)` : ""}</span>
        </p>
      )}

      <Link href="#add" className="btn-premium mt-4 block rounded-full bg-[#14532d] py-3.5 text-center text-base font-bold text-white">
        + Add Crop — نئی فصل شامل کریں
      </Link>

      {pendingBids.length > 0 && (
        <section className="mt-6">
          <h3 className="font-extrabold">Waiting Bids <span className="font-urdu text-xs font-normal text-[#5f7161]">آپ کے جواب کی منتظر بولیاں</span></h3>
          <div className="mt-2 space-y-2">
            {pendingBids.slice(0, 2).map((b) => (
              <p key={b._id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm">
                <span className="font-semibold">{b.listing?.crop} — {b.buyer?.name || "Buyer"} ki boli</span>
                <span className="font-bold text-[#14532d]">{fmt(b.amountPerKg)}/kg · Total {fmt(b.totalAmount)}</span>
              </p>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6">
        <h3 className="font-extrabold">My Latest Crops</h3>
        <div className="mt-2 space-y-2">
          {mine.slice(0, 3).map((l) => (
            <p key={l._id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm">
              <span className="font-semibold">{l.crop} · {l.quantityKg.toLocaleString()} kg</span>
              <span className="font-bold text-[#14532d]">Rs. {l.pricePerKg}/kg · {l.status}</span>
            </p>
          ))}
          {!mine.length && <p className="text-sm text-[#5f7161]">Abhi koi crop nahi — neeche se pehli crop add karein.</p>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="#orders" className="rounded-full border border-[#dce8d2] px-4 py-2 text-[13px] font-bold text-[#14532d]">Orders &amp; Payments</Link>
          <Link href="#deliveries" className="rounded-full border border-[#dce8d2] px-4 py-2 text-[13px] font-bold text-[#14532d]">Delivery Tracking</Link>
          <Link href="#warehouses" className="rounded-full border border-[#dce8d2] px-4 py-2 text-[13px] font-bold text-[#14532d]">Book a Warehouse</Link>
        </div>
      </section>

      <section id="listings" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">My Listings</h2>
        <div className="mt-3"><CategoryCircles active={category} onPick={setCategory} counts={counts} /></div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shownMine.map((l) => <CropCard key={l._id} listing={l} />)}
        </div>
        {!listingsLoaded && <p className="mt-3 text-sm text-[#5f7161]">Crops load ho rahi hain…</p>}
        {listingsLoaded && !shownMine.length && <p className="mt-3 text-sm text-[#5f7161]">Is category mein abhi koi crop nahi hai.</p>}
      </section>

      <form id="add" onSubmit={addCrop} className="mt-10 scroll-mt-24 space-y-3 rounded-3xl border border-[#e8ece5] p-5">
        <h3 className="font-extrabold">Add New Crop <span className="font-urdu text-xs font-normal text-[#5f7161]">نئی فصل شامل کریں</span></h3>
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

      <section id="bids" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Live Bids</h2>
        <p className="mt-1 text-sm text-[#5f7161]">Buyer ki boli Accept karein to order foran ban jata hai aur loader ko job chali jati hai.</p>
        {msg && <p role="status" className="mt-2 rounded-xl bg-[#f0fdf4] px-3 py-2 text-sm font-semibold text-[#166534]">{msg}</p>}
        <div className="mt-3 space-y-2">
          {bids.map((b) => (
            <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] p-4">
              <div className="text-sm">
                <p className="font-bold">{b.listing?.crop} — {b.buyer?.name || "Buyer"}{b.buyer?.city ? ` · ${b.buyer.city}` : ""}</p>
                <p className="text-[#5f7161]">{fmt(b.amountPerKg)}/kg · {Number(b.quantityKg || b.listing?.quantityKg || 0).toLocaleString()} kg · Total <b className="text-[#14532d]">{fmt(b.totalAmount)}</b></p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {b.buyer?._id && <StartChatButton contact={{ _id: b.buyer._id, name: b.buyer.name || "Buyer", role: "buyer", city: b.buyer.city || "" }} myRole="farmer" label="Message Buyer" className="btn-premium inline-flex items-center gap-1.5 rounded-full border-2 border-[#16a34a] px-3.5 py-1.5 text-[13px] font-bold text-[#166534]" />}
              {b.status === "pending" ? (
                <div className="flex gap-2">
                  <button type="button" onClick={() => answerBid(b._id, "accept")} className="btn-premium rounded-full bg-[#16a34a] px-4 py-2 text-sm font-bold text-white">Accept</button>
                  <button type="button" onClick={() => answerBid(b._id, "reject")} className="btn-premium rounded-full border-2 border-[#dc2626] px-4 py-2 text-sm font-bold text-[#dc2626]">Reject</button>
                </div>
              ) : (
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${b.status === "accepted" ? "bg-[#dcfce7] text-[#166534]" : "bg-[#fee2e2] text-[#991b1b]"}`}>{b.status === "accepted" ? "Accepted — Order Created" : "Rejected"}</span>
              )}
              </div>
            </div>
          ))}
          {!bids.length && <p className="text-sm text-[#5f7161]">Abhi koi boli nahi aayi.</p>}
        </div>
      </section>

      <section id="orders" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Orders &amp; Payments</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <StatCard label="Payment Held" value={fmt(moneyHeld)} hint="Held safely until delivery" urdu="ڈیلیوری تک محفوظ" />
          <StatCard label="Total Earned" value={fmt(moneyEarned)} hint="Released after deliveries" urdu="کل کمائی" />
        </div>
        <div className="mt-3 space-y-3">
          {myOrders.map((o) => <OrderCard key={o._id} order={o} me={me} />)}
          {!myOrders.length && <p className="text-sm text-[#5f7161]">Abhi koi order nahi hai.</p>}
        </div>
      </section>

      <section id="warehouses" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Warehouse Booking</h2>
        <p className="mt-1 text-sm text-[#5f7161]">Crop warehouse mein store karne ke liye booking bhejein — Warehouse Manager Approve kare to stock wahan add ho jata hai.</p>
        <div className="mt-3 space-y-2">
          {warehouses.map((w) => (
            <div key={w._id} className="rounded-xl border border-[#e8ece5] px-3 py-2.5 text-sm">
              <p><b>{w.name}</b> · {w.city}{w.address ? ` · ${w.address}` : ""}</p>
              <p className="mt-0.5 font-semibold text-[#14532d]">
                Free space {(w.freeKg ?? w.capacityKg).toLocaleString()} kg · Capacity {w.capacityKg.toLocaleString()} kg
                {w.ratePerKg ? ` · Storage rate Rs. ${w.ratePerKg}/kg` : " · Rate manager se poochein"}
                {w.manager?.name ? ` · Manager: ${w.manager.name}` : ""}
                {w.phone || w.manager?.phone ? ` · ${w.phone || w.manager.phone}` : ""}
              </p>
              {w.manager?._id && (
                <div className="mt-2">
                  <StartChatButton contact={{ _id: w.manager._id, name: w.manager.name || "Warehouse Manager", role: "warehouse", city: w.manager.city || w.city || "" }} myRole="farmer" label="Message Warehouse" className="btn-premium inline-flex items-center gap-1.5 rounded-full border-2 border-[#16a34a] px-3.5 py-1.5 text-[13px] font-bold text-[#166534]" />
                </div>
              )}
            </div>
          ))}
          {!warehouses.length && <p className="text-sm text-[#5f7161]">Abhi koi warehouse available nahi hai.</p>}
        </div>
        <form onSubmit={submitBooking} className="mt-4 space-y-3 rounded-3xl border border-[#e8ece5] p-5" aria-label="Warehouse booking form">
          <h3 className="font-extrabold">Book a Warehouse</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Warehouse
              <select required value={bookingForm.warehouseId} onChange={setBooking("warehouseId")} aria-label="Choose warehouse" className="mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal">
                <option value="">Warehouse choose karein</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name} · {w.city} · {(w.freeKg ?? w.capacityKg).toLocaleString()} kg free{w.ratePerKg ? ` · Rs. ${w.ratePerKg}/kg` : ""}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Your Crop
              <select value={bookingForm.listingId} onChange={setBooking("listingId")} aria-label="Choose your crop" className="mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal">
                <option value="">Crop ka naam neeche likhein</option>
                {mine.filter((l) => ["active", "stored"].includes(l.status)).map((l) => (
                  <option key={l._id} value={l._id}>{l.crop} · {l.quantityKg.toLocaleString()} kg</option>
                ))}
              </select>
            </label>
            {!bookingForm.listingId && (
              <label className="block text-sm font-semibold">
                Crop Name
                <input value={bookingForm.crop} onChange={setBooking("crop")} placeholder="e.g. Wheat" aria-label="Crop name" className="mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal" />
              </label>
            )}
            <label className="block text-sm font-semibold">
              Quantity (kg)
              <input required type="number" min="1" value={bookingForm.quantityKg} onChange={setBooking("quantityKg")} placeholder="Quantity (kg)" aria-label="Booking quantity in kg" className="mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal" />
            </label>
            <label className="block text-sm font-semibold">
              Send Through Loader (optional)
              <select value={bookingForm.loaderId} onChange={setBooking("loaderId")} aria-label="Choose loader to send crop to warehouse" className="mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal">
                <option value="">Main khud pohanchaoon ga</option>
                {loaders.map((l) => <option key={l._id} value={l._id}>{l.name} · {l.city || "—"}{l.ratePerKg ? ` · Rs. ${l.ratePerKg}/kg` : ""}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              From Date
              <input type="date" value={bookingForm.startDate} onChange={setBooking("startDate")} aria-label="Storage from date" className="mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal" />
            </label>
            <label className="block text-sm font-semibold">
              To Date
              <input type="date" value={bookingForm.endDate} onChange={setBooking("endDate")} aria-label="Storage to date" className="mt-1 w-full rounded-xl border px-4 py-2.5 text-sm font-normal" />
            </label>
          </div>
          {bookingMsg && <p role="status" className="rounded-xl bg-[#f0fdf4] px-3 py-2 text-sm font-semibold text-[#166534]">{bookingMsg}</p>}
          <button type="submit" className="btn-premium w-full rounded-full bg-[#14532d] py-3 text-base font-bold text-white">Send Booking Request</button>
        </form>
        <h3 className="mt-6 font-extrabold">My Bookings</h3>
        <div className="mt-2 space-y-2">
          {bookings.map((b) => (
            <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] p-4 text-sm">
              <div>
                <p className="font-bold">{b.crop} · {Number(b.quantityKg).toLocaleString()} kg → {b.warehouse?.name || "Warehouse"}</p>
                <p className="text-[#5f7161]">{b.startDate && b.endDate ? `${b.startDate} se ${b.endDate} · ` : ""}{b.days} din storage</p>
              </div>
              <span className="flex flex-wrap items-center gap-2">
                {b.warehouse?.manager?._id && <StartChatButton contact={{ _id: b.warehouse.manager._id, name: b.warehouse.manager.name || "Warehouse Manager", role: "warehouse", city: b.warehouse.manager.city || "" }} myRole="farmer" label="Message Warehouse" className="btn-premium inline-flex items-center gap-1.5 rounded-full border-2 border-[#16a34a] px-3.5 py-1.5 text-[13px] font-bold text-[#166534]" />}
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${b.status === "approved" ? "bg-[#dcfce7] text-[#166534]" : b.status === "rejected" ? "bg-[#fee2e2] text-[#991b1b]" : "bg-[#fef3c7] text-[#92400e]"}`}>
                  {b.status === "pending" ? "Waiting for Warehouse" : b.status === "approved" ? "Approved — Stored" : "Rejected"}
                </span>
              </span>
            </div>
          ))}
          {!bookings.length && <p className="text-sm text-[#5f7161]">Abhi koi booking nahi bheji.</p>}
        </div>
      </section>

      <section id="loaders" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Loaders <span className="font-urdu text-xs font-normal text-[#5f7161]">لوڈرز — apna rate khud set karte hain</span></h2>
        <LoaderDirectory me={me} />
      </section>

      <section id="deliveries" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Delivery Tracking</h2>
        <div className="mt-2 space-y-2">
          {myOrders.map((o) => (
            <p key={o._id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm">
              <span className="font-semibold">{o.crop} · {o.quantityKg.toLocaleString()} kg</span>
              <span className="font-bold text-[#14532d]">{o.status} · payment {o.paymentStatus}</span>
            </p>
          ))}
          {!myOrders.length && <p className="text-sm text-[#5f7161]">Abhi koi delivery nahi hai.</p>}
        </div>
      </section>

      <section id="earnings" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Earnings &amp; My Card</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total Earned" value={fmt(moneyEarned)} hint="Payments released to you" urdu="کل کمائی" />
          <StatCard label="Completed Sales" value={completedSales.length} urdu="مکمل فروخت" />
          <StatCard label="Active Listings" value={activeListings.length} urdu="لائیو فصلیں" />
          <StatCard label="Payment Held" value={fmt(moneyHeld)} hint="Releases on delivery" />
        </div>
      </section>

      <section id="messages" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Messages</h2>
        <div className="mt-3"><ChatPanel me={me} /></div>
      </section>

      {/* AI Assistant = poori screen ki chat (WhatsApp style) —
          PortalShell is page par header/search/footer chhupa deta hai. */}
      <div id="assistant" className="h-full">
        <AiAssistant audience="farmer" />
      </div>
    </PortalShell>
  );
}
