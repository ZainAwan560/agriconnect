// AgriConnect leaf logo + wordmark — ORIGINAL preview wala: gradient
// green circle mein safed leaf, saath "AgriConnect" aur neeche
// "GROW TOGETHER" tagline. Homepage, login, portals — har jagah ek hi.
// Sirf logo ka nishan (gradient sabz gola + safed leaf) — navbar,
// portals, AI Assistant header, har jagah yehi asal AgriConnect
// logo lagta hai, koi generic/emoji nishan nahi. Favicon
// (app/icon.svg) bhi isi nishan ki copy hai.
export function LeafLogoMark({ className = "h-10 w-10" }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#22c55e] to-[#14532d] shadow-sm ${className}`}>
      <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="none" aria-hidden="true">
        <path
          d="M12 20c-3.8 0-6.5-2.8-6.5-7.2 0-3.8 2.7-7.3 8.3-8.2 1-.2 1.9.5 1.8 1.5C15.3 11 13.9 15.5 12 20Z"
          fill="#fff"
        />
        <path d="M12 20c.2-4.8 1.6-8.8 4-11.8" stroke="#16a34a" strokeWidth="1.3" strokeLinecap="round" />
        <path
          d="M6.5 20.5c-1.9-.6-3-2.4-2.9-5 2.9.2 4.7 1.5 5.3 3.9"
          fill="#bbf7d0"
        />
      </svg>
    </span>
  );
}

export default function LeafLogo({ light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LeafLogoMark />
      <span className="leading-none">
        <span className={`block text-[19px] font-extrabold tracking-tight ${light ? "text-white" : "text-[#14532d]"}`}>
          Agri<span className="text-[#16a34a]">Connect</span>
        </span>
        <span className={`mt-1 block text-[10px] font-bold uppercase tracking-[0.22em] ${light ? "text-[#bbf7d0]" : "text-[#5f7161]"}`}>
          Grow Together
        </span>
      </span>
    </span>
  );
}
