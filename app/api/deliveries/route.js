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
  // Buyer ne khaas loader choose kiya ho to job usi ki hai — doosra
  // loader use nahi le sakta.
  if (delivery.loader && String(delivery.loader) !== String(session.sub)) {
    return NextResponse.json({ error: "Ye job kisi aur loader ko di gayi hai." }, { status: 403 });
  }
  if (location !== undefined) delivery.currentLocation = location;
  if (status) delivery.status = status;
  if (!delivery.loader) delivery.loader = session.sub;
  await delivery.save();
  // Buyer + Farmer ko har step ki khabar (unke portals/notifications).
  if (status && delivery.order) {
    const ord = await Order.findById(delivery.order).select("buyer seller crop").lean();
    if (ord) {
      const label = { accepted: "Loader ne job accept kar li", picked_up: "Crop pick up ho gayi", on_the_way: "Crop raaste mein hai", delivered: "Crop deliver ho gayi" }[status];
      if (label) {
        await Notification.insertMany([
          { user: ord.buyer, title: label, message: `${ord.crop} — delivery status: ${status.replaceAll("_", " ")}.`, kind: "delivery", order: ord._id },
          { user: ord.seller, title: label, message: `${ord.crop} — delivery status: ${status.replaceAll("_", " ")}.`, kind: "delivery", order: ord._id },
        ]);
      }
    }
  }

  if (status === "delivered" && delivery.order) {
    const order = await Order.findById(delivery.order);
    if (order && order.paymentStatus === "held") {
      order.paymentStatus = "released"; order.status = "delivered"; await order.save();
      await Notification.create({ user: order.seller, title: "Payment Released!", message: `${order.crop} deliver ho gayi — Rs. ${order.totalAmount} release ho gaye.`, kind: "payment", order: order._id });
    }
  }
  return NextResponse.json({ delivery });
}
