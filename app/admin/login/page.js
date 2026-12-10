// HIDDEN Admin login — /admin/login kisi public page se LINKED nahi
// hai. Sirf direct URL se khulta hai; role "admin" fixed hai.
// Design wahi single fixed one-screen login hai (photo backdrop +
// card ke andar Admin photo header).
import Image from "next/image";
import Link from "next/link";
import LoginForm from "@/components/LoginForm";

export const metadata = { title: "Admin Login — AgriConnect" };

export default function AdminLoginPage() {
  return (
    <main className="fixed inset-0 z-[60] overflow-hidden bg-[#0b3d20]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <Image src="/images/login-hero.jpg" alt="" fill priority className="object-cover" />
        <div className="absolute inset-0 bg-[#0b3d20]/70" />
      </div>
      <div className="relative flex h-full flex-col items-center justify-center px-3 py-3">
        <div className="anim-page w-full max-w-md overflow-hidden rounded-3xl border border-[#e3edd8] bg-white shadow-[0_28px_64px_rgba(0,0,0,0.45)]">
          <LoginForm fixedRole="admin" />
          <div className="border-t border-[#eef3e6] px-4 py-3 text-center text-[13px] sm:px-5">
            <Link href="/" className="py-1 font-medium text-neutral-500 transition-colors hover:text-[#14532d]">← Back to Home</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
