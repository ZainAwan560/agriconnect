"use client";
// THE single login page ka form — ORIGINAL preview design:
//  • Card ke upar PHOTO HEADER (fixed height): role badalne par sirf
//    photo, tagline aur role naam badalta hai — kuch move nahi hota.
//    Header mein LeafLogo (safed pill mein), heading, tagline, Urdu line.
//  • Label wale fields (Email Address / Password), green Login button.
//  • Login button ke NEECHE black role links ("Login as Farmer", ...)
//    — tap karne se sirf selected role badalta hai, page nahi.
//  • Register bhi yahi form hai (mode="register", role form ke andar
//    dropdown se).
//
// PROPER AUTHENTICATION: koi empty-field / demo login NAHI hai.
//  - Pehle Register (name, Gmail, password, role) — password server par
//    bcrypt hash ho kar save hota hai.
//  - Phir Login SIRF usi Gmail + password se, aur ROLE-LOCKED: account
//    sirf apne hi role ke portal mein login hota hai.
//  - Admin is form mein kabhi public show nahi hota — hidden
//    /admin/login alag hai (fixedRole="admin").
import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import LeafLogo from "./LeafLogo";

const ROLES = [
  { slug: "farmer", label: "Farmer", link: "Login as Farmer" },
  { slug: "buyer", label: "Customer / Buyer", link: "Login as Customer / Buyer" },
  { slug: "warehouse", label: "Warehouse Manager", link: "Login as Warehouse Manager" },
  { slug: "loader", label: "Loader", link: "Login as Loader" },
];
const DASH = { farmer: "/farmer/dashboard", buyer: "/buyer/dashboard", loader: "/loader/dashboard", warehouse: "/warehouse/dashboard", admin: "/admin/dashboard" };
// Role photo headers — original ROLE_LOGIN_CONFIGS jaisi photos/taglines.
const HEADERS = {
  farmer: { title: "Farmer", img: "/images/login-farmer.jpg", imgAlt: "A smiling farmer standing in a lush green crop field", tagline: "Sell your crops at the best price", urdu: "اپنی فصل بہترین قیمت پر بیچیں" },
  buyer: { title: "Buyer", img: "/images/login-buyer.webp", imgAlt: "A busy vegetable market with fresh produce in Pakistan", tagline: "Buy fresh crops directly from farmers", urdu: "کسان سے براہِ راست تازہ فصل خریدیں" },
  loader: { title: "Loader", img: "/images/login-tractor.jpg", imgAlt: "A tractor in a lush green farm field at sunset, ready for farm transport work", tagline: "Deliver crops, earn on every trip", urdu: "فصل پہنچائیں اور ہر سفر پر کمائیں" },
  warehouse: { title: "Warehouse Manager", img: "/images/warehouse.webp", imgAlt: "A large modern crop storage warehouse", tagline: "Safe storage, clear stock, no confusion", urdu: "محفوظ ذخیرہ، صاف اسٹاک، کوئی الجھن نہیں" },
  admin: { title: "Admin", img: "/images/login-hero.jpg", imgAlt: "A farmer planting rice seedlings in a green paddy field at sunset", tagline: "The whole system, in one place", urdu: "" },
};

export default function LoginForm({ initialRole = "farmer", initialMode = "login", fixedRole = null, next = "" }) {
  // Buy Now / Place Bid se aaye hon to login ke baad wapas usi crop
  // par jana hai — dashboard par nahi. Sirf apni site ke path allowed.
  const safeNext = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "";
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(fixedRole || initialRole);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", city: "", address: "", vehicleType: "", vehicleCapacityKg: "", ratePerKg: "", serviceAreas: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setError(""); setNotice("");
    if (mode === "login" && (!form.email.trim() || !form.password)) {
      setError("Please enter the email you registered with, and your password. New here? First Register, then Login with the same email and password.");
      return;
    }
    if (mode === "register" && form.password.length < 6) {
      setError("Password kam az kam 6 characters ka ho.");
      return;
    }
    setBusy(true);
    try {
      const url = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body = mode === "login" ? { email: form.email, password: form.password, role } : { ...form, role };
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || "Kuch ghalat ho gaya."); return; }
      if (mode === "register") {
        // Register par login NAHI hota — ab usi email + password se Login.
        setMode("login");
        setNotice(d.message || "Account created. You can now login below with your email and password.");
        return;
      }
      router.push(safeNext || DASH[d.user.role] || "/");
      router.refresh();
    } catch {
      setError("Server se rabta nahi hua — dobara try karein.");
    } finally {
      setBusy(false);
    }
  }

  const head = HEADERS[role] || HEADERS.farmer;
  const roleLabel = head.title;

  return (
    <div>
      {/* Fixed-height photo header: role switch par sirf photo /
          tagline / role naam badalta hai — layout bilkul nahi hilta. */}
      <div className={`relative shrink-0 ${mode === "login" ? "h-[112px]" : "h-[84px]"}`}>
        <Image src={head.img} alt={head.imgAlt} fill priority className="object-cover" sizes="(max-width:480px) 100vw, 448px" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b3d20]/90 via-[#0b3d20]/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 px-4 pb-2.5">
          <div className="flex items-center justify-center gap-2.5">
            <span className="shrink-0 rounded-2xl bg-white/95 px-2.5 py-1"><LeafLogo /></span>
            <span className="min-w-0">
              <span className="block text-lg font-extrabold leading-tight tracking-tight text-white">{mode === "login" ? "Login to AgriConnect" : "Create your account"}</span>
              <span className="block truncate text-xs font-medium text-[#dcfce7]">{mode === "login" ? head.tagline : "One simple registration — choose your role inside the form."}</span>
            </span>
          </div>
          {mode === "login" && head.urdu && (
            <span className="font-urdu mt-0.5 block text-center text-[12px] leading-[1.8] text-[#dcfce7]">{head.urdu}</span>
          )}
        </div>
      </div>

      <form onSubmit={submit} className="grid gap-2.5 px-4 py-3.5 sm:px-5">
        {mode === "login" && (
          <p className="text-center text-[13px] leading-5 text-[#5f7161]">
            Logging in as <span className="font-bold text-[#14532d]">{roleLabel}</span>
            {safeNext && <span className="block font-semibold text-[#16a34a]">Login ke baad wapas usi crop par jayenge — wahi se Buy / Bid mukammal karein.</span>}
          </p>
        )}
        {mode === "register" && (<>
          <label className="block text-sm font-semibold">
            Full Name
            <input required value={form.name} onChange={set("name")} placeholder="Your full name" aria-label="Full name" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-2.5 font-normal shadow-inner" />
          </label>
          <label className="block text-sm font-semibold">
            Account Type
            <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Account type" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-2.5 font-normal shadow-inner">
              {ROLES.map((r) => <option key={r.slug} value={r.slug}>{r.label}</option>)}
            </select>
          </label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Phone
              <input value={form.phone} onChange={set("phone")} placeholder="03xx xxxxxxx" aria-label="Phone" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-2.5 font-normal shadow-inner" />
            </label>
            <label className="block text-sm font-semibold">
              City
              <input value={form.city} onChange={set("city")} placeholder="Your city" aria-label="City" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-2.5 font-normal shadow-inner" />
            </label>
          </div>
          <label className="block text-sm font-semibold">
            Full Address
            <input value={form.address} onChange={set("address")} placeholder="Street, area, city" aria-label="Full address" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-2.5 font-normal shadow-inner" />
          </label>
          {role === "loader" && (<>
            <p className="rounded-xl bg-[#f0fdf4] px-3 py-2 text-[13px] font-medium text-[#166534]">Loader: apni price aur vehicle yahin set kar dein — phir Buyer aur Farmer aapko rate ke saath dekhenge. Baad mein Loader portal se badal bhi sakte hain.</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Your Rate (Rs. per kg)
                <input type="number" min="0" step="any" value={form.ratePerKg} onChange={set("ratePerKg")} placeholder="e.g. 5" aria-label="Rate per kg in rupees" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-2.5 font-normal shadow-inner" />
              </label>
              <label className="block text-sm font-semibold">
                Vehicle
                <input value={form.vehicleType} onChange={set("vehicleType")} placeholder="e.g. Mazda Truck" aria-label="Vehicle type" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-2.5 font-normal shadow-inner" />
              </label>
              <label className="block text-sm font-semibold">
                Vehicle Capacity (kg)
                <input type="number" min="0" value={form.vehicleCapacityKg} onChange={set("vehicleCapacityKg")} placeholder="e.g. 6000" aria-label="Vehicle capacity in kg" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-2.5 font-normal shadow-inner" />
              </label>
              <label className="block text-sm font-semibold">
                Service Areas
                <input value={form.serviceAreas} onChange={set("serviceAreas")} placeholder="e.g. Lahore, Multan" aria-label="Service areas" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-2.5 font-normal shadow-inner" />
              </label>
            </div>
          </>)}
          {role === "warehouse" && (
            <p className="rounded-xl bg-[#f0fdf4] px-3 py-2 text-[13px] font-medium text-[#166534]">Warehouse Manager: account banane ke baad login karke &quot;My Warehouses&quot; mein apna warehouse add karein — phir Farmer use book kar sakega.</p>
          )}
        </>)}
        <label className="block text-sm font-semibold">
          Email Address
          <input required type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" aria-label="Email" autoComplete="email" className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-3.5 font-normal shadow-inner focus:border-[#16a34a]" />
        </label>
        <label className="block text-sm font-semibold">
          Password
          <input required type="password" minLength={mode === "register" ? 6 : undefined} value={form.password} onChange={set("password")} placeholder="Your password" aria-label="Password" autoComplete={mode === "register" ? "new-password" : "current-password"} className="mt-1 w-full rounded-xl border border-[#dce8d2] bg-[#fbfdf8] px-4 py-3.5 font-normal shadow-inner focus:border-[#16a34a]" />
        </label>
        {error && <p role="alert" className="rounded-xl bg-[#fee2e2] px-4 py-2.5 text-sm font-medium text-[#991b1b]">{error}</p>}
        {notice && <p role="status" className="rounded-xl bg-[#f0fdf4] px-4 py-2.5 text-sm font-medium text-[#166534]">{notice}</p>}
        <button type="submit" disabled={busy} className="btn-premium flex h-11 items-center justify-center rounded-full bg-[#16a34a] text-[15px] font-bold text-white shadow-lg transition-colors hover:bg-[#14532d] disabled:opacity-60">
          {busy ? "Please wait…" : mode === "login" ? `Login as ${roleLabel}` : "Register"}
        </button>
        {!fixedRole && mode === "login" && (
          <nav aria-label="Choose how to log in" className="grid gap-0 border-t border-[#eef3e6] pt-1.5">
            {ROLES.map((r) => (
              <button
                key={r.slug}
                type="button"
                onClick={() => { setRole(r.slug); setError(""); setNotice(""); }}
                aria-current={role === r.slug ? "true" : undefined}
                className={`w-full whitespace-nowrap py-1 text-center text-[13px] font-semibold leading-tight text-black underline-offset-4 transition-colors hover:text-[#14532d] hover:underline ${role === r.slug ? "underline decoration-[#16a34a] decoration-2" : ""}`}
              >
                {r.link}
              </button>
            ))}
          </nav>
        )}
        {!fixedRole && mode === "login" && (
          <p className="text-center text-[11px] font-medium leading-snug text-[#5f7161]">Login with the <span className="font-bold text-[#14532d]">same email and password</span> you registered with — your {roleLabel} account opens only the {roleLabel} portal.</p>
        )}
      </form>
    </div>
  );
}
