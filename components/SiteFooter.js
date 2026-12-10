import Link from "next/link";
import LeafLogo from "./LeafLogo";

export default function SiteFooter() {
  return (
    <footer className="bg-[#0b3d20] text-white">
      <div className="h-1 bg-gradient-to-r from-[#14532d] via-[#22c55e] to-[#f59e0b]" aria-hidden="true" />
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-6 px-4 py-8 lg:flex-row lg:justify-between">
        <LeafLogo light />
        <nav className="flex flex-wrap items-center justify-center gap-x-3 text-sm font-medium" aria-label="Footer">
          <Link href="/" className="hover:text-[#bbf7d0]">Home</Link>
          <Link href="/marketplace" className="hover:text-[#bbf7d0]">Marketplace</Link>
          <Link href="/#how" className="hover:text-[#bbf7d0]">How It Works</Link>
          <Link href="/#about" className="hover:text-[#bbf7d0]">About</Link>
        </nav>
        <p className="text-xs text-[#a7c9b2]">Smart Agriculture. Stronger Farmers.</p>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto w-full max-w-7xl px-4 py-4 text-center text-xs text-[#a7c9b2] lg:text-right">© 2025 AgriConnect. All rights reserved.</p>
      </div>
    </footer>
  );
}
