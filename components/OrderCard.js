// Order card — ORIGINAL preview wala: crop photo thumb, status +
// payment badges, qty/total, payment method, held/released wali
// halki-green note, Pickup → Deliver addresses, aur
// "View Full Order Details →" button.
import Image from "next/image";
import Link from "next/link";
import { fmt } from "@/lib/format";
import StartChatButton from "./StartChatButton";

const IMG = { Wheat: "/images/wheat.jpg", Rice: "/images/rice.jpg", Corn: "/images/corn.webp", Potatoes: "/images/potatoes.png", Tomatoes: "/images/tomatoes.jpg", Onions: "/images/onions.jpg" };

function Badge({ text, tone }) {
  const tones = {
    green: "bg-[#dcfce7] text-[#166534]",
    gold: "bg-[#fef3c7] text-[#92400e]",
    red: "bg-[#fee2e2] text-[#991b1b]",
    gray: "bg-[#e5e7eb] text-[#374151]",
    blue: "bg-[#dbeafe] text-[#1e40af]",
  };
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{text}</span>;
}

function statusBadge(status) {
  switch (status) {
    case "confirmed": return <Badge text="Order Confirmed" tone="blue" />;
    case "delivered": return <Badge text="Delivered" tone="green" />;
    case "completed": return <Badge text="Completed" tone="green" />;
    case "cancelled": return <Badge text="Cancelled" tone="red" />;
    default: return <Badge text={status} tone="gray" />;
  }
}

function timeAgo(iso) {
  if (!iso) return "";
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function OrderCard({ order, me = null }) {
  const buyerId = order.buyer?._id || order.buyer;
  const sellerId = order.seller?._id || order.seller;
  const otherParty = me && String(buyerId) === String(me._id)
    ? { _id: sellerId, name: order.seller?.name || "Farmer", role: "farmer", city: order.seller?.city || "" }
    : me && String(sellerId) === String(me._id)
      ? { _id: buyerId, name: order.buyer?.name || "Buyer", role: "buyer", city: order.buyer?.city || "" }
      : null;
  const img = IMG[String(order.crop || "").split(" ")[0]] || "/images/warehouse.webp";
  return (
    <article className="rounded-xl border border-[#e8ece5] bg-white p-3.5 shadow-sm">
      <div className="flex gap-3">
        <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg">
          <Image src={img} alt={order.crop} fill className="object-cover" sizes="56px" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{order.crop}</h3>
            {statusBadge(order.status)}
            {order.paymentStatus === "released" ? <Badge text="Payment Released" tone="green" /> : <Badge text="Payment Held — Safe" tone="gold" />}
          </div>
          <p className="text-sm text-[#5f7161]">
            {Number(order.quantityKg || 0).toLocaleString("en-PK")} kg · Total <span className="font-bold text-[#14532d]">{fmt(order.totalAmount)}</span>
          </p>
          <p className="text-sm text-[#5f7161]">
            Order #{String(order._id).slice(-6).toUpperCase()} · Paid by <span className="font-medium text-[#1a2e1a]">{order.paymentMethod}</span>
            {order.createdAt ? <> · {timeAgo(order.createdAt)}</> : null}
          </p>
        </div>
      </div>
      <p className="mt-2 rounded-lg bg-[#f4f8ec] px-3 py-2 text-xs font-medium leading-relaxed text-[#3f6212]">
        {order.paymentStatus === "held"
          ? "Payment is held safely by AgriConnect. It will be released to the farmer as soon as the delivery is completed."
          : "Payment has been released to the farmer."}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-[#5f7161]">
        <span className="font-bold text-[#166534]">Pickup — {order.pickupSource === "warehouse" ? `Warehouse: ${order.pickupName || ""}` : "Farmer"}:</span>{" "}
        {order.pickupAddress || "—"}
        <span className="mx-1 font-bold text-[#14532d]" aria-hidden="true">→</span>
        <span className="font-bold text-[#92400e]">Deliver to:</span>{" "}
        {[order.deliveryName, order.deliveryAddress, order.deliveryCity].filter(Boolean).join(", ") || "—"}
        {order.deliveryPhone ? <> · <span className="font-bold text-[#92400e]">Buyer phone:</span> {order.deliveryPhone}</> : null}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={`/orders/${order._id}`} className="rounded-lg bg-[#14532d] px-4 py-2 text-sm font-bold text-white">
          View Full Order Details →
        </Link>
        {otherParty?._id && (
          <StartChatButton
            contact={otherParty}
            myRole={me.role}
            label={`Message ${otherParty.role === "farmer" ? "Farmer" : "Buyer"}`}
            className="btn-premium inline-flex items-center gap-1.5 rounded-lg border-2 border-[#16a34a] px-4 py-2 text-sm font-bold text-[#166534]"
          />
        )}
      </div>
    </article>
  );
}
