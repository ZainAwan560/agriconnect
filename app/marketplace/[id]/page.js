// Listing detail — photo, freshness, seller, bid history, Buy Now /
// Place Bid (login zaroori; payment method + delivery address yahin
// se jata hai, payment HELD rehti hai).
import Image from "next/image";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import Reveal from "@/components/Reveal";
import { fmt, listingSku } from "@/lib/format";

const IMG = { Wheat: "/images/wheat.jpg", Rice: "/images/rice.jpg", Corn: "/images/corn.webp", Potatoes: "/images/potatoes.png", Tomatoes: "/images/tomatoes.jpg", Onions: "/images/onions.jpg" };

async function getData(id) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return fetch(`${base}/api/listings/${id}`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({}));
}

export default async function ListingDetailPage({ params }) {
  const { id } = await params;
  const { listing, bids } = await getData(id);
  if (!listing) return <div className="grid min-h-screen place-items-center"><p>Listing nahi mili. <Link className="font-bold text-[#14532d]" href="/marketplace">Marketplace</Link></p></div>;
  return (
    <div className="anim-page min-h-screen bg-white">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-6 lg:grid-cols-2">
        <Reveal variant="left">
        <div className="img-zoom relative h-80 overflow-hidden rounded-3xl shadow-[0_18px_40px_rgba(20,83,45,0.14)]">
          <Image src={listing.imageUrl || IMG[listing.category] || "/images/warehouse.webp"} alt={listing.crop} fill className="object-cover" />
          {listing.urgent && <span className="absolute left-3 top-3 rounded-full bg-[#b91c1c] px-3 py-1 text-xs font-bold text-white shadow">URGENT SALE{listing.autoAcceptTotal ? ` — Auto-accept ${fmt(listing.autoAcceptTotal)}` : ""}</span>}
          <span className="absolute right-3 top-3 rounded-full bg-[#16a34a] px-3 py-1 text-xs font-bold text-white shadow">{listing.status === "stored" ? "In Warehouse" : "Published"}</span>
        </div>
        </Reveal>
        <Reveal variant="right">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#101f10]">{listing.crop}</h1>
          <p className="mt-1 text-[#5f7161]">
            {listing.category} · {listing.city} · by <span className="font-semibold text-[#1a2e1a]">{listing.seller?.name}</span>
            {listing.seller?.rating ? <span className="text-[#d97706]"> ★ {listing.seller.rating}</span> : null}
            {" "}· SKU <span className="font-mono text-[13px]">{listingSku(listing)}</span>
          </p>
          <div className="mt-4" aria-label={`Freshness ${listing.freshness} percent`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#5f7161]">Crop Freshness</p>
              <p className={`text-sm font-extrabold ${listing.freshness >= 85 ? "text-[#16a34a]" : listing.freshness >= 65 ? "text-[#ca8a04]" : "text-[#ea580c]"}`}>{listing.freshness}%</p>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#e5eedd]">
              <div className={`h-full rounded-full ${listing.freshness >= 85 ? "bg-gradient-to-r from-[#4ade80] to-[#16a34a]" : listing.freshness >= 65 ? "bg-gradient-to-r from-[#fde047] to-[#eab308]" : "bg-gradient-to-r from-[#fdba74] to-[#f97316]"}`} style={{ width: `${listing.freshness}%` }} />
            </div>
            <p className="mt-1 text-xs text-[#5f7161]">{listing.freshness >= 85 ? "Very fresh — harvested recently, best quality." : listing.freshness >= 65 ? "Fresh — good quality, sell soon for the best price." : "Getting old — consider an Urgent Sale so it does not spoil."}</p>
          </div>
          <p className="mt-4 text-4xl font-extrabold text-[#d97706]">{fmt(listing.pricePerKg)}<span className="text-base font-semibold text-[#5f7161]"> /kg</span></p>
          <p className="mt-1 text-sm">{listing.quantityKg.toLocaleString()} kg available · Stock value <span className="font-extrabold text-[#16a34a]">{fmt(listing.pricePerKg * listing.quantityKg)}</span></p>
          {/* Buy Now / Place Bid forms Buyer dashboard ke andar bhi hain;
              yahan se login ke baad isi listing par wapas bheja jata hai. */}
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/login?next=/marketplace/${listing._id}`} className="btn-premium rounded-full bg-[#14532d] px-6 py-3 font-bold text-white">Buy Now</Link>
            <Link href={`/login?next=/marketplace/${listing._id}`} className="btn-premium rounded-full border-2 border-[#14532d] px-6 py-3 font-bold text-[#14532d]">Place Bid</Link>
          </div>
          <h2 className="mt-8 text-lg font-extrabold">Bid History</h2>
          <div className="mt-2 space-y-2">
            {(bids || []).map((b) => (
              <p key={b._id} className="flex justify-between rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm">
                <span className="font-semibold">{b.buyer?.name} · {b.buyer?.city}</span>
                <span className="font-bold text-[#14532d]">{fmt(b.amountPerKg)}/kg · {b.status}</span>
              </p>
            ))}
            {!bids?.length && <p className="text-sm text-[#5f7161]">Abhi koi boli nahi aayi.</p>}
          </div>
        </div>
        </Reveal>
      </main>
      <SiteFooter />
    </div>
  );
}
