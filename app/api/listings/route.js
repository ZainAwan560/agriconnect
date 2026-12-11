import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Listing from "@/models/Listing";
import User from "@/models/User";

// User model ko SIRF REGISTER karne ke liye import: populate("seller")
// User model dhoondta hai, aur Next.js mein har route apna alag
// serverless bundle hai — jo model import nahi hua wo is function ki
// Mongoose registry mein hota hi nahi, populate MissingSchemaError
// throw karti hai aur poori request 500 ho jati hai. (11 Dec 2026
// live bug: isi wajah se Marketplace khaali tha — /api/listings 500,
// homepage par fallback crops ne masla chupa diya tha.)
void User;

// GET /api/listings?category=Wheat&urgent=1 — public marketplace (live Atlas data).
export async function GET(req) {
  await connectDB();
  const { searchParams } = new URL(req.url);
  const filter = { status: { $in: ["active", "stored"] } };
  const category = searchParams.get("category");
  if (category && category !== "All") filter.category = category;
  if (searchParams.get("urgent") === "1") filter.urgent = true;
  let listings;
  try {
    listings = await Listing.find(filter).populate("seller", "name city rating ratingCount verified").sort({ createdAt: -1 }).lean();
  } catch {
    // Populate kabhi fail ho jaye to bhi crops dikhni chahiyein —
    // baghair seller detail ke hi sahi (card "Farmer" dikha dega),
    // khaali Marketplace kabhi nahi.
    listings = await Listing.find(filter).sort({ createdAt: -1 }).lean();
  }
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
