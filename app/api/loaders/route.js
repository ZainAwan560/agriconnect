import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import User from "@/models/User";

// GET /api/loaders — checkout par loader choose karne ke liye live
// loaders (naam, city, vehicle, rate).
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  const loaders = await User.find({ role: "loader", status: "active" })
    .select("name city vehicleType vehicleCapacityKg ratePerKg rating")
    .lean();
  return NextResponse.json({ loaders });
}
