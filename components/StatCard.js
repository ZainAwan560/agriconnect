// Ndugu-style clean stat card — ORIGINAL preview wala: white panel,
// light border, chhota uppercase grey label, dark-green bara value,
// neeche hint aur (Farmer mein) halki Urdu line.
export default function StatCard({ label, value, hint, urdu }) {
  return (
    <div className="anim-card rounded-2xl border border-[#e8ece5] bg-white p-4 shadow-[0_1px_3px_rgba(20,40,20,0.05)]">
      <p className="whitespace-nowrap text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8a978a]">{label}</p>
      <p className="mt-1 whitespace-nowrap text-[18px] font-extrabold leading-tight text-[#14532d] sm:text-[22px]">{value}</p>
      {urdu && <p className="font-urdu block text-left text-[11.5px] leading-[1.8] text-[#3f6212]">{urdu}</p>}
      {hint && <p className="mt-0.5 text-[11px] leading-snug text-[#8a978a]">{hint}</p>}
    </div>
  );
}
