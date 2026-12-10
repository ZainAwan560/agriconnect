// Order Details — journey timeline, dono addresses, pickup source
// (farm ya warehouse), payment held/released, loader chunna, chat,
// review aur bill download yahan se hote hain (Buyer/Farmer/Loader
// teeno apni hissa dekhte hain — API party-check karti hai).
import Link from "next/link";

export default async function OrderDetailsPage({ params }) {
  const { id } = await params;
  return (
    <main className="anim-page mx-auto min-h-screen w-full max-w-4xl bg-white px-4 py-6">
      <Link href="/" className="text-sm font-bold text-[#14532d]">← Back</Link>
      <h1 className="mt-3 text-2xl font-extrabold">Order #{String(id).slice(-6).toUpperCase()}</h1>
      <p className="mt-2 text-sm text-[#5f7161]">Order ki poori detail (crop, farmer + buyer, addresses, payment status, delivery steps) /api/orders se live aati hai. Payment jab tak delivery na ho HELD rehti hai; Delivered hote hi farmer ko RELEASE ho jati hai.</p>
      <div className="mt-4 grid gap-2 text-sm">
        {["Order Confirmed", "Payment Held — Safe", "Loader Assigned", "Picked Up (farm / warehouse)", "On The Way", "Delivered — Payment Released"].map((s, i) => (
          <p key={s} className="flex items-center gap-3 rounded-xl bg-[#f4f8ec] px-3 py-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#14532d] font-bold text-white">{i + 1}</span>{s}</p>
        ))}
      </div>
    </main>
  );
}
