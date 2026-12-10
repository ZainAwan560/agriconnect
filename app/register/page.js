// /register — wahi single fixed one-screen page, register mode mein.
// ORIGINAL preview design: full-page agriculture photo backdrop,
// safed card (andar photo header), neeche Back to Home / Login row.
import Image from "next/image";
import Link from "next/link";
import LoginForm from "@/components/LoginForm";

export const metadata = { title: "Register — AgriConnect" };

export default function RegisterPage() {
  return (
    <main className="fixed inset-0 z-[60] overflow-hidden bg-[#0b3d20]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <Image src="/images/login-hero.jpg" alt="" fill priority className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b3d20]/70 via-[#14532d]/55 to-[#0b3d20]/85" />
      </div>
      <div className="relative flex h-full flex-col items-center justify-center overflow-y-auto px-3 py-3">
        <div className="anim-page w-full max-w-md overflow-hidden rounded-3xl border border-[#e3edd8] bg-white shadow-[0_28px_64px_rgba(0,0,0,0.45)]">
          <LoginForm initialMode="register" />
          <div className="flex items-center justify-between border-t border-[#eef3e6] px-4 py-3 text-[13px] sm:px-5">
            <Link href="/" className="py-1 font-medium text-neutral-500 transition-colors hover:text-[#14532d]">← Back to Home</Link>
            <p className="text-neutral-600">
              Already have an account?{" "}
              <Link href="/login" className="py-1 font-bold text-[#14532d] underline underline-offset-2">Login</Link>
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
