import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import MandiRate from "@/models/MandiRate";

// GET /api/mandi — live mandi board (Admin in rates maintain karta hai).
export async function GET() {
  await connectDB();
  const rates = await MandiRate.find({}).sort({ crop: 1, city: 1 }).lean();
  return NextResponse.json({ rates });
}
