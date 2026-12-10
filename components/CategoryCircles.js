"use client";
// Ndugu-style category circles — ORIGINAL preview wale: bare gol
// photo icons (68px), selected par green ring (ring-offset ke saath),
// "All Products" par green grid disc + live count badge, neeche label.
import Image from "next/image";
import { NavIcon } from "./PortalShell";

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
    <div className="ndugu-scroll -mx-1 flex gap-4 overflow-x-auto px-1 pb-1 pt-1" role="group" aria-label="Crop categories">
      {CATS.map((c) => {
        const selected = active === c.name;
        const count = c.name === "All" ? counts.All : counts[c.name];
        return (
          <button
            key={c.name}
            type="button"
            onClick={() => onPick(c.name)}
            aria-pressed={selected}
            className="group w-[76px] shrink-0 text-center"
          >
            <span
              className={`relative mx-auto grid h-[68px] w-[68px] place-items-center rounded-full transition-all ${
                selected
                  ? "ring-[3px] ring-[#16a34a] ring-offset-2 ring-offset-white"
                  : "ring-1 ring-[#e5e7eb] group-hover:ring-2 group-hover:ring-[#bbf7d0]"
              }`}
            >
              {c.name === "All" ? (
                <span className={`grid h-full w-full place-items-center rounded-full ${selected ? "bg-[#16a34a] text-white" : "bg-[#f0fdf4] text-[#16a34a]"}`}>
                  <NavIcon name="grid" className="h-7 w-7" />
                </span>
              ) : c.img ? (
                <span className="relative block h-full w-full overflow-hidden rounded-full">
                  <Image src={c.img} alt="" fill className="object-cover" sizes="68px" />
                </span>
              ) : (
                <span className="grid h-full w-full place-items-center rounded-full bg-[#f0fdf4] text-2xl" aria-hidden="true">🌾</span>
              )}
              {typeof count === "number" && count > 0 && (
                <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-[#16a34a] px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
                  {count}
                </span>
              )}
            </span>
            <span className={`mt-1.5 block truncate text-[11.5px] leading-tight ${selected ? "font-bold text-[#14532d]" : "font-medium text-[#5f7161]"}`}>
              {c.name === "All" ? "All Products" : c.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
