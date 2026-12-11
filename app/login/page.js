// THE single login page — /login. ORIGINAL preview design:
// full-page agriculture photo backdrop par card; page NORMAL scroll
// hota hai (koi fixed/overflow trap nahi) taake chhoti phone screen
// par bhi Password field aur button scroll karke mil jayein.
// backdrop par safed form card (card ke andar role photo header hai —
// components/LoginForm), neeche Back to Home / Register ki ek row,
// aur card ke neeche AgriConnect tagline.
import Image from "next/image";
import Link from "next/link";
import LoginForm from "@/components/LoginForm";

export const metadata = { title: "Login — AgriConnect" };

export default async function LoginPage({ searchParams }) {
  const sp = (await searchParams) || {};
  const next = typeof sp.next === "string" ? sp.next : "";
  const initialRole = ["farmer", "buyer", "loader", "warehouse"].includes(sp.role)
    ? sp.role
    : next.startsWith("/marketplace/")
      ? "buyer"
      : "farmer";
  return (
    <main className="relative min-h-[100dvh] bg-[#0b3d20]">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <Image src="/images/login-hero.jpg" alt="" fill priority className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b3d20]/70 via-[#14532d]/55 to-[#0b3d20]/85" />
      </div>
      <div className="relative flex min-h-[100dvh] flex-col items-center justify-center px-3 py-8">
        <div className="anim-page w-full max-w-md overflow-hidden rounded-3xl border border-[#e3edd8] bg-white shadow-[0_28px_64px_rgba(0,0,0,0.45)]">
          <LoginForm initialRole={initialRole} next={next} />
          <div className="flex items-center justify-between border-t border-[#eef3e6] px-4 py-3 text-[13px] sm:px-5">
            <Link href="/" className="py-1 font-medium text-neutral-500 transition-colors hover:text-[#14532d]">← Back to Home</Link>
            <p className="text-neutral-600">
              New here?{" "}
              <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="py-1 font-bold text-[#14532d] underline underline-offset-2">First Register, then Login</Link>
            </p>
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] font-medium leading-snug text-[#a7c9b2]">
          <span className="text-[13px] font-extrabold tracking-wide text-white">AgriConnect <span className="font-bold text-[#fbbf24]">· Grow Together</span></span>
          <br />Pakistan&apos;s trusted farm marketplace — farmer se seedha buyer tak, bina middleman.
        </p>
      </div>
    </main>
  );
}
