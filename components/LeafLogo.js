// AgriConnect leaf logo + wordmark (homepage, login, portals — har jagah ek hi).
export default function LeafLogo({ light = false }) {
  return (
    <span className="flex items-center gap-2">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-[#14532d] text-white">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
          <path d="M12 22c5-3 8-7.5 8-13V4h-5C9.5 4 4 9 4 14.5c0 2 .5 3.8 1.3 5.3C7 17 9 14.5 12 13c-.5 2.5-.5 5 0 9Z" />
        </svg>
      </span>
      <span className={`text-lg font-extrabold tracking-tight ${light ? "text-white" : "text-[#14532d]"}`}>
        Agri<span className="text-[#16a34a]">Connect</span>
      </span>
    </span>
  );
}
