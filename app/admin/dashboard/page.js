// Admin portal — sirf hidden /admin/login se. FULL ADMIN CONTROL CENTRE:
// live Atlas counts (users total, farmers, buyers, warehouse managers,
// loaders, warehouses, listings, orders, bids) + har cheez ka management
// — users (verify / suspend / activate / remove), loaders, warehouse
// managers, crops, bids, orders, payments, warehouses + bookings,
// complaints, mandi rates, weather alerts. Saara data /api/admin se
// LIVE aata hai; har action asal database row badalta hai.
// Fully English.
"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import StatCard from "@/components/StatCard";
import AiAssistant from "@/components/AiAssistant";
import { fmt } from "@/lib/format";

const NAV = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "grid" },
  { href: "/admin/dashboard#users", label: "User Management", icon: "users" },
  { href: "/admin/dashboard#loaders", label: "Loaders", icon: "truck" },
  { href: "/admin/dashboard#managers", label: "Warehouse Managers", icon: "warehouse" },
  { href: "/admin/dashboard#crops", label: "Crops Management", icon: "sprout" },
  { href: "/admin/dashboard#bids", label: "Bids Management", icon: "tag" },
  { href: "/admin/dashboard#orders", label: "Orders & Payments", icon: "receipt" },
  { href: "/admin/dashboard#warehouses", label: "Warehouses", icon: "warehouse" },
  { href: "/admin/dashboard#mandi", label: "Mandi & Weather", icon: "cloud" },
  { href: "/admin/dashboard#complaints", label: "Complaints & Support", icon: "chat" },
  { href: "/admin/dashboard#ai", label: "AI Assistant", icon: "spark" },
];

const ROLE_LABEL = { admin: "Admin", farmer: "Farmer", buyer: "Buyer / Customer", loader: "Loader", warehouse: "Warehouse Manager" };

function Badge({ text, tone }) {
  const tones = {
    green: "bg-[#dcfce7] text-[#166534]",
    red: "bg-[#fee2e2] text-[#991b1b]",
    amber: "bg-[#fef3c7] text-[#92400e]",
    gray: "bg-[#eef3e6] text-[#5f7161]",
  };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${tones[tone] || tones.gray}`}>{text}</span>;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [confirmUser, setConfirmUser] = useState(null);
  const [confirmWh, setConfirmWh] = useState(null);
  const [confirmOrder, setConfirmOrder] = useState(null);
  const [replies, setReplies] = useState({});
  const [mCrop, setMCrop] = useState("Wheat");
  const [mCity, setMCity] = useState("");
  const [mRate, setMRate] = useState("");
  const [wCity, setWCity] = useState("All");
  const [wTitle, setWTitle] = useState("");
  const [wMsgText, setWMsgText] = useState("");
  const [wSev, setWSev] = useState("info");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin");
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Admin data load nahi hua.");
      setData(d);
    } catch (e) {
      setErr(e.message || "Admin data load nahi hua.");
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user)).catch(() => {});
    load();
  }, [load]);

  const patch = async (body, okMsg) => {
    setBusy(true); setErr(""); setMsg("");
    try {
      const r = await fetch("/api/admin", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Action fail ho gaya.");
      if (okMsg) setMsg(okMsg);
      await load();
    } catch (e) { setErr(e.message || "Action fail ho gaya."); }
    setBusy(false);
  };

  const del = async (body, okMsg) => {
    setBusy(true); setErr(""); setMsg("");
    try {
      const r = await fetch("/api/admin", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Remove fail ho gaya.");
      setMsg(okMsg);
      setConfirmUser(null); setConfirmWh(null);
      await load();
    } catch (e) { setErr(e.message || "Remove fail ho gaya."); }
    setBusy(false);
  };

  if (!me) return <p className="p-6 text-sm">Loading…</p>;
  const counts = data?.counts;
  const users = data?.users || [];
  const listings = data?.listings || [];
  const orders = data?.orders || [];
  const bids = data?.bids || [];
  const warehouses = data?.warehouses || [];
  const bookings = data?.bookings || [];
  const deliveries = data?.deliveries || [];
  const complaints = data?.complaints || [];
  const mandi = data?.mandi || [];
  const weather = data?.weather || [];
  const heldTotal = orders.filter((o) => o.paymentStatus === "held").reduce((s, o) => s + o.totalAmount, 0);
  const releasedTotal = orders.filter((o) => o.paymentStatus === "released").reduce((s, o) => s + o.totalAmount, 0);
  const totalTrade = orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.totalAmount, 0);

  const userRow = (u, extra) => (
    <div key={u._id} className="grid gap-1 border-b border-[#eef3e6] px-4 py-3 last:border-0 md:grid-cols-[1.5fr_0.9fr_0.7fr_0.7fr_auto] md:items-center md:gap-3">
      <p className="font-semibold">
        {u.name}
        {u.verified && <span className="ml-1.5"><Badge text="✓ VERIFIED" tone="green" /></span>}
        <span className="block text-xs font-normal text-[#5f7161]">{u.email}{u.phone ? ` · ${u.phone}` : ""}{u.ratingCount ? ` · ★ ${u.rating} (${u.ratingCount})` : ""}</span>
        {extra && <span className="block text-xs font-normal text-[#5f7161]">{extra}</span>}
      </p>
      <p className="text-sm">{ROLE_LABEL[u.role] || u.role}</p>
      <p className="text-sm">{u.city || "—"}</p>
      <p>{u.status === "active" ? <Badge text="ACTIVE" tone="green" /> : <Badge text="SUSPENDED" tone="red" />}</p>
      {String(u._id) !== String(me._id || me.id || "") ? (
        <span className="flex flex-wrap gap-1.5">
          <button type="button" disabled={busy} onClick={() => patch({ action: "verify", userId: u._id, verified: !u.verified })} className={`rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-60 ${u.verified ? "border border-[#d97706] text-[#b45309]" : "bg-[#d97706] text-white"}`}>
            {u.verified ? "Unverify" : "Verify ✓"}
          </button>
          {u.status === "active" ? (
            <button type="button" disabled={busy} onClick={() => patch({ action: "status", userId: u._id, status: "suspended" })} className="rounded-lg border border-[#dc2626] px-3 py-2 text-sm font-semibold text-[#dc2626] disabled:opacity-60">Suspend</button>
          ) : (
            <button type="button" disabled={busy} onClick={() => patch({ action: "status", userId: u._id, status: "active" })} className="rounded-lg bg-[#16a34a] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">Activate</button>
          )}
          {u.role !== "admin" && (confirmUser === u._id ? (
            <>
              <button type="button" disabled={busy} onClick={() => del({ type: "user", id: u._id }, "User removed — the account is deleted from the live database.")} className="rounded-lg bg-[#dc2626] px-3 py-2 text-sm font-bold text-white disabled:opacity-60">Confirm Remove</button>
              <button type="button" disabled={busy} onClick={() => setConfirmUser(null)} className="rounded-lg border border-[#dce8d2] px-3 py-2 text-sm font-semibold disabled:opacity-60">Keep</button>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={() => setConfirmUser(u._id)} className="rounded-lg border border-[#dc2626] px-3 py-2 text-sm font-semibold text-[#dc2626] disabled:opacity-60">Remove</button>
          ))}
        </span>
      ) : (
        <span className="text-xs text-[#5f7161]">You</span>
      )}
    </div>
  );

  const userTable = (list, extraFn, emptyText) => (
    <div className="overflow-hidden rounded-2xl border border-[#dce8d2] bg-white shadow-sm">
      <div className="hidden grid-cols-[1.5fr_0.9fr_0.7fr_0.7fr_auto] gap-3 border-b border-[#dce8d2] bg-[#f4f8ec] px-4 py-2.5 text-xs font-bold text-[#14532d] md:grid">
        <span>Name · Email · Phone</span><span>Role</span><span>City</span><span>Status</span><span>Actions</span>
      </div>
      {list.map((u) => userRow(u, extraFn ? extraFn(u) : undefined))}
      {list.length === 0 && <p className="px-4 py-6 text-center text-sm text-[#5f7161]">{emptyText}</p>}
    </div>
  );

  const filteredUsers = users.filter(
    (u) =>
      (roleFilter === "all" || u.role === roleFilter) &&
      (u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()))
  );
  const loaders = users.filter((u) => u.role === "loader");
  const managers = users.filter((u) => u.role === "warehouse");

  return (
    <PortalShell user={me} nav={NAV} title="Admin Control Centre" onLogout={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/"); router.refresh(); }}>
      {err && <p role="alert" className="mb-4 rounded-xl bg-[#fee2e2] px-4 py-2.5 text-sm font-medium text-[#991b1b]">{err}</p>}
      {msg && <p className="mb-4 rounded-xl bg-[#dcfce7] px-4 py-2.5 text-sm font-medium text-[#166534]">{msg}</p>}
      {!data && <p className="text-sm text-[#5f7161]">Loading the full system from the live database…</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Total Users" value={counts.totalUsers} hint="Every registered account" />
            <StatCard label="Farmers" value={counts.farmers} hint="Crop sellers" />
            <StatCard label="Buyers / Customers" value={counts.buyers} hint="Crop buyers" />
            <StatCard label="Warehouse Managers" value={counts.warehouseManagers} hint="Storage managers" />
            <StatCard label="Loaders" value={counts.loaders} hint="Transport partners" />
            <StatCard label="Warehouses" value={counts.warehouses} hint="Storage locations" />
            <StatCard label="Listings / Crops" value={counts.listings} hint={`${counts.activeListings} active on the marketplace`} />
            <StatCard label="Total Orders" value={counts.orders} hint={`Trade value ${fmt(totalTrade)}`} />
            <StatCard label="Total Bids" value={counts.bids} hint={`${counts.pendingBids} bids still pending`} />
            <StatCard label="Deliveries" value={counts.deliveries} hint={`${deliveries.filter((d) => d.status === "delivered").length} delivered`} />
            <StatCard label="Payments Held" value={fmt(heldTotal)} hint="Safe until delivery" />
            <StatCard label="Payments Released" value={fmt(releasedTotal)} hint="Paid out to farmers" />
          </div>
          {(counts.pendingBookings > 0 || counts.openComplaints > 0) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {counts.pendingBookings > 0 && <a href="#warehouses" className="rounded-full bg-[#fef3c7] px-4 py-2 text-sm font-bold text-[#92400e]">{counts.pendingBookings} warehouse booking(s) waiting — review below</a>}
              {counts.openComplaints > 0 && <a href="#complaints" className="rounded-full bg-[#fee2e2] px-4 py-2 text-sm font-bold text-[#991b1b]">{counts.openComplaints} open complaint(s)</a>}
            </div>
          )}

          <section id="users" className="mt-10 scroll-mt-24">
            <h2 className="font-extrabold text-[#14532d]">User Management</h2>
            <p className="mt-0.5 text-sm text-[#5f7161]">Every account on the platform — verify, suspend / activate, or permanently remove any user.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="min-w-[200px] flex-1">
                <span className="sr-only">Search users</span>
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users by name or email…" className="w-full rounded-xl border border-[#dce8d2] bg-white px-4 py-2.5" />
              </label>
              {["all", "farmer", "buyer", "loader", "warehouse", "admin"].map((r) => (
                <button key={r} type="button" onClick={() => setRoleFilter(r)} aria-pressed={roleFilter === r} className={`rounded-full px-3.5 py-2 text-sm font-semibold ${roleFilter === r ? "bg-[#14532d] text-white" : "border border-[#dce8d2] bg-white"}`}>
                  {r === "all" ? "All" : ROLE_LABEL[r]}
                </button>
              ))}
            </div>
            <div className="mt-3">{userTable(filteredUsers, null, "No users match your search.")}</div>
          </section>

          <section id="loaders" className="mt-10 scroll-mt-24">
            <h2 className="font-extrabold text-[#14532d]">Loaders</h2>
            <p className="mt-0.5 text-sm text-[#5f7161]">Every loader with his vehicle and his own rate — verify, suspend or remove any loader.</p>
            <div className="mt-3">
              {userTable(loaders, (u) => `${u.vehicleType || "Vehicle not set"}${u.vehicleCapacityKg ? ` · ${u.vehicleCapacityKg.toLocaleString()} kg capacity` : ""}${u.ratePerKg ? ` · ${fmt(u.ratePerKg)}/kg` : " · rate not set"}`, "No loaders registered yet.")}
            </div>
          </section>

          <section id="managers" className="mt-10 scroll-mt-24">
            <h2 className="font-extrabold text-[#14532d]">Warehouse Managers</h2>
            <p className="mt-0.5 text-sm text-[#5f7161]">Every warehouse manager and the warehouse he runs. Removing a manager only unlinks him — the warehouse itself stays.</p>
            <div className="mt-3">
              {userTable(managers, (u) => {
                const mine = warehouses.filter((w) => String(w.manager?._id || w.manager || "") === String(u._id));
                return mine.length ? `Manages: ${mine.map((w) => `${w.name} (${w.city})`).join(", ")}` : "No warehouse assigned yet";
              }, "No warehouse managers registered yet.")}
            </div>
          </section>

          <section id="crops" className="mt-10 scroll-mt-24">
            <h2 className="font-extrabold text-[#14532d]">Crops Management</h2>
            <div className="mt-2 space-y-2">
              {listings.map((l) => (
                <div key={l._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-[#e8ece5]">
                  <span className="font-semibold">{l.crop} · {l.city} · {l.seller?.name || "Farmer"}{l.urgent ? " · 🔥 Urgent" : ""}{l.warehouse ? ` · Stored: ${l.warehouse.name}` : ""}
                    <span className="block text-xs font-normal text-[#5f7161]">{l.status} · freshness {l.freshness}%</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <b className="text-[#14532d]">{fmt(l.pricePerKg)}/kg · {l.quantityKg.toLocaleString()} kg</b>
                    {l.status === "active" && <button type="button" disabled={busy} onClick={() => patch({ action: "cancelListing", listingId: l._id }, "Listing cancelled.")} className="rounded-lg border border-[#dc2626] px-3 py-1.5 text-xs font-semibold text-[#dc2626] disabled:opacity-60">Cancel Listing</button>}
                  </span>
                </div>
              ))}
              {!listings.length && <p className="text-sm text-[#5f7161]">No crop listings yet.</p>}
            </div>
          </section>

          <section id="bids" className="mt-10 scroll-mt-24">
            <h2 className="font-extrabold text-[#14532d]">Bids Management</h2>
            <p className="mt-0.5 text-sm text-[#5f7161]">Accepting a bid is the farmer&apos;s own decision — Admin can reject any pending bid.</p>
            <div className="mt-2 space-y-2">
              {bids.map((b) => (
                <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-[#e8ece5]">
                  <span className="font-semibold">{b.listing?.crop || "Crop"} — {b.buyer?.name || "Buyer"}
                    <span className="block text-xs font-normal text-[#5f7161]">{new Date(b.createdAt).toLocaleString("en-PK")}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <b className="text-[#14532d]">{fmt(b.amountPerKg)}/kg · Total {fmt(b.totalAmount)}</b>
                    {b.status === "pending" ? <Badge text="PENDING" tone="amber" /> : b.status === "accepted" ? <Badge text="ACCEPTED" tone="green" /> : <Badge text="REJECTED" tone="red" />}
                    {b.status === "pending" && <button type="button" disabled={busy} onClick={() => patch({ action: "rejectBid", bidId: b._id }, "Bid rejected.")} className="rounded-lg border border-[#dc2626] px-3 py-1.5 text-xs font-semibold text-[#dc2626] disabled:opacity-60">Reject Bid</button>}
                  </span>
                </div>
              ))}
              {!bids.length && <p className="text-sm text-[#5f7161]">No bids yet.</p>}
            </div>
          </section>

          <section id="orders" className="mt-10 scroll-mt-24">
            <h2 className="font-extrabold text-[#14532d]">Orders &amp; Payments</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Payments Held (safe)" value={fmt(heldTotal)} hint="Waiting for delivery" />
              <StatCard label="Payments Released" value={fmt(releasedTotal)} hint="Paid out to farmers" />
              <StatCard label="Delivery Fees (loaders)" value={fmt(deliveries.reduce((s, d) => s + (d.fee || 0), 0))} hint="Earned by loaders" />
              <StatCard label="Total Trade Value" value={fmt(totalTrade)} hint={`${orders.length} orders in total`} />
            </div>
            <div className="mt-3 space-y-2">
              {orders.map((o) => (
                <div key={o._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-[#e8ece5]">
                  <span className="font-semibold">#{String(o._id).slice(-6)} · {o.crop} · {o.quantityKg.toLocaleString()} kg
                    <span className="block text-xs font-normal text-[#5f7161]">{o.buyer?.name || "Buyer"} → {o.seller?.name || "Farmer"} · {o.paymentMethod} · {new Date(o.createdAt).toLocaleString("en-PK")}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <b className="text-[#14532d]">{fmt(o.totalAmount)}</b>
                    {o.paymentStatus === "held" ? <Badge text="HELD" tone="amber" /> : o.paymentStatus === "released" ? <Badge text="RELEASED" tone="green" /> : <Badge text="REFUNDED" tone="gray" />}
                    <Badge text={o.status.toUpperCase()} tone={o.status === "cancelled" ? "red" : "gray"} />
                    {o.status === "confirmed" && (confirmOrder === o._id ? (
                      <>
                        <button type="button" disabled={busy} onClick={() => patch({ action: "cancelOrder", orderId: o._id }, "Order cancelled — buyer and farmer notified.").then(() => setConfirmOrder(null))} className="rounded-lg bg-[#dc2626] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60">Confirm Cancel</button>
                        <button type="button" onClick={() => setConfirmOrder(null)} className="rounded-lg border border-[#dce8d2] px-3 py-1.5 text-xs font-semibold">Keep Order</button>
                      </>
                    ) : (
                      <button type="button" onClick={() => setConfirmOrder(o._id)} className="rounded-lg border border-[#dc2626] px-3 py-1.5 text-xs font-semibold text-[#dc2626]">Cancel Order</button>
                    ))}
                  </span>
                </div>
              ))}
              {!orders.length && <p className="text-sm text-[#5f7161]">No orders yet.</p>}
            </div>
          </section>

          <section id="warehouses" className="mt-10 scroll-mt-24">
            <h2 className="font-extrabold text-[#14532d]">Warehouse Booking Requests</h2>
            <p className="mt-0.5 text-sm text-[#5f7161]">As Admin you can approve or reject any storage request, exactly like the warehouse manager.</p>
            <div className="mt-2 space-y-2">
              {bookings.map((b) => (
                <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-[#e8ece5]">
                  <span className="font-semibold">{b.crop} · {b.quantityKg.toLocaleString()} kg · {b.days} days
                    <span className="block text-xs font-normal text-[#5f7161]">Farmer: {b.farmer?.name || "Farmer"} → {b.warehouse?.name || "Warehouse"} ({b.warehouse?.city || ""})</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {b.status === "pending" ? <Badge text="PENDING" tone="amber" /> : b.status === "approved" ? <Badge text="APPROVED" tone="green" /> : <Badge text="REJECTED" tone="red" />}
                    {b.status === "pending" && (
                      <>
                        <button type="button" disabled={busy} onClick={() => patch({ action: "booking", bookingId: b._id, approve: true }, "Booking approved — the crop is now stored.")} className="rounded-lg bg-[#16a34a] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">Approve</button>
                        <button type="button" disabled={busy} onClick={() => patch({ action: "booking", bookingId: b._id, approve: false }, "Booking rejected.")} className="rounded-lg border border-[#dc2626] px-3 py-1.5 text-xs font-semibold text-[#dc2626] disabled:opacity-60">Reject</button>
                      </>
                    )}
                  </span>
                </div>
              ))}
              {!bookings.length && <p className="text-sm text-[#5f7161]">No warehouse booking requests yet.</p>}
            </div>

            <h2 className="mt-8 font-extrabold text-[#14532d]">All Warehouses</h2>
            <div className="mt-2 space-y-2">
              {warehouses.map((w) => (
                <div key={w._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e8ece5] bg-white px-3 py-2 text-sm">
                  <span><b>{w.name}</b> · {w.city} · {w.address} · Capacity {w.capacityKg.toLocaleString()} kg
                    <span className="block text-xs text-[#5f7161]">Manager: {w.manager?.name || "—"}{w.manager?.email ? ` · ${w.manager.email}` : ""}</span>
                  </span>
                  {confirmWh === w._id ? (
                    <span className="flex gap-1.5">
                      <button type="button" disabled={busy} onClick={() => del({ type: "warehouse", id: w._id }, "Warehouse removed from the live database.")} className="rounded-lg bg-[#dc2626] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60">Confirm Remove</button>
                      <button type="button" onClick={() => setConfirmWh(null)} className="rounded-lg border border-[#dce8d2] px-3 py-1.5 text-xs font-semibold">Keep</button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setConfirmWh(w._id)} className="rounded-lg border border-[#dc2626] px-3 py-1.5 text-xs font-semibold text-[#dc2626]">Remove Warehouse</button>
                  )}
                </div>
              ))}
              {!warehouses.length && <p className="text-sm text-[#5f7161]">No warehouses yet.</p>}
            </div>
          </section>

          <section id="mandi" className="mt-10 scroll-mt-24">
            <h2 className="font-extrabold text-[#14532d]">Mandi Rates (live)</h2>
            <div className="mt-2 space-y-2">
              {mandi.map((r) => <p key={r._id} className="flex justify-between rounded-xl border border-[#e8ece5] px-3 py-2 text-sm"><span>{r.crop} · {r.city}</span><b>{fmt(r.ratePerKg)}/kg</b></p>)}
              {!mandi.length && <p className="text-sm text-[#5f7161]">No mandi rates set.</p>}
            </div>
            <form
              className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl border border-[#dce8d2] bg-white p-4"
              onSubmit={(e) => { e.preventDefault(); patch({ action: "mandi", crop: mCrop, city: mCity.trim(), ratePerKg: Number(mRate) }, "Mandi rate saved — the live board now shows it.").then(() => setMRate("")); }}
            >
              <label className="text-sm font-semibold">Crop
                <select value={mCrop} onChange={(e) => setMCrop(e.target.value)} aria-label="Crop for mandi rate" className="mt-1 block rounded-xl border border-[#dce8d2] px-3 py-2 font-normal">
                  {["Wheat", "Rice (Basmati)", "Corn", "Potatoes", "Tomatoes", "Onions"].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold">City
                <input value={mCity} onChange={(e) => setMCity(e.target.value)} placeholder="e.g. Lahore" aria-label="City for mandi rate" className="mt-1 block w-40 rounded-xl border border-[#dce8d2] px-3 py-2 font-normal" />
              </label>
              <label className="text-sm font-semibold">Rate (Rs./kg)
                <input value={mRate} onChange={(e) => setMRate(e.target.value.replace(/[^0-9]/g, ""))} placeholder="e.g. 34" aria-label="Mandi rate per kg" className="mt-1 block w-32 rounded-xl border border-[#dce8d2] px-3 py-2 font-normal" />
              </label>
              <button type="submit" disabled={busy} className="rounded-xl bg-[#14532d] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">Save Rate</button>
            </form>

            <h3 className="mt-6 font-extrabold">Weather Alerts</h3>
            <div className="mt-2 space-y-2">
              {weather.map((a) => (
                <p key={a._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm">
                  <span><b>{a.title}</b> · {a.city === "All" ? "All Pakistan" : a.city} — {a.message}</span>
                  <button type="button" disabled={busy} onClick={() => patch({ action: "deleteWeather", alertId: a._id }, "Weather alert removed.")} className="rounded-lg border border-[#dc2626] px-3 py-1 text-xs font-bold text-[#dc2626] disabled:opacity-60">Delete</button>
                </p>
              ))}
              {!weather.length && <p className="text-sm text-[#5f7161]">No weather alerts.</p>}
            </div>
            <form
              className="mt-4 grid gap-3 rounded-2xl border border-[#dce8d2] bg-white p-4"
              onSubmit={(e) => { e.preventDefault(); patch({ action: "weather", city: wCity.trim(), title: wTitle.trim(), message: wMsgText.trim(), severity: wSev }, "Weather alert published.").then(() => { setWTitle(""); setWMsgText(""); }); }}
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-sm font-semibold">City (or All)
                  <input value={wCity} onChange={(e) => setWCity(e.target.value)} aria-label="City for weather alert" className="mt-1 w-full rounded-xl border border-[#dce8d2] px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-semibold sm:col-span-2">Title
                  <input value={wTitle} onChange={(e) => setWTitle(e.target.value)} placeholder="e.g. Heavy rain expected tomorrow" aria-label="Weather alert title" className="mt-1 w-full rounded-xl border border-[#dce8d2] px-3 py-2 font-normal" />
                </label>
              </div>
              <label className="text-sm font-semibold">Details
                <textarea value={wMsgText} onChange={(e) => setWMsgText(e.target.value)} rows={2} aria-label="Weather alert details" className="mt-1 w-full rounded-xl border border-[#dce8d2] px-3 py-2 font-normal" />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-sm font-semibold">Severity
                  <select value={wSev} onChange={(e) => setWSev(e.target.value)} aria-label="Alert severity" className="ml-2 rounded-xl border border-[#dce8d2] px-3 py-2 font-normal">
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="danger">Danger</option>
                  </select>
                </label>
                <button type="submit" disabled={busy} className="rounded-xl bg-[#14532d] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">Publish Alert</button>
              </div>
            </form>
          </section>

          <section id="complaints" className="mt-10 scroll-mt-24">
            <h2 className="font-extrabold text-[#14532d]">Complaints &amp; Support</h2>
            <div className="mt-2 space-y-2">
              {complaints.map((c) => (
                <article key={c._id} className="rounded-2xl border border-[#dce8d2] bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">{c.subject}</p>
                    {c.status === "open" ? <Badge text="OPEN" tone="amber" /> : <Badge text="RESOLVED" tone="green" />}
                  </div>
                  <p className="mt-0.5 text-xs text-[#5f7161]">By {c.user?.name || "User"} ({ROLE_LABEL[c.user?.role] || c.user?.role || "user"}) · {new Date(c.createdAt).toLocaleString("en-PK")}</p>
                  {c.message && <p className="mt-1.5 text-sm leading-relaxed">{c.message}</p>}
                  {c.status === "resolved" ? (
                    <p className="mt-2 rounded-lg bg-[#f0fdf4] px-3 py-2 text-sm font-medium text-[#166534]">Your reply: {c.adminReply || "Resolved."}</p>
                  ) : (
                    <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); patch({ action: "resolveComplaint", complaintId: c._id, reply: (replies[c._id] || "").trim() }, "Complaint resolved — the user has been notified."); }}>
                      <label className="sr-only" htmlFor={`reply-${c._id}`}>Reply to complaint</label>
                      <input id={`reply-${c._id}`} value={replies[c._id] || ""} onChange={(e) => setReplies((r) => ({ ...r, [c._id]: e.target.value }))} placeholder="Write your reply / solution…" className="min-w-0 flex-1 rounded-xl border border-[#dce8d2] px-3.5 py-2.5 text-sm" />
                      <button type="submit" disabled={busy} className="rounded-xl bg-[#16a34a] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">Reply &amp; Resolve</button>
                    </form>
                  )}
                </article>
              ))}
              {!complaints.length && <p className="text-sm text-[#5f7161]">No complaints filed yet.</p>}
            </div>
          </section>

          <div id="ai" className="mt-10 scroll-mt-24"><AiAssistant audience="admin" /></div>
        </>
      )}
    </PortalShell>
  );
}
