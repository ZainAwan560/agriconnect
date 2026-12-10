import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Delivery from "@/models/Delivery";
import Order from "@/models/Order";
import Notification from "@/models/Notification";

// GET /api/deliveries — loader ke open jobs + apni deliveries.
export async function GET() {
  await connectDB();
  const deliveries = await Delivery.find({}).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ deliveries });
}

// PATCH /api/deliveries — loader status badalta hai:
// accepted -> picked_up -> on_the_way -> delivered.
// DELIVERED par order ki HELD payment farmer ko RELEASE ho jati hai.
export async function PATCH(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || session.role !== "loader") return NextResponse.json({ error: "Sirf loader status badal sakta hai." }, { status: 403 });
  const { deliveryId, status, location } = await req.json();
  const delivery = await Delivery.findById(deliveryId);
  if (!delivery) return NextResponse.json({ error: "Delivery nahi mili." }, { status: 404 });
  if (location !== undefined) delivery.currentLocation = location;
  if (status) delivery.status = status;
  if (!delivery.loader) delivery.loader = session.sub;
  await delivery.save();

  if (status === "delivered" && delivery.order) {
    const order = await Order.findById(delivery.order);
    if (order && order.paymentStatus === "held") {
      order.paymentStatus = "released"; order.status = "delivered"; await order.save();
      await Notification.create({ user: order.seller, title: "Payment Released!", message: `${order.crop} deliver ho gayi — Rs. ${order.totalAmount} release ho gaye.`, kind: "payment", order: order._id });
    }
  }
  return NextResponse.json({ delivery });
}
