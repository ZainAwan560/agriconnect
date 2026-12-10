// Listing detail — photo, freshness, seller, bid history, Buy Now /
// Place Bid (login zaroori; payment method + delivery address yahin
// se jata hai, payment HELD rehti hai).
import Image from "next/image";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { fmt } from "@/components/CropCard";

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
        <div className="img-zoom relative h-80 overflow-hidden rounded-3xl">
          <Image src={listing.imageUrl || "/images/wheat.jpg"} alt={listing.crop} fill className="object-cover" />
          {listing.urgent && <span className="absolute left-3 top-3 rounded-full bg-[#b91c1c] px-3 py-1 text-xs font-bold text-white">URGENT SALE{listing.autoAcceptTotal ? ` — Auto-accept ${fmt(listing.autoAcceptTotal)}` : ""}</span>}
        </div>
        <div>
          <h1 className="text-3xl font-extrabold text-[#1a2e1a]">{listing.crop}</h1>
          <p className="mt-1 text-[#5f7161]">{listing.city} · {listing.seller?.name} · Freshness {listing.freshness}%</p>
          <p className="mt-4 text-4xl font-extrabold text-[#14532d]">{fmt(listing.pricePerKg)}<span className="text-base font-semibold text-[#5f7161]"> /kg</span></p>
          <p className="mt-1 text-sm">{listing.quantityKg.toLocaleString()} kg available · Total {fmt(listing.pricePerKg * listing.quantityKg)}</p>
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
      </main>
      <SiteFooter />
    </div>
  );
}
