// Buyer portal — Marketplace, AI Assistant, My Orders, Favourites.
// Fully English (Urdu sirf Farmer dashboard mein hai).
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import AiAssistant from "@/components/AiAssistant";
import OrderCard from "@/components/OrderCard";
import CropCard from "@/components/CropCard";

const NAV = [
  { href: "/buyer/dashboard", label: "Marketplace", icon: "▦" },
  { href: "/buyer/dashboard#ai", label: "AI Assistant", icon: "✦" },
  { href: "/buyer/dashboard#orders", label: "My Orders", icon: "🧾" },
];

export default function BuyerDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [listings, setListings] = useState([]);
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user));
    fetch("/api/listings").then((r) => r.json()).then((d) => setListings(d.listings || []));
    fetch("/api/orders").then((r) => r.json()).then((d) => setOrders(d.orders || [])).catch(() => {});
  }, []);
  if (!me) return <p className="p-6 text-sm">Loading your portal…</p>;
  return (
    <PortalShell user={me} nav={NAV} onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      <h2 className="font-extrabold text-[#14532d]">Marketplace</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {listings.slice(0, 6).map((l) => <CropCard key={l._id} listing={l} />)}
      </div>
      <div id="ai" className="mt-8"><AiAssistant /></div>
      <h3 id="orders" className="mt-8 font-extrabold">My Orders</h3>
      <div className="mt-2 space-y-2">
        {orders.map((o) => <OrderCard key={o._id} order={o} />)}
        {!orders.length && <p className="text-sm text-[#5f7161]">No orders yet.</p>}
      </div>
    </PortalShell>
  );
}
