// Live mandi board — /api/mandi (Atlas mandi_rates) se padhta hai.
import { fmt } from "@/lib/format";

export default async function MandiBoard() {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const rates = await fetch(`${base}/api/mandi`, { cache: "no-store" }).then((r) => r.json()).then((d) => d.rates || []).catch(() => []);
  if (!rates.length) return null;
  return (
    <section className="rounded-3xl border border-[#dce8d2] bg-white p-5">
      <h2 className="text-xl font-extrabold text-[#14532d]">Today&apos;s Mandi Rates</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {rates.map((r) => (
          <p key={r._id} className="flex justify-between rounded-xl bg-[#f4f8ec] px-3 py-2 text-sm">
            <span className="font-semibold">{r.crop} · {r.city}</span><span className="font-bold text-[#14532d]">{fmt(r.ratePerKg)}/kg</span>
          </p>
        ))}
      </div>
    </section>
  );
}
