import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import User from "@/models/User";

// GET /api/loaders — saare registered loaders LIVE database se:
// naam, rate/price per kg, vehicle, capacity, city, service areas,
// phone. Naya Loader account bante hi (aur price set karte hi) wo
// Buyer ke Transport & Loaders, Farmer ki Loaders list aur checkout
// ke loader select — teeno mein foran dikhta hai. Koi hardcoded
// loader list nahi hai.
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  const loaders = await User.find({ role: "loader", status: "active" })
    .select("name email phone city address vehicleType vehicleCapacityKg ratePerKg serviceAreas rating ratingCount verified createdAt")
    .sort({ createdAt: 1 })
    .lean();
  return NextResponse.json({ loaders });
}

// PATCH /api/loaders — Loader apni profile khud set/update karta
// hai: rate/price per kg, vehicle, capacity, city, service areas,
// phone, address. Save hote hi live DB mein persist hota hai aur
// Buyer/Farmer ki loader list mein naya rate foran dikhta hai.
export async function PATCH(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || session.role !== "loader") {
    return NextResponse.json({ error: "Sirf Loader apni profile badal sakta hai." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const user = await User.findById(session.sub);
  if (!user) return NextResponse.json({ error: "Account nahi mila." }, { status: 404 });

  if (body.ratePerKg !== undefined) {
    const rate = Number(body.ratePerKg);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100000) {
      return NextResponse.json({ error: "Sahi rate (Rs. per kg) likhein." }, { status: 400 });
    }
    user.ratePerKg = rate;
  }
  if (body.vehicleCapacityKg !== undefined) {
    const cap = Number(body.vehicleCapacityKg);
    if (!Number.isFinite(cap) || cap < 0 || cap > 1000000) {
      return NextResponse.json({ error: "Sahi vehicle capacity (kg) likhein." }, { status: 400 });
    }
    user.vehicleCapacityKg = cap;
  }
  const text = (v, max) => String(v ?? "").trim().slice(0, max);
  if (body.name !== undefined && text(body.name, 80)) user.name = text(body.name, 80);
  if (body.vehicleType !== undefined) user.vehicleType = text(body.vehicleType, 80);
  if (body.city !== undefined) user.city = text(body.city, 80);
  if (body.serviceAreas !== undefined) user.serviceAreas = text(body.serviceAreas, 200);
  if (body.phone !== undefined) user.phone = text(body.phone, 30);
  if (body.address !== undefined) user.address = text(body.address, 300);
  await user.save();

  const { passwordHash, ...safe } = user.toObject();
  void passwordHash;
  return NextResponse.json({ user: safe, message: "Profile save ho gayi — aapka rate Buyer aur Farmer ko dikh raha hai." });
}
