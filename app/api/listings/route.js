import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Listing from "@/models/Listing";

// GET /api/listings?category=Wheat&urgent=1 — public marketplace (live Atlas data).
export async function GET(req) {
  await connectDB();
  const { searchParams } = new URL(req.url);
  const filter = { status: "active" };
  const category = searchParams.get("category");
  if (category && category !== "All") filter.category = category;
  if (searchParams.get("urgent") === "1") filter.urgent = true;
  const listings = await Listing.find(filter).populate("seller", "name city rating ratingCount verified").sort({ createdAt: -1 }).lean();
  return NextResponse.json({ listings });
}

// POST /api/listings — farmer lists a crop (photo URL from Cloudinary upload).
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || session.role !== "farmer") return NextResponse.json({ error: "Sirf farmer crop list kar sakta hai." }, { status: 403 });
  const body = await req.json();
  const listing = await Listing.create({ ...body, seller: session.sub });
  return NextResponse.json({ listing }, { status: 201 });
}
