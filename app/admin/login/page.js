// HIDDEN Admin login — /admin/login kisi public page se LINKED nahi
// hai. Sirf direct URL se khulta hai; role "admin" fixed hai.
import Image from "next/image";
import LeafLogo from "@/components/LeafLogo";
import LoginForm from "@/components/LoginForm";

export const metadata = { title: "Admin Login — AgriConnect" };

export default function AdminLoginPage() {
  return (
    <main className="relative grid min-h-screen place-items-center px-4 py-10">
      <Image src="/images/login-hero.jpg" alt="" fill priority className="anim-hero-img -z-10 object-cover" />
      <div className="absolute inset-0 -z-10 bg-[#0b3d20]/70" aria-hidden="true" />
      <div className="anim-page w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex flex-col items-center gap-2 text-center">
          <LeafLogo />
          <h1 className="text-xl font-extrabold text-[#14532d]">Admin Login</h1>
        </div>
        <LoginForm fixedRole="admin" />
      </div>
    </main>
  );
}
