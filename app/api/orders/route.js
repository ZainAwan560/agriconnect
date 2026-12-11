import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Order from "@/models/Order";
import Listing from "@/models/Listing";
import Delivery from "@/models/Delivery";
import Notification from "@/models/Notification";
import User from "@/models/User";

// User register karna lazmi hai — populate ke liye (warna
// MissingSchemaError, request 500; /api/listings wala bug).
void User;

// GET /api/orders — logged-in user ke apne orders (buyer/seller dono).
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  const orders = await Order.find({ $or: [{ buyer: session.sub }, { seller: session.sub }] }).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ orders });
}

// POST /api/orders — Buy Now. Payment HELD (escrow) se start hoti hai:
// paisa Admin ke paas rukta hai, delivery par farmer ko release hota hai.
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || session.role !== "buyer") return NextResponse.json({ error: "Sirf buyer khareed sakta hai." }, { status: 403 });
  const { listingId, paymentMethod, deliveryAddress } = await req.json();
  const listing = await Listing.findById(listingId).populate("seller", "name address");
  if (!listing || listing.status !== "active") return NextResponse.json({ error: "Listing available nahi hai." }, { status: 400 });
  const totalAmount = listing.pricePerKg * listing.quantityKg;
  const fromWarehouse = listing.status === "stored" || Boolean(listing.warehouse);
  const order = await Order.create({
    listing: listing._id, seller: listing.seller._id, buyer: session.sub,
    crop: listing.crop, quantityKg: listing.quantityKg, totalAmount, source: "buy",
    paymentMethod: paymentMethod || "Cash on Delivery", paymentStatus: "held",
    pickupSource: fromWarehouse ? "warehouse" : "seller",
    pickupAddress: listing.seller.address || "", deliveryAddress: deliveryAddress || "",
  });
  listing.status = "sold"; await listing.save();
  await Delivery.create({ order: order._id, listing: listing._id, crop: listing.crop, quantityKg: listing.quantityKg, fromCity: listing.city, toCity: "", pickupAddress: order.pickupAddress, deliveryAddress: order.deliveryAddress });
  await Notification.create({ user: listing.seller._id, title: "New Order!", message: `${listing.crop} bik gayi — Rs. ${totalAmount}. Payment held hai.`, kind: "order", order: order._id });
  return NextResponse.json({ order }, { status: 201 });
}
