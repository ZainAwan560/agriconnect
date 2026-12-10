"use client";
// Ndugu-style clean product card: badi photo, Published badge, phir
// saaf label/value rows — Category, Stock, Unit price, SKU, Stock value
// (green), freshness meter, seller + rating, Buy Now / Place Bid.
import Image from "next/image";
import Link from "next/link";

const IMG = { Wheat: "/images/wheat.jpg", Rice: "/images/rice.jpg", Corn: "/images/corn.webp", Potatoes: "/images/potatoes.png", Tomatoes: "/images/tomatoes.jpg", Onions: "/images/onions.jpg" };
export const fmt = (n) => `Rs. ${Number(n || 0).toLocaleString("en-PK")}`;
export function listingSku(l) { return `AGC-${(l.category || "OTH").slice(0, 3).toUpperCase()}-${String(l._id).slice(-6).toUpperCase()}`; }

export default function CropCard({ listing }) {
  const img = listing.imageUrl || IMG[listing.category] || "/images/warehouse.webp";
  return (
    <article className="anim-card overflow-hidden rounded-2xl border border-[#e8ece5] bg-white">
      <div className="img-zoom relative h-44">
        <Image src={img} alt={listing.crop} fill className="object-cover" sizes="(max-width:768px) 100vw, 25vw" />
        {listing.urgent && <span className="absolute left-2 top-2 rounded-full bg-[#b91c1c] px-2.5 py-1 text-[11px] font-bold text-white">URGENT SALE</span>}
        <span className="absolute bottom-2 left-2 rounded-full bg-[#16a34a] px-2.5 py-1 text-[11px] font-bold text-white">{listing.status === "stored" ? "In Warehouse" : "Published"}</span>
      </div>
      <div className="space-y-1.5 p-4 text-sm">
        <h3 className="text-base font-bold text-[#1a2e1a]">{listing.crop}</h3>
        <p className="flex justify-between"><span className="text-[#5f7161]">Category</span><span className="font-semibold">{listing.category}</span></p>
        <p className="flex justify-between"><span className="text-[#5f7161]">Stock available</span><span className="font-semibold"><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#16a34a]" />{listing.quantityKg.toLocaleString()} kg</span></p>
        <p className="flex justify-between"><span className="text-[#5f7161]">Unit price</span><span className="font-semibold">{fmt(listing.pricePerKg)}/kg</span></p>
        <p className="flex justify-between"><span className="text-[#5f7161]">SKU</span><span className="font-semibold">{listingSku(listing)}</span></p>
        <p className="flex justify-between"><span className="text-[#5f7161]">Stock value</span><span className="font-bold text-[#16a34a]">{fmt(listing.pricePerKg * listing.quantityKg)}</span></p>
        <div aria-label={`Freshness ${listing.freshness}%`}>
          <div className="flex justify-between text-xs"><span className="text-[#5f7161]">Freshness</span><span className="font-bold text-[#14532d]">{listing.freshness}%</span></div>
          <div className="mt-1 h-2 rounded-full bg-[#eef6e4]"><div className="h-2 rounded-full bg-[#16a34a]" style={{ width: `${listing.freshness}%` }} /></div>
        </div>
        <p className="text-xs text-[#5f7161]">{listing.seller?.name || "Farmer"} · {listing.city}{listing.seller?.rating ? ` · ★ ${listing.seller.rating}` : ""}</p>
        <Link href={`/marketplace/${listing._id}`} className="btn-premium mt-2 block rounded-full bg-[#14532d] py-2.5 text-center font-bold text-white">View Details</Link>
      </div>
    </article>
  );
}
