import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { hashPassword, seedAccessAllowed } from "@/lib/auth";
import User from "@/models/User";
import { DEMO_EMAILS, recoveryPassword } from "@/lib/demo-accounts";

// POST /api/seed/reset-demo-passwords — dedicated recovery route.
// Wahi kaam jo POST /api/seed { force: true } karta hai: SIRF 4
// demo users ka password ek NAYE random recovery password par
// reset karta hai (ya server-only env DEMO_RESET_PASSWORD set ho
// to us par) aur use is response mein ek baar wapas karta hai.
// Koi fixed/known password code mein NAHI hota. Guard:
// SEED_ENABLED=true na ho to 403. Listings / warehouses / mandi
// data bilkul nahi badalta. Admin account NAHI chhoota — admin
// hamesha ADMIN_EMAIL / ADMIN_PASSWORD env se chalta hai.
export async function POST(request) {
  // Guard: SEED_ENABLED=true ke SAATH admin session ya
  // x-seed-secret header (SEED_SECRET env) lazmi hai — warna 403.
  if (!(await seedAccessAllowed(request)))
    return NextResponse.json({ error: "Seed disabled hai." }, { status: 403 });
  try {
    await connectDB();
    const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const targets = DEMO_EMAILS.filter((e) => e !== adminEmail);
    const demoUsers = await User.find({
      email: { $in: targets },
      role: { $ne: "admin" },
    });
    if (!demoUsers.length) {
      return NextResponse.json(
        { ok: false, reset: false, error: "Demo users nahi mile — pehle POST /api/seed se seed karein." },
        { status: 404 }
      );
    }
    const demoPassword = recoveryPassword();
    const pw = await hashPassword(demoPassword);
    for (const u of demoUsers) {
      u.passwordHash = pw;
      u.status = "active";
      await u.save();
    }
    return NextResponse.json({
      ok: true,
      reset: true,
      demoPassword,
      resetCount: demoUsers.length,
      accounts: demoUsers.map((u) => ({ email: u.email, role: u.role })),
      note: "Sirf demo users ke passwords reset hue hain. Listings, warehouses aur mandi data bilkul nahi badla. Admin account nahi chhooa gaya. Kaam ho jane ke baad Vercel mein SEED_ENABLED hata dein / false kar dein.",
    });
  } catch {
    return NextResponse.json(
      { error: "Reset nahi ho saka — server ya database se rabta nahi hua. Thodi der baad dobara try karein." },
      { status: 500 }
    );
  }
}
