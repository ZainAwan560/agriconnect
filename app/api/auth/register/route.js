import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { hashPassword } from "@/lib/auth";
import { demoAccountFor } from "@/lib/demo-accounts";
import User from "@/models/User";

// POST /api/auth/register — pehle Sign Up / Register, PHIR Login.
//  - Name, Gmail, password aur role (Farmer, Buyer/Customer, Loader,
//    Warehouse Manager) sab lazmi hain.
//  - Password bcrypt se hash ho kar save hota hai — plain kabhi nahi.
//  - Register par session NAHI banta: account banne ke baad user ko
//    usi Gmail + password se alag se Login karna padta hai.
//  - Admin registration public NAHI hai: role "admin" reject hota hai
//    aur ADMIN_EMAIL wali email se bhi register nahi ho sakta — admin
//    account sirf env se seed hota hai.
const PUBLIC_ROLES = ["farmer", "buyer", "loader", "warehouse"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const role = String(body.role || "").trim().toLowerCase();
    if (!name || !email || !password)
      return NextResponse.json({ error: "Name, email aur password lazmi hain." }, { status: 400 });
    if (!EMAIL_RE.test(email))
      return NextResponse.json({ error: "Sahi email daalein (jaise name@gmail.com)." }, { status: 400 });
    if (password.length < 6)
      return NextResponse.json({ error: "Password kam az kam 6 characters ka ho." }, { status: 400 });
    if (!PUBLIC_ROLES.includes(role))
      return NextResponse.json({ error: "Sahi role chunein — Farmer, Buyer, Loader ya Warehouse Manager." }, { status: 400 });
    const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    if (adminEmail && email === adminEmail)
      return NextResponse.json({ error: "Is email se register nahi ho sakta." }, { status: 403 });
    // Demo starter emails (farmer@gmail.com waghera + purani .pk)
    // koi register nahi kar sakta — warna demo account atak jayega.
    if (demoAccountFor(email))
      return NextResponse.json({ error: "Is email se register nahi ho sakta — apni asal email use karein." }, { status: 403 });

    await connectDB();
    if (await User.findOne({ email }))
      return NextResponse.json({ error: "Ye email pehle se registered hai — Login karein." }, { status: 409 });
    // Loader register karte waqt hi apna rate/vehicle de sakta hai
    // (optional) — phir wo pehle din se Buyer/Farmer ko price ke
    // saath dikhta hai. Baad mein Loader portal se badal bhi sakta hai.
    const num = (v) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    const user = await User.create({
      name,
      email,
      passwordHash: await hashPassword(password),
      role,
      phone: String(body.phone || "").trim(),
      city: String(body.city || "").trim(),
      address: String(body.address || "").trim(),
      vehicleType: role === "loader" ? String(body.vehicleType || "").trim().slice(0, 80) : "",
      vehicleCapacityKg: role === "loader" ? num(body.vehicleCapacityKg) : 0,
      ratePerKg: role === "loader" ? num(body.ratePerKg) : 0,
      serviceAreas: role === "loader" ? String(body.serviceAreas || "").trim().slice(0, 200) : "",
    });
    // NOTE: yahan koi session cookie NAHI set hoti — Register ke baad
    // Login lazmi hai, usi email + password se.
    return NextResponse.json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
      message: "Account ban gaya — ab usi email aur password se Login karein.",
    });
  } catch {
    return NextResponse.json({ error: "Account nahi ban saka — server ya database se rabta nahi hua. Thodi der baad dobara try karein." }, { status: 500 });
  }
}
