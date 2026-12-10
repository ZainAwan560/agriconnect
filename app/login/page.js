// THE single login page — /login. Full-page agriculture photo ke
// peeche safed form card; neeche role links sirf role badalte hain.
import Image from "next/image";
import Link from "next/link";
import LeafLogo from "@/components/LeafLogo";
import LoginForm from "@/components/LoginForm";

export const metadata = { title: "Login — AgriConnect" };

export default function LoginPage() {
  return (
    <main className="relative grid min-h-screen place-items-center px-4 py-10">
      <Image src="/images/login-hero.jpg" alt="" fill priority className="anim-hero-img -z-10 object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#14532d]/70 via-white/60 to-[#f4f8ec]/90" aria-hidden="true" />
      <div className="anim-page w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex flex-col items-center gap-2 text-center">
          <LeafLogo />
          <h1 className="text-xl font-extrabold text-[#14532d]">Login to AgriConnect</h1>
        </div>
        <LoginForm />
        <p className="mt-5 border-t border-[#eef3e6] pt-4 text-center text-sm"><Link href="/" className="font-semibold text-[#14532d]">← Back to Home</Link></p>
      </div>
    </main>
  );
}
