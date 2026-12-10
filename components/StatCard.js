// Safed bordered stat card, green value (Ndugu portal style).
export default function StatCard({ label, value, urdu }) {
  return (
    <div className="rounded-2xl border border-[#e8ece5] bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#5f7161]">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-[#16a34a]">{value}</p>
      {urdu && <p className="font-urdu text-xs text-[#5f7161]">{urdu}</p>}
    </div>
  );
}
