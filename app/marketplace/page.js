// Public marketplace — Ndugu style: "Products" heading, circular
// category photo icons, clean product cards. Live /api/listings se.
"use client";
import { useEffect, useMemo, useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import CategoryCircles from "@/components/CategoryCircles";
import CropCard from "@/components/CropCard";
import Reveal from "@/components/Reveal";

export default function MarketplacePage() {
  const [listings, setListings] = useState([]);
  const [category, setCategory] = useState("All");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const load = () => {
    setLoadError(false);
    fetch("/api/listings")
      .then((r) => { if (!r.ok) throw new Error("listings"); return r.json(); })
      .then((d) => { setListings(d.listings || []); setLoaded(true); })
      .catch(() => { setLoadError(true); setLoaded(true); });
  };
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("category")) setCategory(p.get("category"));
    if (p.get("urgent") === "1") setUrgentOnly(true);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const counts = useMemo(() => {
    const c = { All: listings.length };
    for (const l of listings) c[l.category] = (c[l.category] || 0) + 1;
    return c;
  }, [listings]);
  const shown = listings.filter((l) =>
    (category === "All" || l.category === category) &&
    (!urgentOnly || l.urgent) &&
    (!search || (l.crop || "").toLowerCase().includes(search.toLowerCase()) || (l.city || "").toLowerCase().includes(search.toLowerCase()))
  );
  return (
    <div className="anim-page min-h-screen bg-white">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl px-4 py-5">
        <h1 className="text-2xl font-extrabold text-[#1a2e1a]">Products</h1>
        <p className="text-sm text-[#5f7161]">Fresh crops, direct from farmers — live stock.</p>
        <div className="mt-4"><CategoryCircles active={category} onPick={setCategory} counts={counts} /></div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search crop or city…" aria-label="Search crops" className="w-full max-w-sm rounded-full border border-[#dce8d2] px-4 py-2 text-sm" />
          <button type="button" onClick={() => setUrgentOnly((u) => !u)} aria-pressed={urgentOnly} className={`rounded-full px-4 py-2 text-sm font-bold ${urgentOnly ? "bg-[#b91c1c] text-white" : "bg-[#fef2f2] text-[#b91c1c]"}`}>Urgent Sales</button>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((l, i) => (<Reveal key={l._id} variant="zoom" delay={(i % 4) * 90}><CropCard listing={l} showActions /></Reveal>))}
        </div>
        {!loaded && <p className="mt-6 text-sm text-[#5f7161]">Crops load ho rahi hain…</p>}
        {loaded && loadError && !shown.length && (
          <p className="mt-6 text-sm text-[#5f7161]">
            Crops load nahi ho sakin.{" "}
            <button type="button" onClick={load} className="font-bold text-[#14532d] underline">Dobara try karein</button>
          </p>
        )}
        {loaded && !loadError && !shown.length && <p className="mt-6 text-sm text-[#5f7161]">Is category mein abhi koi crop nahi hai.</p>}
      </main>
      <SiteFooter />
    </div>
  );
}
