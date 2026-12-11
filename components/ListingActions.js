"use client";
// Listing page ke Buy Now / Place Bid / Message Farmer actions.
//  • Signed-in Buyer: yahin checkout / bid form / chat khulta hai —
//    login par dobara NAHI bheja jata (purana login-loop bug).
//  • Logged out: /login?next=/marketplace/<id>?action=buy|bid|chat
//    — login ke baad wapas isi crop par, form khula hua.
//  • Koi aur role signed-in ho to saaf message + Buyer login link.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fmt } from "@/lib/format";
import ChatPanel from "./ChatPanel";

const PAYMENT_METHODS = ["Cash on Delivery", "JazzCash", "Easypaisa", "Bank Transfer", "Card"];
const inputCls = "mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-3.5 py-2.5 text-sm font-normal";

export default function ListingActions({ listing, initialAction = "" }) {
  const router = useRouter();
  const [me, setMe] = useState(undefined); // undefined = check ho raha hai
  const [mode, setMode] = useState(""); // buy | bid | chat
  const [loaders, setLoaders] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // {kind:'order'|'bid', autoAccepted}
  const [buy, setBuy] = useState({
    quantityKg: listing.quantityKg,
    deliveryName: "",
    deliveryCity: "",
    deliveryAddress: "",
    deliveryPhone: "",
    paymentMethod: "Cash on Delivery",
    loaderId: "",
  });
  const [bid, setBid] = useState({ amountPerKg: "", quantityKg: listing.quantityKg });
  const panelRef = useRef(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setMe(d.user || null);
        if (d.user) {
          setBuy((b) => ({
            ...b,
            deliveryName: d.user.name || "",
            deliveryCity: d.user.city || "",
            deliveryAddress: d.user.address || "",
            deliveryPhone: d.user.phone || "",
          }));
          if (d.user.role === "buyer" && ["buy", "bid", "chat"].includes(initialAction)) {
            setMode(initialAction);
          }
        }
      })
      .catch(() => setMe(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mode === "buy" && me?.role === "buyer" && !loaders.length) {
      fetch("/api/loaders").then((r) => r.json()).then((d) => setLoaders(d.loaders || [])).catch(() => {});
    }
    if (mode) panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const sellerId = listing.seller?._id || listing.seller;
  const isOwn = me && String(me._id) === String(sellerId);
  const available = ["active", "stored"].includes(listing.status) && listing.quantityKg > 0;

  function open(action) {
    setError("");
    setDone(null);
    if (!me) {
      const next = encodeURIComponent(`/marketplace/${listing._id}?action=${action}`);
      router.push(`/login?next=${next}`);
      return;
    }
    if (me.role !== "buyer") {
      setMode("");
      setError(
        isOwn
          ? "Ye aapki apni crop hai — bids Live Bids mein aur orders Orders & Payments mein dekhein."
          : `Aap ${me.role} account se signed-in hain. Buy/Bid ke liye Buyer account se login karein.`
      );
      return;
    }
    setMode((m) => (m === action ? "" : action));
  }

  async function submitBuy(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: listing._id, ...buy, quantityKg: Number(buy.quantityKg), loaderId: buy.loaderId || null }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d.error || "Order nahi bana — dobara try karein.");
        return;
      }
      setDone({ kind: "order" });
      setMode("");
      router.refresh();
    } catch {
      setError("Server se rabta nahi hua — dobara try karein.");
    } finally {
      setBusy(false);
    }
  }

  async function submitBid(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: listing._id, amountPerKg: Number(bid.amountPerKg), quantityKg: Number(bid.quantityKg) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d.error || "Bid nahi lagi — dobara try karein.");
        return;
      }
      setDone({ kind: "bid", autoAccepted: Boolean(d.autoAccepted) });
      setMode("");
      router.refresh();
    } catch {
      setError("Server se rabta nahi hua — dobara try karein.");
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return <p className="mt-5 rounded-xl bg-[#f4f8ec] px-4 py-3 text-sm font-semibold text-[#5f7161]">Ye crop bik chuki hai ya ab available nahi hai. <Link href="/marketplace" className="font-bold text-[#14532d] underline">Marketplace mein aur crops dekhein</Link></p>;
  }

  const buyTotal = listing.pricePerKg * (Number(buy.quantityKg) || 0);
  const bidTotal = (Number(bid.amountPerKg) || 0) * (Number(bid.quantityKg) || 0);

  return (
    <div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={() => open("buy")} className="btn-premium rounded-full bg-[#14532d] px-6 py-3 font-bold text-white">
          Buy Now
        </button>
        <button type="button" onClick={() => open("bid")} className="btn-premium rounded-full border-2 border-[#14532d] px-6 py-3 font-bold text-[#14532d]">
          Place Bid
        </button>
        <button type="button" onClick={() => open("chat")} className="btn-premium rounded-full border-2 border-[#d97706] px-6 py-3 font-bold text-[#92400e]">
          Message Farmer
        </button>
      </div>
      {me === null && (
        <p className="mt-2 text-[13px] font-medium text-[#5f7161]">Buy ya Bid ke liye Buyer login lazmi hai — login ke baad wapas isi crop par aayenge.</p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-[#fee2e2] px-4 py-2.5 text-sm font-medium text-[#991b1b]">
          {error}{" "}
          {me && me.role !== "buyer" && !isOwn && (
            <Link href={`/login?next=${encodeURIComponent(`/marketplace/${listing._id}?action=buy`)}`} className="font-bold underline">Buyer login karein</Link>
          )}
        </p>
      )}
      {done?.kind === "order" && (
        <div role="status" className="mt-4 rounded-2xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm text-[#166534]">
          <p className="font-extrabold">Order confirm ho gaya! 🎉</p>
          <p className="mt-1">Payment held hai — delivery par farmer ko release hogi. Loader ko job bhej di gayi hai, aur order farmer ke paas bhi pohanch gaya hai.</p>
          <p className="mt-2 flex flex-wrap gap-2">
            <Link href="/buyer/dashboard#orders" className="rounded-full bg-[#14532d] px-4 py-1.5 font-bold text-white">My Orders dekhein</Link>
            <Link href="/marketplace" className="rounded-full border border-[#14532d] px-4 py-1.5 font-bold text-[#14532d]">Aur crops dekhein</Link>
          </p>
        </div>
      )}
      {done?.kind === "bid" && (
        <div role="status" className="mt-4 rounded-2xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm text-[#166534]">
          <p className="font-extrabold">{done.autoAccepted ? "Urgent Sale — aapki boli auto-accept ho gayi! 🎉" : "Bid lag gayi! 🎉"}</p>
          <p className="mt-1">
            {done.autoAccepted
              ? "Order ban gaya hai aur loader ko job bhej di gayi hai. Payment held hai."
              : "Farmer ko boli pohanch gayi hai — wo Live Bids mein Accept ya Reject karega. Aapki boli Active Bids mein dikhegi."}
          </p>
          <p className="mt-2 flex flex-wrap gap-2">
            <Link href={done.autoAccepted ? "/buyer/dashboard#orders" : "/buyer/dashboard#bids"} className="rounded-full bg-[#14532d] px-4 py-1.5 font-bold text-white">
              {done.autoAccepted ? "My Orders dekhein" : "Active Bids dekhein"}
            </Link>
            <Link href="/marketplace" className="rounded-full border border-[#14532d] px-4 py-1.5 font-bold text-[#14532d]">Aur crops dekhein</Link>
          </p>
        </div>
      )}

      <div ref={panelRef}>
        {mode === "buy" && me?.role === "buyer" && (
          <form onSubmit={submitBuy} className="anim-pop mt-4 space-y-3 rounded-3xl border border-[#e8ece5] bg-white p-4 shadow-[0_10px_30px_rgba(20,83,45,0.08)] sm:p-5" aria-label="Checkout">
            <h2 className="text-lg font-extrabold text-[#14532d]">Checkout — {listing.crop}</h2>
            <p className="text-sm text-[#5f7161]">{fmt(listing.pricePerKg)}/kg · {listing.quantityKg.toLocaleString()} kg available · Farmer: {listing.seller?.name || "Farmer"} ({listing.city})</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Quantity (kg)
                <input required type="number" min="1" max={listing.quantityKg} value={buy.quantityKg} onChange={(e) => setBuy((b) => ({ ...b, quantityKg: e.target.value }))} aria-label="Quantity in kg" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                Payment Method
                <select value={buy.paymentMethod} onChange={(e) => setBuy((b) => ({ ...b, paymentMethod: e.target.value }))} aria-label="Payment method" className={inputCls}>
                  {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Your Name
                <input required value={buy.deliveryName} onChange={(e) => setBuy((b) => ({ ...b, deliveryName: e.target.value }))} placeholder="Delivery lene wale ka naam" aria-label="Delivery name" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                Phone Number
                <input required value={buy.deliveryPhone} onChange={(e) => setBuy((b) => ({ ...b, deliveryPhone: e.target.value }))} placeholder="03xx xxxxxxx" aria-label="Delivery phone" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                Delivery City
                <input required value={buy.deliveryCity} onChange={(e) => setBuy((b) => ({ ...b, deliveryCity: e.target.value }))} placeholder="City" aria-label="Delivery city" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                Choose Loader (optional)
                <select value={buy.loaderId} onChange={(e) => setBuy((b) => ({ ...b, loaderId: e.target.value }))} aria-label="Choose loader" className={inputCls}>
                  <option value="">Any available loader</option>
                  {loaders.map((l) => (
                    <option key={l._id} value={l._id}>
                      {l.name} · {l.city}{l.vehicleType ? ` · ${l.vehicleType}` : ""}{l.ratePerKg ? ` · Rs. ${l.ratePerKg}/kg` : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-sm font-semibold">
              Full Delivery Address
              <input required value={buy.deliveryAddress} onChange={(e) => setBuy((b) => ({ ...b, deliveryAddress: e.target.value }))} placeholder="Street, area, city" aria-label="Delivery address" className={inputCls} />
            </label>
            <p className="rounded-xl bg-[#f4f8ec] px-3.5 py-2.5 text-sm">
              Total: <b className="text-[#14532d]">{fmt(buyTotal)}</b> · {buy.paymentMethod} — payment delivery tak AgriConnect ke paas held rahegi, phir farmer ko release hogi.
            </p>
            <button type="submit" disabled={busy} className="btn-premium w-full rounded-full bg-[#14532d] py-3 text-base font-bold text-white disabled:opacity-60">
              {busy ? "Order bhej rahe hain…" : `Confirm Order — ${fmt(buyTotal)}`}
            </button>
          </form>
        )}

        {mode === "bid" && me?.role === "buyer" && (
          <form onSubmit={submitBid} className="anim-pop mt-4 space-y-3 rounded-3xl border border-[#e8ece5] bg-white p-4 shadow-[0_10px_30px_rgba(20,83,45,0.08)] sm:p-5" aria-label="Place a bid">
            <h2 className="text-lg font-extrabold text-[#14532d]">Live Bid — {listing.crop}</h2>
            <p className="text-sm text-[#5f7161]">
              Farmer ki price {fmt(listing.pricePerKg)}/kg · {listing.quantityKg.toLocaleString()} kg available.
              {listing.urgent && listing.autoAcceptTotal ? ` Urgent Sale: ${fmt(listing.autoAcceptTotal)} ya zyada ki boli foran accept ho jayegi!` : ""}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Your Bid (Rs. per kg)
                <input required type="number" min="1" value={bid.amountPerKg} onChange={(e) => setBid((b) => ({ ...b, amountPerKg: e.target.value }))} placeholder="e.g. 30" aria-label="Bid price per kg" className={inputCls} />
              </label>
              <label className="block text-sm font-semibold">
                Quantity (kg)
                <input required type="number" min="1" max={listing.quantityKg} value={bid.quantityKg} onChange={(e) => setBid((b) => ({ ...b, quantityKg: e.target.value }))} aria-label="Bid quantity in kg" className={inputCls} />
              </label>
            </div>
            <p className="rounded-xl bg-[#f4f8ec] px-3.5 py-2.5 text-sm">Bid total: <b className="text-[#14532d]">{fmt(bidTotal)}</b> — farmer Accept kare to order ban jayega, payment held rahegi.</p>
            <button type="submit" disabled={busy} className="btn-premium w-full rounded-full bg-[#14532d] py-3 text-base font-bold text-white disabled:opacity-60">
              {busy ? "Bid bhej rahe hain…" : "Submit Bid"}
            </button>
          </form>
        )}

        {mode === "chat" && me?.role === "buyer" && (
          <div className="anim-pop mt-4">
            <ChatPanel
              me={me}
              listingId={listing._id}
              compact
              initialContact={{ _id: sellerId, name: listing.seller?.name || "Farmer", role: "farmer", city: listing.city }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
