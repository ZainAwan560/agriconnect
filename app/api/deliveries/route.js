import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Delivery from "@/models/Delivery";
import Order from "@/models/Order";
import Notification from "@/models/Notification";
import TransportRequest from "@/models/TransportRequest";
import Warehouse from "@/models/Warehouse";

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
  // Buyer ne khaas isi loader ko request bheji thi aur loader ne
  // Open Jobs se Accept kiya — request ka status bhi Accepted ho
  // jaye taake Buyer ko sahi status dikhe.
  if (status === "accepted") {
    await TransportRequest.updateMany(
      { delivery: delivery._id, loader: session.sub, status: "pending" },
      { status: "accepted" }
    ).catch(() => {});
  }
  // Seedhi loader request (bina order) par requester ko khabar.
  if (status && !delivery.order) {
    const reqDoc = await TransportRequest.findOne({ delivery: delivery._id }).select("buyer crop warehouse warehouseBooking").lean();
    // Crop Warehouse pohanch gayi: manager ko arrival ki khabar —
    // booking Approve karte hi stock add ho jayega.
    if (status === "delivered" && reqDoc?.warehouse) {
      const wh = await Warehouse.findById(reqDoc.warehouse).select("name manager").lean().catch(() => null);
      if (wh?.manager) {
        await Notification.create({
          user: wh.manager,
          title: "Crop Warehouse pohanch gayi",
          message: `${delivery.crop} (${delivery.quantityKg.toLocaleString()} kg) Loader ${wh.name} pohancha gaya hai. Incoming Bookings mein booking Approve karein to stock add ho jayega.`,
          kind: "warehouse",
        }).catch(() => {});
      }
    }
    const label = { accepted: "Loader ne job accept kar li", picked_up: "Crop pick up ho gayi", on_the_way: "Crop raaste mein hai", delivered: "Crop deliver ho gayi" }[status];
    if (reqDoc && label) {
      await Notification.create({
        user: reqDoc.buyer,
        title: label,
        message: `${delivery.crop} — delivery status: ${status.replaceAll("_", " ")}.`,
        kind: "delivery",
      }).catch(() => {});
    }
  }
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
