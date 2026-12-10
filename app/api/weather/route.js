import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import WeatherAlert from "@/models/WeatherAlert";

// GET /api/weather — farmer weather advisories by city.
export async function GET() {
  await connectDB();
  const alerts = await WeatherAlert.find({}).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ alerts });
}
