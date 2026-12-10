"use client";
// THE single login page ka form — Login button ke NEECHE black role
// links hain ("Login as Farmer", "Login as Customer / Buyer", ...):
// kisi link par tap karne se sirf selected role badalta hai, page nahi
// badalta. Register bhi yahi form hai (mode="register", role form ke
// andar dropdown se chuna jata hai).
//
// PROPER AUTHENTICATION: koi empty-field / demo login NAHI hai.
//  - Pehle Register (name, Gmail, password, role) — password server par
//    bcrypt hash ho kar save hota hai.
//  - Phir Login SIRF usi Gmail + password se, aur ROLE-LOCKED: account
//    sirf apne hi role ke portal mein login hota hai.
//  - Admin is form mein kabhi public show nahi hota — hidden
//    /admin/login alag hai (fixedRole="admin").
import { useState } from "react";
import { useRouter } from "next/navigation";

const ROLES = [
  { slug: "farmer", label: "Farmer", link: "Login as Farmer" },
  { slug: "buyer", label: "Customer / Buyer", link: "Login as Customer / Buyer" },
  { slug: "warehouse", label: "Warehouse Manager", link: "Login as Warehouse Manager" },
  { slug: "loader", label: "Loader", link: "Login as Loader" },
];
const DASH = { farmer: "/farmer/dashboard", buyer: "/buyer/dashboard", loader: "/loader/dashboard", warehouse: "/warehouse/dashboard", admin: "/admin/dashboard" };

export default function LoginForm({ initialRole = "farmer", initialMode = "login", fixedRole = null }) {
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(fixedRole || initialRole);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", city: "", address: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setError(""); setNotice("");
    if (mode === "login" && (!form.email.trim() || !form.password)) {
      setError("Email aur password dono lazmi hain — khali fields se login nahi hota. Pehle Register karein, phir usi email aur password se Login karein.");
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
        setNotice(d.message || "Account ban gaya — ab usi email aur password se Login karein.");
        return;
      }
      router.push(DASH[d.user.role] || "/");
      router.refresh();
    } catch {
      setError("Server se rabta nahi hua — dobara try karein.");
    } finally {
      setBusy(false);
    }
  }

  const roleLabel = fixedRole === "admin" ? "Admin" : ROLES.find((r) => r.slug === role)?.label || "Farmer";

  return (
    <form onSubmit={submit} className="space-y-3">
      {mode === "register" && (<>
        <input required value={form.name} onChange={set("name")} placeholder="Full name" aria-label="Full name" className="w-full rounded-xl border px-4 py-2.5 text-sm" />
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Account type" className="w-full rounded-xl border px-4 py-2.5 text-sm">
          {ROLES.map((r) => <option key={r.slug} value={r.slug}>{r.label}</option>)}
        </select>
        <input value={form.phone} onChange={set("phone")} placeholder="Phone" aria-label="Phone" className="w-full rounded-xl border px-4 py-2.5 text-sm" />
        <input value={form.city} onChange={set("city")} placeholder="City" aria-label="City" className="w-full rounded-xl border px-4 py-2.5 text-sm" />
        <input value={form.address} onChange={set("address")} placeholder="Full address" aria-label="Full address" className="w-full rounded-xl border px-4 py-2.5 text-sm" />
      </>)}
      <input required type="email" value={form.email} onChange={set("email")} placeholder="Email (Gmail)" aria-label="Email" autoComplete="email" className="w-full rounded-xl border px-4 py-2.5 text-sm" />
      <input required type="password" minLength={mode === "register" ? 6 : undefined} value={form.password} onChange={set("password")} placeholder="Password" aria-label="Password" autoComplete={mode === "register" ? "new-password" : "current-password"} className="w-full rounded-xl border px-4 py-2.5 text-sm" />
      {error && <p role="alert" className="rounded-xl bg-[#fef2f2] px-3 py-2 text-sm font-semibold text-[#991b1b]">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-[#f0fdf4] px-3 py-2 text-sm font-semibold text-[#166534]">{notice}</p>}
      <button type="submit" disabled={busy} className="btn-premium w-full rounded-full bg-[#14532d] py-3 font-bold text-white disabled:opacity-60">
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
      <p className="text-center text-[13px] text-[#334155]">
        {mode === "login" ? (<>Don&apos;t have an account? <button type="button" onClick={() => { setMode("register"); setError(""); setNotice(""); }} className="font-bold text-[#14532d]">First Register, then Login</button></>)
          : (<>Already have an account? <button type="button" onClick={() => { setMode("login"); setError(""); setNotice(""); }} className="font-bold text-[#14532d]">Login</button></>)}
      </p>
    </form>
  );
}
