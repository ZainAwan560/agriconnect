// Live mandi board — ORIGINAL preview wala: safed card, chart icon ke
// saath "Today's Mandi Rates", LIVE badge (updated date ke saath), aur
// har crop ka apna halka-green box jisme sheher-wise rates hain.
// Data /api/mandi (Atlas mandi_rates) se live aata hai.
// NOTE: fmt lib/format.js (server-safe) se import hota hai — yahi
// fmt() crash fix hai, barqarar hai.
import { fmt } from "@/lib/format";
import { NavIcon } from "./PortalShell";

export default async function MandiBoard() {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const rates = await fetch(`${base}/api/mandi`, { cache: "no-store" }).then((r) => r.json()).then((d) => d.rates || []).catch(() => []);
  if (!rates.length) {
    return (
      <section className="rounded-2xl border border-[#dce8d2] bg-white p-4 shadow-sm sm:p-5">
        <h3 className="flex items-center gap-2 text-lg font-extrabold text-[#14532d]">
          <NavIcon name="chart" className="h-5 w-5" /> Today&apos;s Mandi Rates
        </h3>
        <div className="mt-3 rounded-xl border border-dashed border-[#d5ddd0] bg-[#f8faf7] p-4 text-center text-[13px] text-[#5f7161]">
          No mandi rates available right now.
        </div>
      </section>
    );
  }
  const crops = [...new Set(rates.map((r) => r.crop))];
  const latest = rates.reduce((acc, r) => (r.updatedAt && (!acc || r.updatedAt > acc) ? r.updatedAt : acc), null);
  const updatedLabel = latest
    ? new Date(latest).toLocaleDateString("en-PK", { day: "numeric", month: "short" })
    : "…";
  return (
    <section className="rounded-2xl border border-[#dce8d2] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-extrabold text-[#14532d]">
          <NavIcon name="chart" className="h-5 w-5" /> Today&apos;s Mandi Rates
        </h3>
        <span className="rounded-full bg-[#f0fdf4] px-3 py-1 text-[11px] font-bold text-[#166534]">
          LIVE · Updated {updatedLabel}
        </span>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {crops.map((crop) => {
          const rows = rates.filter((r) => r.crop === crop);
          return (
            <div key={crop} className="rounded-xl bg-[#f8fbf3] p-3">
              <p className="font-bold text-[#14532d]">{crop}</p>
              <ul className="mt-1.5 grid gap-1 text-sm">
                {rows.slice(0, 4).map((r) => (
                  <li key={r._id} className="flex items-center justify-between gap-2">
                    <span className="text-[#5f7161]">{r.city}</span>
                    <span className="font-bold">{fmt(r.ratePerKg)}/kg</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
