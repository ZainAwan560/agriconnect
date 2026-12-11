import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { createOrderForListing } from "@/lib/createOrder";
import Order from "@/models/Order";
import Listing from "@/models/Listing";
import User from "@/models/User";

// User register karna lazmi hai — populate ke liye (warna
// MissingSchemaError, request 500; /api/listings wala bug).
void User;

const PAYMENT_METHODS = ["Cash on Delivery", "JazzCash", "Easypaisa", "Bank Transfer", "Card"];

// GET /api/orders — logged-in user ke apne orders (buyer/seller dono).
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  const orders = await Order.find({ $or: [{ buyer: session.sub }, { seller: session.sub }] }).populate("buyer", "name role city").populate("seller", "name role city").sort({ createdAt: -1 }).lean();
  return NextResponse.json({ orders });
}

// POST /api/orders — Buy Now checkout. Quantity, delivery details
// (name/city/address/phone), payment method aur optional loader
// yahin se aata hai. Payment HELD (escrow) se start hoti hai; order
// Buyer + Farmer dono portals mein aur delivery job Loader portal
// mein ek saath banta hai (lib/createOrder).
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Pehle Buyer login karein, phir Buy Now karein." }, { status: 401 });
  if (session.role !== "buyer") return NextResponse.json({ error: "Sirf Buyer khareed sakta hai — Buyer account se login karein." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const { listingId, paymentMethod, loaderId } = body;
  const listing = await Listing.findById(listingId).catch(() => null);
  if (!listing || !["active", "stored"].includes(listing.status) || listing.quantityKg < 1) {
    return NextResponse.json({ error: "Ye crop ab available nahi hai." }, { status: 400 });
  }
  if (String(listing.seller) === String(session.sub)) {
    return NextResponse.json({ error: "Apni hi crop nahi khareed sakte." }, { status: 400 });
  }
  const quantityKg = Number(body.quantityKg) || listing.quantityKg;
  if (quantityKg < 1 || quantityKg > listing.quantityKg) {
    return NextResponse.json({ error: `Quantity 1 se ${listing.quantityKg.toLocaleString()} kg ke darmiyan rakhein.` }, { status: 400 });
  }
  const delivery = {
    name: String(body.deliveryName || "").trim(),
    city: String(body.deliveryCity || "").trim(),
    address: String(body.deliveryAddress || "").trim(),
    phone: String(body.deliveryPhone || "").trim(),
  };
  if (!delivery.name || !delivery.city || !delivery.address || !delivery.phone) {
    return NextResponse.json({ error: "Delivery ke liye naam, city, poora address aur phone number lazmi hai." }, { status: 400 });
  }
  let validLoaderId = null;
  if (loaderId) {
    const loader = await User.findOne({ _id: loaderId, role: "loader", status: "active" }).select("_id").lean().catch(() => null);
    if (!loader) return NextResponse.json({ error: "Chuna hua loader available nahi hai." }, { status: 400 });
    validLoaderId = loader._id;
  }
  const totalAmount = listing.pricePerKg * quantityKg;
  const { order, delivery: job } = await createOrderForListing({
    listing,
    buyerId: session.sub,
    quantityKg,
    totalAmount,
    source: "buy",
    paymentMethod: PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : "Cash on Delivery",
    delivery,
    loaderId: validLoaderId,
  });
  return NextResponse.json({ order, delivery: job }, { status: 201 });
}
