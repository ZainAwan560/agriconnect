import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { checkPassword, ensureAdminUser, signSession, sessionCookie } from "@/lib/auth";
import { demoAccountFor } from "@/lib/demo-accounts";
import User from "@/models/User";

// POST /api/auth/login — the ONE login for every role.
// PROPER authentication only: koi empty-field / demo login NAHI hai.
//  - Email + password dono lazmi hain (khali field = 400).
//  - Login SIRF usi Gmail + password se hota hai jis se Register kiya
//    tha (bcrypt hash se match hota hai).
//  - ROLE-LOCKED: jo role select kiya hai, account ka role bhi wahi
//    hona chahiye — Farmer account sirf Farmer portal kholega, Buyer
//    sirf Buyer, Loader sirf Loader, Warehouse sirf Warehouse.
//  - Admin sirf hidden /admin/login se aata hai (role "admin" public
//    login par kabhi offer nahi hota) aur admin account sirf
//    ADMIN_EMAIL / ADMIN_PASSWORD env se seed hota hai.
const ROLES = ["farmer", "buyer", "loader", "warehouse", "admin"];

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const role = String(body.role || "").trim().toLowerCase();
    if (!email || !password)
      return NextResponse.json({ error: "Email aur password dono lazmi hain — pehle Register karein, phir usi email aur password se Login karein." }, { status: 400 });
    if (!ROLES.includes(role))
      return NextResponse.json({ error: "Pehle apna role chunein (Farmer, Buyer, Loader ya Warehouse Manager)." }, { status: 400 });

    await connectDB();
    // Admin account env se seed/update hota hai (agar env set ho).
    if (role === "admin") await ensureAdminUser();

    let user = await User.findOne({ email });
    // Demo accounts gmail par aa gaye hain (farmer@gmail.com waghera).
    // Live DB mein purana account abhi @agriconnect.pk par ho to
    // gmail se login bhi chalta hai: pehle password purane account
    // se match hota hai, TAB email gmail par rename ho jata hai —
    // password wahi rehta hai, role-lock bhi waisa hi rehta hai.
    // (Ulta bhi: purani .pk email se sahi password par login ho to
    // account gmail par aa jata hai.) Kisi aur ne wo gmail pehle
    // register kar liya ho to rename nahi hota.
    const demo = demoAccountFor(email);
    if (demo && role === demo.role) {
      if (!user) {
        const legacy = await User.findOne({ email: demo.legacyEmail, role: demo.role });
        if (legacy && (await checkPassword(password, legacy.passwordHash))) {
          legacy.email = demo.email;
          legacy.status = "active";
          await legacy.save();
          user = legacy;
        }
      } else if (email === demo.legacyEmail && user.role === demo.role && (await checkPassword(password, user.passwordHash))) {
        const taken = await User.findOne({ email: demo.email }).select("_id").lean();
        if (!taken) {
          user.email = demo.email;
          await user.save();
        }
      }
    }
    if (!user || !(await checkPassword(password, user.passwordHash)))
      return NextResponse.json({ error: "Email ya password ghalat hai. Wahi email aur password daalein jis se aap ne Register kiya tha." }, { status: 401 });
    if (user.role !== role)
      return NextResponse.json({ error: "Ye account is role ka nahi hai. Har account sirf apne hi portal mein login ho sakta hai — sahi role chunein." }, { status: 403 });
    if (user.status === "suspended")
      return NextResponse.json({ error: "Ye account suspended hai." }, { status: 403 });
    const res = NextResponse.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role, city: user.city } });
    res.cookies.set(sessionCookie(signSession(user)));
    return res;
  } catch {
    return NextResponse.json({ error: "Login nahi ho saka — server ya database se rabta nahi hua. Thodi der baad dobara try karein." }, { status: 500 });
  }
}
