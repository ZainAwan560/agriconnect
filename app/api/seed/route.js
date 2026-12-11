import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { connectDB } from "@/lib/mongodb";
import { hashPassword, seedAccessAllowed } from "@/lib/auth";
import User from "@/models/User";
import Warehouse from "@/models/Warehouse";
import Listing from "@/models/Listing";
import MandiRate from "@/models/MandiRate";
import WeatherAlert from "@/models/WeatherAlert";
import { DEMO_EMAILS, recoveryPassword, renameDemoUsers } from "@/lib/demo-accounts";

// POST /api/seed — khaali Atlas database mein starter data daalta hai
// (scripts/seed.js wahi kaam command line se karta hai — dono ka data
// bilkul ek jaisa hai). Guard: SEED_ENABLED=true na ho to 403, aur
// users pehle se hon to { skipped: true } — dobara seed kabhi
// existing data ko overwrite nahi karta.
//
// RECOVERY — POST /api/seed { force: true } (SEED_ENABLED=true ke
// saath): agar one-time random starter password kho jaye (jaise
// pehli seed ka response CORS ki wajah se operator tak na pahunche)
// to ye mode SIRF 4 demo users (farmer/buyer/loader/warehouse
// @gmail.com) ka password ek NAYE random recovery password
// par reset karta hai (lib/demo-accounts.js → recoveryPassword():
// server-only env DEMO_RESET_PASSWORD set ho to wahi, warna har
// reset par naya random) aur use is response mein ek baar wapas
// karta hai. Koi fixed/known password code mein NAHI hota.
// Listings, warehouses, mandi rates ya koi aur data
// delete/overwrite NAHI hota. Admin account is mode mein BILKUL
// nahi chhoota — admin hamesha ADMIN_EMAIL / ADMIN_PASSWORD env
// se hi chalta hai.
//
// Normal (bina force) seed mein starter accounts ka password:
// har seed run ek ONE-TIME random password banata hai, sab starter
// accounts par wahi lagata hai, aur use SIRF is response mein ek
// baar wapas karta hai (operator ke liye). Admin sirf ADMIN_EMAIL /
// ADMIN_PASSWORD env se banta hai; env missing ho to admin nahi banta.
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

    // ---- Rename only: purane demo users (@agriconnect.pk) ko
    // gmail par lao, password BILKUL nahi badalta. Deploy ke baad
    // ek baar POST /api/seed { "renameDemoEmails": true } bhejo
    // (SEED_ENABLED=true + admin session ya x-seed-secret header).
    // Idempotent hai — dobara bhejne par "already" aata hai.
    if (body.renameDemoEmails === true) {
      const renamed = await renameDemoUsers(User);
      return NextResponse.json({
        ok: true,
        renamed,
        accounts: renamed.map((r) => ({ email: r.email, role: r.role, status: r.status })),
        note: "Demo emails gmail par aa gaye hain, password wahi purana hai. Ab farmer@gmail.com / buyer@gmail.com / loader@gmail.com / warehouse@gmail.com se login karein (har ek sirf apne portal mein). Kaam ho jane ke baad Vercel mein SEED_ENABLED hata dein / false kar dein.",
      });
    }

    // ---- Force recovery: demo passwords reset ----
    if (body.force === true) {
      // Pehle purane .pk demo users gmail par rename, phir reset —
      // taake reset hamesha gmail accounts par lage.
      await renameDemoUsers(User);
      const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
      const targets = DEMO_EMAILS.filter((e) => e !== adminEmail);
      const demoUsers = await User.find({
        email: { $in: targets },
        role: { $ne: "admin" },
      });
      if (!demoUsers.length) {
        return NextResponse.json(
          { ok: false, reset: false, error: "Demo users nahi mile — pehle bina force ke seed karein." },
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
        note: "Sirf demo users ke passwords reset hue hain. Listings, warehouses aur mandi data bilkul nahi badla. Admin account nahi chhooa gaya — wo ADMIN_EMAIL / ADMIN_PASSWORD env se hi chalta hai. Kaam ho jane ke baad Vercel mein SEED_ENABLED hata dein / false kar dein.",
      });
    }

    const count = await User.countDocuments();
    if (count > 0) return NextResponse.json({ ok: true, skipped: true });

    const starterPassword = randomBytes(12).toString("base64url");
    const pw = await hashPassword(starterPassword);
    const base = {
      phone: "",
      city: "",
      address: "",
      vehicleType: "",
      vehicleCapacityKg: 0,
      ratePerKg: 0,
      status: "active",
      verified: true,
      rating: 0,
      ratingCount: 0,
    };
    const users = await User.insertMany([
      { ...base, name: "Muhammad Akram", email: "farmer@gmail.com", passwordHash: pw, role: "farmer", phone: "0300-1112233", city: "Multan", address: "Chak 12, Multan Road", rating: 4.8, ratingCount: 12 },
      { ...base, name: "Ahmed Traders", email: "buyer@gmail.com", passwordHash: pw, role: "buyer", phone: "0321-4445566", city: "Karachi", address: "Sabzi Mandi, Super Highway, Karachi", rating: 4.6, ratingCount: 8 },
      { ...base, name: "Rizwan Loader", email: "loader@gmail.com", passwordHash: pw, role: "loader", phone: "0333-7778899", city: "Lahore", address: "Truck Adda, Ravi Road, Lahore", vehicleType: "Mazda Truck", vehicleCapacityKg: 6000, ratePerKg: 5, serviceAreas: "Lahore, Multan, Karachi", rating: 4.7, ratingCount: 15 },
      { ...base, name: "Lahore Central Warehouse", email: "warehouse@gmail.com", passwordHash: pw, role: "warehouse", phone: "042-35770000", city: "Lahore", address: "Plot 14, Kot Lakhpat Industrial Estate, Lahore" },
    ]);

    // Admin — SIRF env se (ADMIN_EMAIL / ADMIN_PASSWORD). Koi default
    // admin email/password code mein maujood nahi hai.
    const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "";
    let adminCreated = false;
    if (adminEmail && adminPassword) {
      await User.create({
        ...base,
        name: "Admin",
        email: adminEmail,
        passwordHash: await hashPassword(adminPassword),
        role: "admin",
        city: "Karachi",
      });
      adminCreated = true;
    }

    const farmerId = users[0]._id;
    await Warehouse.insertMany([
      { name: "Lahore Central Warehouse", city: "Lahore", address: "Plot 14, Kot Lakhpat Industrial Estate, Lahore", capacityKg: 100000, ratePerKg: 2, phone: "042-35770000", manager: users[3]._id },
      { name: "Karachi Port Warehouse", city: "Karachi", address: "Godown 7, Keamari Warehouse Road, Near Karachi Port", capacityKg: 80000, ratePerKg: 3, phone: "", manager: null },
      { name: "Multan Grain Storage", city: "Multan", address: "Ghalla Mandi Road, Near Sabzi Mandi, Multan", capacityKg: 60000, ratePerKg: 2, phone: "", manager: null },
    ]);

    await Listing.insertMany([
      { seller: farmerId, crop: "Wheat", category: "Wheat", quantityKg: 10000, pricePerKg: 34, city: "Multan", imageUrl: "/images/wheat.jpg", freshness: 96, urgent: false, autoAcceptTotal: null, status: "active", warehouse: null },
      { seller: farmerId, crop: "Rice (Basmati)", category: "Rice", quantityKg: 5000, pricePerKg: 120, city: "Lahore", imageUrl: "/images/rice.jpg", freshness: 94, urgent: false, autoAcceptTotal: null, status: "active", warehouse: null },
      { seller: farmerId, crop: "Tomatoes", category: "Tomatoes", quantityKg: 2000, pricePerKg: 45, city: "Multan", imageUrl: "/images/tomatoes.jpg", freshness: 62, urgent: true, autoAcceptTotal: 60000, status: "active", warehouse: null },
    ]);

    // Har sheher ka APNA mandi rate — Karachi (port, zyada demand)
    // sab se ooncha, Lahore darmiyana, Multan (paidaishi ilaqa)
    // sab se kam. Ek hi rate teeno shehron mein KABHI nahi: purana
    // seed Wheat ka Rs. 34 teeno shehron mein daal deta tha, jo
    // farmer ki apni listing price (Rs. 34/kg) hi lagti thi aur AI
    // use teeno shehron ka "alag" mandi rate bana kar pesh karta
    // tha. Wheat ke mandi rates listing price se bhi alag rakhe
    // gaye hain taake dono kabhi mix na hon.
    const mandi = [];
    for (const [crop, cityRates] of [["Wheat", [37, 35, 33]], ["Rice", [124, 120, 116]], ["Corn", [55, 52, 50]], ["Potatoes", [41, 38, 36]], ["Tomatoes", [52, 48, 45]], ["Onions", [45, 42, 40]]])
      ["Karachi", "Lahore", "Multan"].forEach((city, i) => mandi.push({ crop, city, ratePerKg: cityRates[i] }));
    await MandiRate.insertMany(mandi);

    await WeatherAlert.insertMany([
      { city: "All", title: "Barish ka imkaan", message: "Agley 2 din halki barish — fasal ko dhak kar rakhein.", severity: "warning" },
    ]);

    return NextResponse.json({
      ok: true,
      seeded: true,
      counts: { users: users.length + (adminCreated ? 1 : 0), warehouses: 3, listings: 3, mandiRates: mandi.length, weatherAlerts: 1 },
      adminCreated,
      // ONE-TIME starter password — sab starter accounts ke liye.
      // Isay abhi note kar lein; dobara kahin nahi milega.
      starterPassword,
    });
  } catch {
    return NextResponse.json({ error: "Seed nahi ho saka — server ya database se rabta nahi hua. Thodi der baad dobara try karein." }, { status: 500 });
  }
}
