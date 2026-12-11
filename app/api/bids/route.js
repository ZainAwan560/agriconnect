import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { createOrderForListing } from "@/lib/createOrder";
import Bid from "@/models/Bid";
import Listing from "@/models/Listing";
import Notification from "@/models/Notification";
import User from "@/models/User";

// User register karna lazmi hai — populate ke liye (warna
// MissingSchemaError, request 500; /api/listings wala bug).
void User;

// GET /api/bids — farmer: apni listings par aayi hui bids;
// buyer: apni lagayi hui bids (Active Bids section).
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  if (session.role === "farmer") {
    const myListings = await Listing.find({ seller: session.sub }).select("_id").lean();
    const bids = await Bid.find({ listing: { $in: myListings.map((l) => l._id) } })
      .populate("listing", "crop city quantityKg pricePerKg")
      .populate("buyer", "name city rating")
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ bids });
  }
  if (session.role === "buyer") {
    const bids = await Bid.find({ buyer: session.sub })
      .populate({ path: "listing", select: "crop city quantityKg pricePerKg seller", populate: { path: "seller", select: "name role city" } })
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ bids });
  }
  return NextResponse.json({ bids: [] });
}

// POST /api/bids — buyer bid lagata hai (price per kg + quantity).
// Urgent Sale: bid total auto-accept price ko poora kare to order
// foran ban jata hai (loader job samet).
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Pehle Buyer login karein, phir bid lagayein." }, { status: 401 });
  if (session.role !== "buyer") return NextResponse.json({ error: "Sirf Buyer bid kar sakta hai — Buyer account se login karein." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const amountPerKg = Number(body.amountPerKg);
  const listing = await Listing.findById(body.listingId).catch(() => null);
  if (!listing || !["active", "stored"].includes(listing.status) || listing.quantityKg < 1) {
    return NextResponse.json({ error: "Ye crop ab available nahi hai." }, { status: 400 });
  }
  if (!amountPerKg || amountPerKg < 1) {
    return NextResponse.json({ error: "Sahi bid price (Rs. per kg) likhein." }, { status: 400 });
  }
  const quantityKg = Number(body.quantityKg) || listing.quantityKg;
  if (quantityKg < 1 || quantityKg > listing.quantityKg) {
    return NextResponse.json({ error: `Quantity 1 se ${listing.quantityKg.toLocaleString()} kg ke darmiyan rakhein.` }, { status: 400 });
  }
  const totalAmount = amountPerKg * quantityKg;
  const bid = await Bid.create({ listing: listing._id, buyer: session.sub, amountPerKg, quantityKg, totalAmount });

  if (listing.urgent && listing.autoAcceptTotal && totalAmount >= listing.autoAcceptTotal) {
    bid.status = "accepted";
    await bid.save();
    const buyer = await User.findById(session.sub).select("name city address phone").lean();
    const { order } = await createOrderForListing({
      listing,
      buyerId: session.sub,
      quantityKg,
      totalAmount,
      source: "urgent",
      delivery: { name: buyer?.name || "", city: buyer?.city || "", address: buyer?.address || "", phone: buyer?.phone || "" },
    });
    return NextResponse.json({ bid, order, autoAccepted: true }, { status: 201 });
  }
  await Notification.create({
    user: listing.seller,
    title: "New Bid Received",
    message: `${listing.crop} par Rs. ${amountPerKg}/kg (${quantityKg.toLocaleString()} kg, total Rs. ${totalAmount.toLocaleString()}) ki boli aayi hai. Live Bids mein Accept ya Reject karein.`,
    kind: "bid",
  });
  return NextResponse.json({ bid }, { status: 201 });
}

// PATCH /api/bids — farmer apni listing ki bid Accept/Reject karta
// hai. Accept par order + loader job foran banta hai aur buyer ko
// notification jati hai; baaki pending bids reject ho jati hain agar
// crop poori bik gayi ho.
export async function PATCH(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || session.role !== "farmer") {
    return NextResponse.json({ error: "Sirf Farmer bid ka jawab de sakta hai." }, { status: 403 });
  }
  const { bidId, action } = await req.json().catch(() => ({}));
  const bid = await Bid.findById(bidId).catch(() => null);
  if (!bid) return NextResponse.json({ error: "Bid nahi mili." }, { status: 404 });
  const listing = await Listing.findById(bid.listing);
  if (!listing || String(listing.seller) !== String(session.sub)) {
    return NextResponse.json({ error: "Ye bid aapki listing par nahi hai." }, { status: 403 });
  }
  if (bid.status !== "pending") {
    return NextResponse.json({ error: "Is bid ka jawab pehle diya ja chuka hai." }, { status: 400 });
  }
  if (action === "reject") {
    bid.status = "rejected";
    await bid.save();
    await Notification.create({
      user: bid.buyer,
      title: "Bid Rejected",
      message: `${listing.crop} par aapki Rs. ${bid.amountPerKg}/kg wali boli farmer ne reject kar di. Marketplace mein dobara boli laga sakte hain.`,
      kind: "bid",
    });
    return NextResponse.json({ bid });
  }
  if (action !== "accept") return NextResponse.json({ error: "Action accept ya reject hona chahiye." }, { status: 400 });
  if (!["active", "stored"].includes(listing.status) || listing.quantityKg < 1) {
    return NextResponse.json({ error: "Ye crop ab available nahi hai." }, { status: 400 });
  }
  const quantityKg = Math.min(bid.quantityKg || listing.quantityKg, listing.quantityKg);
  const totalAmount = bid.amountPerKg * quantityKg;
  bid.status = "accepted";
  bid.quantityKg = quantityKg;
  bid.totalAmount = totalAmount;
  await bid.save();
  const buyer = await User.findById(bid.buyer).select("name city address phone").lean();
  const { order } = await createOrderForListing({
    listing,
    buyerId: bid.buyer,
    quantityKg,
    totalAmount,
    source: "bid",
    delivery: { name: buyer?.name || "", city: buyer?.city || "", address: buyer?.address || "", phone: buyer?.phone || "" },
  });
  if (listing.status === "sold") {
    const others = await Bid.find({ listing: listing._id, status: "pending" }).lean();
    if (others.length) {
      await Bid.updateMany({ listing: listing._id, status: "pending" }, { status: "rejected" });
      await Notification.insertMany(
        others.map((b) => ({
          user: b.buyer,
          title: "Crop Sold",
          message: `${listing.crop} bik gayi hai, is liye aapki boli band ho gayi. Marketplace mein aur crops dekhein.`,
          kind: "bid",
        }))
      );
    }
  }
  return NextResponse.json({ bid, order });
}
