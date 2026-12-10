"use client";
// Ndugu-style circular category photo icons — selected par green ring,
// All Products par live count badge.
import Image from "next/image";

const CATS = [
  { name: "All", img: null },
  { name: "Wheat", img: "/images/wheat.jpg" },
  { name: "Rice", img: "/images/rice.jpg" },
  { name: "Corn", img: "/images/corn.webp" },
  { name: "Potatoes", img: "/images/potatoes.png" },
  { name: "Tomatoes", img: "/images/tomatoes.jpg" },
  { name: "Onions", img: "/images/onions.jpg" },
  { name: "Others", img: "/images/warehouse.webp" },
];

export default function CategoryCircles({ active, onPick, counts = {} }) {
  return (
    <div className="ndugu-scroll flex gap-4 overflow-x-auto pb-2" role="list">
      {CATS.map((c) => (
        <button key={c.name} type="button" onClick={() => onPick(c.name)} aria-pressed={active === c.name} className="flex w-20 shrink-0 flex-col items-center gap-1.5">
          <span className={`relative grid h-16 w-16 place-items-center overflow-hidden rounded-full ${active === c.name ? "ring-4 ring-[#16a34a]" : "ring-1 ring-[#dce8d2]"}`}>
            {c.img ? <Image src={c.img} alt="" fill className="object-cover" sizes="64px" /> : <span className="grid h-full w-full place-items-center bg-[#14532d] text-xl text-white">▦</span>}
            {c.name === "All" && counts.All ? <span className="absolute -right-0 -top-0 rounded-full bg-[#16a34a] px-1.5 text-[10px] font-bold text-white">{counts.All}</span> : null}
          </span>
          <span className="text-xs font-semibold text-[#1a2e1a]">{c.name === "All" ? "All Products" : c.name}</span>
        </button>
      ))}
    </div>
  );
}
