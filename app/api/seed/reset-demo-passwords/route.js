import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { hashPassword, seedAccessAllowed } from "@/lib/auth";
import User from "@/models/User";
import { DEMO_EMAILS, recoveryPassword, renameDemoUsers } from "@/lib/demo-accounts";

// POST /api/seed/reset-demo-passwords { "renameOnly": true } —
// SIRF purane demo users (@agriconnect.pk) ko gmail par rename
// karta hai, password wahi purana rehta hai. Deploy ke baad ek
// baar ye bhejo, phir farmer@gmail.com waghera se login karo.
// Idempotent hai.
//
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
  let body = {};
  try {
    body = (await request.json()) || {};
  } catch {
    body = {};
  }
  try {
    await connectDB();
    if (body.renameOnly === true) {
      const renamed = await renameDemoUsers(User);
      return NextResponse.json({
        ok: true,
        renamed,
        accounts: renamed.map((r) => ({ email: r.email, role: r.role, status: r.status })),
        note: "Demo emails gmail par aa gaye hain, password wahi purana hai. Ab farmer@gmail.com / buyer@gmail.com / loader@gmail.com / warehouse@gmail.com se login karein (har ek sirf apne portal mein). Kaam ho jane ke baad Vercel mein SEED_ENABLED hata dein / false kar dein.",
      });
    }
    // Reset se pehle purane .pk demo users gmail par rename.
    await renameDemoUsers(User);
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
