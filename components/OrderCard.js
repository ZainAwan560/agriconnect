// Order card — payment held/released badge ke saath.
import Link from "next/link";
import { fmt } from "@/lib/format";

export default function OrderCard({ order }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e8ece5] bg-white p-4">
      <div>
        <p className="font-bold text-[#1a2e1a]">{order.crop} · {order.quantityKg.toLocaleString()} kg</p>
        <p className="text-sm text-[#5f7161]">{fmt(order.totalAmount)} · {order.paymentMethod}</p>
        <p className="text-xs text-[#5f7161]">Pickup: {order.pickupSource === "warehouse" ? `Warehouse (${order.pickupName || ""})` : "Farm"} · {order.pickupAddress}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${order.paymentStatus === "released" ? "bg-[#dcfce7] text-[#166534]" : "bg-[#fef3c7] text-[#92400e]"}`}>
          {order.paymentStatus === "released" ? "Payment Released" : "Payment Held — Safe"}
        </span>
        <Link href={`/orders/${order._id}`} className="rounded-full bg-[#14532d] px-4 py-2 text-sm font-bold text-white">Details</Link>
      </div>
    </div>
  );
}
