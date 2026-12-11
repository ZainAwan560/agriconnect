import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Listing from "@/models/Listing";
import Bid from "@/models/Bid";
import User from "@/models/User";

// User register karna lazmi hai — populate("seller"/"buyer") ke liye
// (warna MissingSchemaError, request 500; /api/listings wala bug).
void User;

// GET /api/listings/:id — listing detail + full bid history (highest first).
export async function GET(_req, { params }) {
  await connectDB();
  const { id } = await params;
  const listing = await Listing.findById(id).populate("seller", "name city phone rating ratingCount verified").lean();
  if (!listing) return NextResponse.json({ error: "Listing nahi mili." }, { status: 404 });
  const bids = await Bid.find({ listing: id }).populate("buyer", "name city").sort({ amountPerKg: -1 }).lean();
  return NextResponse.json({ listing, bids });
}
