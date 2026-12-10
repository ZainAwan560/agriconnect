// Site footer — ORIGINAL preview wala: deep green, gold strip upar,
// 4 columns (brand + social, Quick Links, Contact Us, Our Promise).
import Link from "next/link";
import LeafLogo from "./LeafLogo";

const SOCIALS = [
  { label: "AgriConnect on Facebook", path: "M13.5 22v-8h2.7l.4-3.2h-3.1V8.7c0-.9.3-1.6 1.7-1.6h1.5V4.2c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.7H7.8V14h2.7v8h3Z" },
  { label: "AgriConnect on YouTube", path: "M22 12s0-3.3-.4-4.8a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.7 2 12 2 12s0 3.3.4 4.8c.2.9.9 1.6 1.8 1.8 1.5.4 7.8.4 7.8.4s6.3 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.5.4-4.8.4-4.8ZM10 15.3V8.7L15.5 12 10 15.3Z" },
  { label: "AgriConnect on X", path: "M17.8 4h2.7l-6 6.8L21.5 20h-5.6l-4.3-5.6L6.6 20H3.9l6.4-7.3L3.6 4h5.7l3.9 5.1L17.8 4Zm-1 14.3h1.5L8.5 5.6H6.9l9.9 12.7Z" },
  { label: "AgriConnect on LinkedIn", path: "M6.9 8.6H3.6V21h3.3V8.6ZM5.2 3.5a1.9 1.9 0 1 0 0 3.9 1.9 1.9 0 0 0 0-3.9Zm6.3 7.2c0-.8 0-1.5-.1-2.1h-3.1V21h3.3v-6.6c0-1.6.7-2.6 2.1-2.6 1.3 0 1.9.9 1.9 2.6V21h3.3v-7.1c0-3.4-1.8-5-4.4-5-1.9 0-2.9 1-3 1.8Z" },
];

export default function SiteFooter() {
  return (
    <footer className="bg-[#0b3d20] text-white">
      <div className="h-1 bg-gradient-to-r from-[#14532d] via-[#22c55e] to-[#f59e0b]" aria-hidden="true" />
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <LeafLogo light />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#a7c9b2]">
            Smart Agriculture. Stronger Farmers. Buy, sell, store and deliver crops on one trusted platform.
          </p>
          <div className="mt-4 flex items-center gap-2.5">
            {SOCIALS.map((s) => (
              <span key={s.label} role="img" aria-label={s.label} className="grid h-9 w-9 place-items-center rounded-full bg-white/10">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="#fff" aria-hidden="true"><path d={s.path} /></svg>
              </span>
            ))}
          </div>
        </div>
        <nav aria-label="Footer quick links">
          <h3 className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#fbbf24]">Quick Links</h3>
          <ul className="mt-3 grid gap-1 text-sm font-medium">
            <li><Link href="/" className="block py-1 text-[#dcfce7] hover:text-white">Home</Link></li>
            <li><Link href="/marketplace" className="block py-1 text-[#dcfce7] hover:text-white">Marketplace</Link></li>
            <li><Link href="/#how" className="block py-1 text-[#dcfce7] hover:text-white">How It Works</Link></li>
            <li><Link href="/#about" className="block py-1 text-[#dcfce7] hover:text-white">About</Link></li>
          </ul>
        </nav>
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#fbbf24]">Contact Us</h3>
          <ul className="mt-3 grid gap-2.5 text-sm font-medium">
            <li>
              <a href="https://wa.me/923001234567" target="_blank" rel="noreferrer" className="flex items-center gap-2.5 py-0.5 text-[#dcfce7] hover:text-white">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#25d366] text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1 .5 2 .8 3 .8.4 0 .7.3.7.7V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.4 0 .7.3.7.7 0 1.2.3 2.2.8 3.2.1.3.1.7-.2 1l-2.2 2.2Z" /></svg>
                </span>
                WhatsApp: +92 300 1234567
              </a>
            </li>
            <li>
              <a href="tel:+923001234567" className="flex items-center gap-2.5 py-0.5 text-[#dcfce7] hover:text-white">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-[#fbbf24]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1 .5 2 .8 3 .8.4 0 .7.3.7.7V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.4 0 .7.3.7.7 0 1.2.3 2.2.8 3.2.1.3.1.7-.2 1l-2.2 2.2Z" /></svg>
                </span>
                Phone: +92 300 1234567
              </a>
            </li>
            <li className="flex items-start gap-2.5 py-0.5 text-[#dcfce7]">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-[#fbbf24]">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z" /></svg>
              </span>
              <span>AgriConnect Office,<br />Karachi, Sindh, Pakistan</span>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#fbbf24]">Our Promise</h3>
          <ul className="mt-3 grid gap-1.5 text-sm font-medium text-[#dcfce7]">
            <li className="flex items-center gap-2"><span className="text-[#f59e0b]" aria-hidden="true">★</span> Direct trade — no middleman</li>
            <li className="flex items-center gap-2"><span className="text-[#f59e0b]" aria-hidden="true">★</span> Payment held safely until delivery</li>
            <li className="flex items-center gap-2"><span className="text-[#f59e0b]" aria-hidden="true">★</span> Verified farmers, buyers &amp; loaders</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto w-full max-w-7xl px-4 py-4 text-center text-xs text-[#a7c9b2] lg:text-right">© 2025 AgriConnect. All rights reserved.</p>
      </div>
    </footer>
  );
}
