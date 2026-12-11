// Seed — khaali Atlas database mein starter data (demo users,
// warehouses, crops, mandi rates, weather). Chalayein:  npm run seed
//
// ADMIN ACCOUNT: code mein hardcoded NAHI hai. Admin sirf
// ADMIN_EMAIL / ADMIN_PASSWORD environment variables se banta hai
// (.env.local ya Vercel env). Env missing ho to admin NAHI banta —
// sirf baaki starter data lagta hai, aur admin ke baghair saare
// portals apne registered accounts se chalte hain.
// Starter (non-admin) accounts ka password code mein NAHI hota:
// seed har run par ek ONE-TIME random password banata hai, sab
// starter accounts par wahi lagata hai, aur use SIRF seed run ke
// console par ek baar print karta hai (operator ke liye) — code,
// docs ya git mein kabhi nahi likhta. Asal users Register kar ke
// apna account banate hain aur usi email + password se Login karte
// hain.
require("dotenv").config({ path: ".env.local" });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { randomBytes } = require("crypto");

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI missing — pehle .env.local banao (.env.example dekho).");
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const existing = await db.collection("users").countDocuments();
  if (existing > 0) { console.log("Database khaali nahi hai — seed skip."); process.exit(0); }
  // One-time random starter password — sirf is run ke console par
  // print hoga (neeche dekho); kahin store/commit nahi hota.
  const starterPassword = randomBytes(12).toString("base64url");
  const pw = await bcrypt.hash(starterPassword, 10);
  const stamp = { createdAt: new Date(), updatedAt: new Date() };
  const base = { phone: "", city: "", address: "", vehicleType: "", vehicleCapacityKg: 0, ratePerKg: 0, status: "active", verified: true, rating: 0, ratingCount: 0, ...stamp };
  const users = await db.collection("users").insertMany([
    { ...base, name: "Muhammad Akram", email: "farmer@gmail.com", passwordHash: pw, role: "farmer", phone: "0300-1112233", city: "Multan", address: "Chak 12, Multan Road", rating: 4.8, ratingCount: 12 },
    { ...base, name: "Ahmed Traders", email: "buyer@gmail.com", passwordHash: pw, role: "buyer", phone: "0321-4445566", city: "Karachi", address: "Sabzi Mandi, Super Highway, Karachi", rating: 4.6, ratingCount: 8 },
    { ...base, name: "Rizwan Loader", email: "loader@gmail.com", passwordHash: pw, role: "loader", phone: "0333-7778899", city: "Lahore", address: "Truck Adda, Ravi Road, Lahore", vehicleType: "Mazda Truck", vehicleCapacityKg: 6000, ratePerKg: 5, serviceAreas: "Lahore, Multan, Karachi", rating: 4.7, ratingCount: 15 },
    { ...base, name: "Lahore Central Warehouse", email: "warehouse@gmail.com", passwordHash: pw, role: "warehouse", phone: "042-35770000", city: "Lahore", address: "Plot 14, Kot Lakhpat Industrial Estate, Lahore" },
  ]);
  // Admin — SIRF env se (ADMIN_EMAIL / ADMIN_PASSWORD). Koi default
  // admin email/password code mein maujood nahi hai.
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "";
  if (adminEmail && adminPassword) {
    await db.collection("users").insertOne({
      ...base, name: "Admin", email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 10),
      role: "admin", city: "Karachi",
    });
    console.log(`Admin account env se bana diya gaya: ${adminEmail} (login sirf /admin/login se)`);
  } else {
    console.log("NOTE: ADMIN_EMAIL / ADMIN_PASSWORD env set nahi — admin account NAHI bana. Admin chahiye to env set kar ke dobara seed karein (ya pehli admin login par ensureAdminUser bana dega).");
  }
  const farmerId = users.insertedIds[0];
  const wh = await db.collection("warehouses").insertMany([
    { name: "Lahore Central Warehouse", city: "Lahore", address: "Plot 14, Kot Lakhpat Industrial Estate, Lahore", capacityKg: 100000, ratePerKg: 2, phone: "042-35770000", manager: users.insertedIds[3], createdAt: new Date(), updatedAt: new Date() },
    { name: "Karachi Port Warehouse", city: "Karachi", address: "Godown 7, Keamari Warehouse Road, Near Karachi Port", capacityKg: 80000, ratePerKg: 3, phone: "", manager: null, createdAt: new Date(), updatedAt: new Date() },
    { name: "Multan Grain Storage", city: "Multan", address: "Ghalla Mandi Road, Near Sabzi Mandi, Multan", capacityKg: 60000, ratePerKg: 2, phone: "", manager: null, createdAt: new Date(), updatedAt: new Date() },
  ]);
  void wh;
  await db.collection("listings").insertMany([
    { seller: farmerId, crop: "Wheat", category: "Wheat", quantityKg: 10000, pricePerKg: 34, city: "Multan", imageUrl: "/images/wheat.jpg", freshness: 96, urgent: false, autoAcceptTotal: null, status: "active", warehouse: null, createdAt: new Date(), updatedAt: new Date() },
    { seller: farmerId, crop: "Rice (Basmati)", category: "Rice", quantityKg: 5000, pricePerKg: 120, city: "Lahore", imageUrl: "/images/rice.jpg", freshness: 94, urgent: false, autoAcceptTotal: null, status: "active", warehouse: null, createdAt: new Date(), updatedAt: new Date() },
    { seller: farmerId, crop: "Tomatoes", category: "Tomatoes", quantityKg: 2000, pricePerKg: 45, city: "Multan", imageUrl: "/images/tomatoes.jpg", freshness: 62, urgent: true, autoAcceptTotal: 60000, status: "active", warehouse: null, createdAt: new Date(), updatedAt: new Date() },
  ]);
  // Har sheher ka APNA mandi rate (Karachi sab se ooncha, Multan
  // sab se kam) — ek hi rate teeno shehron mein kabhi nahi, aur
  // Wheat ka mandi rate listing price (Rs. 34) se alag hai.
  const mandi = [];
  for (const [crop, cityRates] of [["Wheat", [37, 35, 33]], ["Rice", [124, 120, 116]], ["Corn", [55, 52, 50]], ["Potatoes", [41, 38, 36]], ["Tomatoes", [52, 48, 45]], ["Onions", [45, 42, 40]]])
    ["Karachi", "Lahore", "Multan"].forEach((city, i) => mandi.push({ crop, city, ratePerKg: cityRates[i], createdAt: new Date(), updatedAt: new Date() }));
  await db.collection("mandirates").insertMany(mandi);
  await db.collection("weatheralerts").insertMany([
    { city: "All", title: "Barish ka imkaan", message: "Agley 2 din halki barish — fasal ko dhak kar rakhein.", severity: "warning", createdAt: new Date(), updatedAt: new Date() },
  ]);
  console.log("Seed complete — starter accounts: farmer@gmail.com / buyer@gmail.com / loader@gmail.com / warehouse@gmail.com. Admin sirf env (ADMIN_EMAIL) se banta hai.");
  console.log(`ONE-TIME starter password (sab starter accounts ke liye, isay abhi note kar lein — dobara kahin nahi milega): ${starterPassword}`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
