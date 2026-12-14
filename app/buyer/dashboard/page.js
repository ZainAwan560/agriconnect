// Buyer portal — ORIGINAL preview wala: Marketplace (Products heading
// + category circles + search + Urgent toggle + clean cards), AI
// Assistant, My Orders, Transport & Loaders, Delivery Tracking.
// Fully English (Urdu sirf Farmer dashboard mein hai).
"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import AiAssistant from "@/components/AiAssistant";
import OrderCard from "@/components/OrderCard";
import CropCard from "@/components/CropCard";
import CategoryCircles from "@/components/CategoryCircles";
import Reveal from "@/components/Reveal";
import ChatPanel from "@/components/ChatPanel";
import LoaderDirectory from "@/components/LoaderDirectory";
import StartChatButton from "@/components/StartChatButton";
import { fmt } from "@/lib/format";

const NAV = [
  { href: "/buyer/dashboard", label: "Marketplace", icon: "cart" },
  { href: "/buyer/dashboard#ai", label: "AI Assistant", icon: "spark" },
  { href: "/buyer/dashboard#orders", label: "My Orders", icon: "receipt" },
  { href: "/buyer/dashboard#bids", label: "Active Bids", icon: "tag" },
  { href: "/buyer/dashboard#messages", label: "Messages", icon: "chat" },
  { href: "/buyer/dashboard#transport", label: "Transport & Loaders", icon: "inbox" },
  { href: "/buyer/dashboard#tracking", label: "Delivery Tracking", icon: "truck" },
];

const STEP_LABEL = { available: "Waiting for Loader", accepted: "Accepted", picked_up: "Picked Up", on_the_way: "On The Way", delivered: "Delivered" };

export default function BuyerDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [listings, setListings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [bids, setBids] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [category, setCategory] = useState("All");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [listingsLoaded, setListingsLoaded] = useState(false);
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user));
    fetch("/api/listings").then((r) => { if (!r.ok) throw new Error("listings"); return r.json(); }).then((d) => setListings(d.listings || [])).catch(() => {}).finally(() => setListingsLoaded(true));
    fetch("/api/orders").then((r) => r.json()).then((d) => setOrders(d.orders || [])).catch(() => {});
    fetch("/api/bids").then((r) => r.json()).then((d) => setBids(d.bids || [])).catch(() => {});
    fetch("/api/deliveries").then((r) => r.json()).then((d) => setDeliveries(d.deliveries || [])).catch(() => {});
  }, []);
  const counts = useMemo(() => {
    const c = { All: listings.length };
    for (const l of listings) c[l.category] = (c[l.category] || 0) + 1;
    return c;
  }, [listings]);
  if (!me) return <p className="p-6 text-sm">Loading your portal…</p>;
  const shown = listings.filter((l) =>
    (category === "All" || l.category === category) &&
    (!urgentOnly || l.urgent) &&
    (!search || (l.crop || "").toLowerCase().includes(search.toLowerCase()) || (l.city || "").toLowerCase().includes(search.toLowerCase()))
  );
  const myOrderIds = new Set(orders.map((o) => o._id));
  const myDeliveries = deliveries.filter((d) => d.order && myOrderIds.has(d.order));
  return (
    <PortalShell user={me} nav={NAV} title="Marketplace" onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <h2 className="text-2xl font-extrabold text-[#1a2e1a]">Products</h2>
      <p className="text-sm text-[#5f7161]">Fresh crops, direct from farmers — live stock.</p>
      <div className="mt-4"><CategoryCircles active={category} onPick={setCategory} counts={counts} /></div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search crop or city…" aria-label="Search crops" className="w-full max-w-sm rounded-full border border-[#dce8d2] px-4 py-2 text-sm" />
        <button type="button" onClick={() => setUrgentOnly((u) => !u)} aria-pressed={urgentOnly} className={`rounded-full px-4 py-2 text-sm font-bold ${urgentOnly ? "bg-[#b91c1c] text-white" : "bg-[#fef2f2] text-[#b91c1c]"}`}>Urgent Sales</button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((l, i) => (<Reveal key={l._id} variant="zoom" delay={(i % 3) * 90}><CropCard listing={l} showActions /></Reveal>))}
      </div>
      {!listingsLoaded && <p className="mt-6 text-sm text-[#5f7161]">Loading crops…</p>}
      {listingsLoaded && !shown.length && <p className="mt-6 text-sm text-[#5f7161]">Is category mein abhi koi crop nahi hai.</p>}

      {/* AI Assistant = poori screen ki chat (WhatsApp style) —
          PortalShell is page par header/search/footer chhupa deta hai. */}
      <div id="ai" className="h-full"><AiAssistant /></div>

      <section id="orders" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">My Orders</h2>
        <div className="mt-3 space-y-3">
          {orders.map((o) => <OrderCard key={o._id} order={o} me={me} />)}
          {!orders.length && <p className="text-sm text-[#5f7161]">No orders yet.</p>}
        </div>
      </section>

      <section id="bids" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Active Bids</h2>
        <p className="mt-1 text-sm text-[#5f7161]">Your live bids — the farmer answers from Live Bids in the Farmer portal.</p>
        <div className="mt-3 space-y-2">
          {bids.map((b) => (
            <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] p-4">
              <div className="text-sm">
                <p className="font-bold">{b.listing?.crop || "Crop"} · {Number(b.quantityKg || b.listing?.quantityKg || 0).toLocaleString()} kg</p>
                <p className="text-[#5f7161]">Your bid {fmt(b.amountPerKg)}/kg · Total {fmt(b.totalAmount)}{b.listing?.city ? ` · ${b.listing.city}` : ""}</p>
              </div>
              <span className="flex flex-wrap items-center gap-2">
                {(b.listing?.seller?._id || b.listing?.seller) && (
                  <StartChatButton
                    contact={{ _id: b.listing.seller._id || b.listing.seller, name: b.listing.seller.name || "Farmer", role: "farmer", city: b.listing.seller.city || b.listing.city || "" }}
                    myRole="buyer"
                    label="Message Farmer"
                    className="btn-premium inline-flex items-center gap-1.5 rounded-full border-2 border-[#16a34a] px-3.5 py-1.5 text-[13px] font-bold text-[#166534]"
                  />
                )}
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${b.status === "accepted" ? "bg-[#dcfce7] text-[#166534]" : b.status === "rejected" ? "bg-[#fee2e2] text-[#991b1b]" : "bg-[#fef3c7] text-[#92400e]"}`}>
                  {b.status === "pending" ? "Waiting for Farmer" : b.status === "accepted" ? "Accepted — Order Created" : "Rejected"}
                </span>
              </span>
            </div>
          ))}
          {!bids.length && <p className="text-sm text-[#5f7161]">No bids yet — open any crop and tap Place Bid.</p>}
        </div>
      </section>

      <section id="messages" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Messages</h2>
        <div className="mt-3"><ChatPanel me={me} /></div>
      </section>

      <section id="transport" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Transport &amp; Loaders</h2>
        <LoaderDirectory me={me} />
        <h3 className="mt-8 font-extrabold">My Transport Jobs</h3>
        <div className="mt-2 space-y-2">
          {myDeliveries.map((d) => (
            <div key={d._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8ece5] p-4">
              <div className="text-sm">
                <p className="font-bold">{d.crop} · {d.quantityKg.toLocaleString()} kg</p>
                <p className="text-[#5f7161]">Pickup: {d.pickupAddress || d.fromCity} → Deliver: {d.deliveryAddress || d.toCity}</p>
              </div>
              <span className="rounded-full bg-[#f0fdf4] px-3 py-1 text-xs font-bold text-[#166534]">{STEP_LABEL[d.status] || d.status}</span>
            </div>
          ))}
          {!myDeliveries.length && <p className="text-sm text-[#5f7161]">No transport yet — your deliveries will appear here after you order.</p>}
        </div>
      </section>

      <section id="tracking" className="mt-10 scroll-mt-24">
        <h2 className="font-extrabold text-[#14532d]">Delivery Tracking</h2>
        <div className="mt-2 space-y-2">
          {myDeliveries.map((d) => (
            <p key={d._id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm">
              <span className="font-semibold">{d.crop} · {d.quantityKg.toLocaleString()} kg</span>
              <span className="font-bold text-[#14532d]">{STEP_LABEL[d.status] || d.status}{d.currentLocation ? ` · 📍 ${d.currentLocation}` : ""}</span>
            </p>
          ))}
          {!myDeliveries.length && <p className="text-sm text-[#5f7161]">Nothing in delivery right now.</p>}
        </div>
      </section>
    </PortalShell>
  );
}
