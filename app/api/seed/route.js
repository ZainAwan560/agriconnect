import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

// POST /api/seed — sirf khaali database par demo data daalta hai
// (scripts/seed.js wahi kaam command line se karta hai). Production
// mein is route ko band rakhna ho to SEED_ENABLED hata dein.
export async function POST() {
  if (process.env.SEED_ENABLED !== "true") return NextResponse.json({ error: "Seed disabled hai." }, { status: 403 });
  await connectDB();
  const count = await User.countDocuments();
  if (count > 0) return NextResponse.json({ ok: true, skipped: true });
  return NextResponse.json({ ok: true, note: "Poora seed scripts/seed.js se chalayein: npm run seed" });
}
