"use client";
// Product card — ORIGINAL preview wala Ndugu style: badi photo (h-44),
// URGENT SALE top-left, Published / In Warehouse / Sold badge top-right,
// bid count bottom-right, ★ Best Seller / ● Fresh bottom-left, phir
// saaf label/value rows — Category · City, Stock available (green dot),
// Unit price (gold, bara), SKU (mono), Stock value (green, top border),
// patli freshness bar + "Fresh %", seller + stars, Urgent auto-accept
// note, warehouse pickup note, aur View Details.
// NOTE: fmt / listingSku lib/format.js (server-safe) se aate hain —
// yahan se export NAHI hote (wahi fmt() crash fix barqarar hai).
import Image from "next/image";
import Link from "next/link";
import { fmt, listingSku } from "@/lib/format";
import { Stars } from "./PortalShell";

const IMG = { Wheat: "/images/wheat.jpg", Rice: "/images/rice.jpg", Corn: "/images/corn.webp", Potatoes: "/images/potatoes.png", Tomatoes: "/images/tomatoes.jpg", Onions: "/images/onions.jpg" };

function kgFmt(kg) {
  return `${Number(kg || 0).toLocaleString("en-PK")} kg`;
}

export default function CropCard({ listing, showActions = false }) {
  const img = listing.imageUrl || IMG[listing.category] || "/images/warehouse.webp";
  const pubBadge =
    listing.status === "stored"
      ? { text: "In Warehouse", cls: "bg-[#fef3c7] text-[#92400e]" }
      : listing.status === "sold"
        ? { text: "Sold", cls: "bg-[#1d4ed8] text-white" }
        : listing.status === "cancelled"
          ? { text: "Cancelled", cls: "bg-[#dc2626] text-white" }
          : { text: "Published", cls: "bg-[#16a34a] text-white" };
  const bidCount = listing.bidCount || 0;
  const totalValue = listing.pricePerKg * listing.quantityKg;
  const warehouseName = listing.warehouse?.name || listing.warehouseName || "";
  return (
    <article className="anim-card flex flex-col overflow-hidden rounded-2xl border border-[#e8ece5] bg-white shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
      <Link href={`/marketplace/${listing._id}`} className="img-zoom relative block w-full text-left" aria-label={`View ${listing.crop} listing`}>
        <span className="relative block h-44 w-full">
          <Image src={img} alt={listing.crop} fill className="object-cover" sizes="(max-width:768px) 100vw, 25vw" />
        </span>
        {listing.urgent && (
          <span className="absolute left-2.5 top-2.5 inline-block whitespace-nowrap rounded-full bg-[#fee2e2] px-2.5 py-0.5 text-xs font-semibold text-[#991b1b]">
            URGENT SALE
          </span>
        )}
        <span className={`absolute right-2.5 top-2.5 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${pubBadge.cls}`}>
          {pubBadge.text}
        </span>
        {bidCount > 0 && (
          <span className="absolute bottom-2.5 right-2.5 inline-block whitespace-nowrap rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-xs font-semibold text-[#92400e]">
            {bidCount} bid{bidCount > 1 ? "s" : ""}
          </span>
        )}
        {listing.status === "active" && bidCount >= 2 ? (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-gradient-to-r from-[#d97706] to-[#f59e0b] px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-white shadow">
            ★ Best Seller
          </span>
        ) : listing.status === "active" && listing.freshness >= 90 ? (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#16a34a] px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-white shadow">
            ● Fresh
          </span>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[15px] font-bold leading-snug text-[#1a2e1a]">{listing.crop}</h3>
        <dl className="mt-2.5 grid gap-1.5 text-[12.5px]">
          <div className="flex items-baseline justify-between gap-2">
            <dt className="shrink-0 text-[#8a978a]">Category</dt>
            <dd className="truncate font-medium text-[#41543f]">{listing.category} · {listing.city}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <dt className="shrink-0 text-[#8a978a]">Stock available</dt>
            <dd className="font-semibold text-[#1a2e1a]">
              <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#22c55e] align-middle" aria-hidden="true" />
              {kgFmt(listing.quantityKg)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <dt className="shrink-0 text-[#8a978a]">Unit price</dt>
            <dd className="text-[15px] font-extrabold text-[#d97706]">{fmt(listing.pricePerKg)}<span className="text-[11px] font-medium text-[#8a978a]"> /kg</span></dd>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <dt className="shrink-0 text-[#8a978a]">SKU</dt>
            <dd className="font-mono text-[11.5px] font-medium tracking-wide text-[#5f7161]">{listingSku(listing)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-2 border-t border-[#f1f4ec] pt-1.5">
            <dt className="shrink-0 text-[#8a978a]">Stock value</dt>
            <dd className="text-[14px] font-extrabold text-[#16a34a]">{fmt(totalValue)}</dd>
          </div>
        </dl>
        <div className="mt-2.5 flex items-center gap-2" aria-label={`Freshness ${listing.freshness} percent`}>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e5eedd]">
            <div
              className={`h-full rounded-full ${listing.freshness >= 85 ? "bg-[#22c55e]" : listing.freshness >= 65 ? "bg-[#eab308]" : "bg-[#f97316]"}`}
              style={{ width: `${listing.freshness}%` }}
            />
          </div>
          <span className="text-[11px] font-bold text-[#3f6212]">Fresh {listing.freshness}%</span>
        </div>
        <p className="mt-1.5 text-[12.5px] text-[#5f7161]">
          by <span className="font-medium text-[#1a2e1a]">{listing.seller?.name || "Farmer"}</span>{" "}
          <Stars value={listing.seller?.rating || 0} size="text-xs" />
        </p>
        {listing.urgent && listing.autoAcceptTotal ? (
          <p className="mt-2 rounded-lg bg-[#fef3c7] px-2.5 py-1.5 text-xs font-semibold text-[#92400e]">
            Urgent Sale: first bid of {fmt(listing.autoAcceptTotal)} or more wins instantly!
          </p>
        ) : null}
        {warehouseName ? (
          <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-[#eff6ff] px-2.5 py-1.5 text-xs font-semibold text-[#1d4ed8]">
            Stored at {warehouseName} — loader picks up from the warehouse
          </p>
        ) : null}
        <div className="mt-auto space-y-2 pt-2">
          <Link href={`/marketplace/${listing._id}`} className="btn-premium block rounded-full bg-[#14532d] py-2.5 text-center text-sm font-bold text-white">
            View Details
          </Link>
          {showActions && ["active", "stored"].includes(listing.status) && (
            <div className="grid grid-cols-2 gap-2">
              <Link href={`/marketplace/${listing._id}?action=buy`} className="btn-premium block rounded-full bg-[#16a34a] py-2 text-center text-[13px] font-bold text-white">
                Buy Now
              </Link>
              <Link href={`/marketplace/${listing._id}?action=bid`} className="btn-premium block rounded-full border-2 border-[#14532d] py-2 text-center text-[13px] font-bold text-[#14532d]">
                Place Bid
              </Link>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
