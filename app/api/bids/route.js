import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Bid from "@/models/Bid";
import Listing from "@/models/Listing";
import Order from "@/models/Order";
import Delivery from "@/models/Delivery";
import Notification from "@/models/Notification";
import User from "@/models/User";

// User register karna lazmi hai — populate ke liye (warna
// MissingSchemaError, request 500; /api/listings wala bug).
void User;

// GET /api/bids — farmer: apni listings par aayi hui bids (pending
// pehle); buyer: apni lagayi hui bids. Portal ke Live Bids section
// ke liye (original preview ke Farmer dashboard jaisa).
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  if (session.role === "farmer") {
    const myListings = await Listing.find({ seller: session.sub }).select("_id").lean();
    const bids = await Bid.find({ listing: { $in: myListings.map((l) => l._id) } })
      .populate("listing", "crop city quantityKg")
      .populate("buyer", "name city rating")
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ bids });
  }
  if (session.role === "buyer") {
    const bids = await Bid.find({ buyer: session.sub })
      .populate("listing", "crop city quantityKg")
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ bids });
  }
  return NextResponse.json({ bids: [] });
}

// POST /api/bids — buyer places a bid. Urgent Sale: agar bid total
// auto-accept price ko poora kare to order foran ban jata hai.
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || session.role !== "buyer") return NextResponse.json({ error: "Sirf buyer bid kar sakta hai." }, { status: 403 });
  const { listingId, amountPerKg } = await req.json();
  const listing = await Listing.findById(listingId);
  if (!listing || listing.status !== "active") return NextResponse.json({ error: "Listing available nahi hai." }, { status: 400 });
  const totalAmount = amountPerKg * listing.quantityKg;
  const bid = await Bid.create({ listing: listing._id, buyer: session.sub, amountPerKg, totalAmount });

  if (listing.urgent && listing.autoAcceptTotal && totalAmount >= listing.autoAcceptTotal) {
    bid.status = "accepted"; await bid.save();
    listing.status = "sold"; await listing.save();
    const order = await Order.create({ listing: listing._id, seller: listing.seller, buyer: session.sub, crop: listing.crop, quantityKg: listing.quantityKg, totalAmount, source: "urgent" });
    await Delivery.create({ order: order._id, listing: listing._id, crop: listing.crop, quantityKg: listing.quantityKg, fromCity: listing.city, toCity: "" });
    await Notification.create({ user: listing.seller, title: "Urgent Sale — Auto Accepted!", message: `${listing.crop} ki boli auto-accept ho gayi. Order #${order._id}`, kind: "order", order: order._id });
    return NextResponse.json({ bid, order, autoAccepted: true }, { status: 201 });
  }
  await Notification.create({ user: listing.seller, title: "New Bid Received", message: `${listing.crop} par Rs. ${amountPerKg}/kg ki boli aayi hai.`, kind: "bid" });
  return NextResponse.json({ bid }, { status: 201 });
}
