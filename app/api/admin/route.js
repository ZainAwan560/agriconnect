// Admin Control Centre API — SIRF admin role (hidden /admin/login se
// aaya hua session). Saare counts aur lists LIVE MongoDB Atlas se aate
// hain — koi number hardcoded nahi hai. Har management action (verify,
// suspend/activate, user remove, warehouse remove, bid reject, order
// cancel, booking approve/reject, complaint resolve, mandi rate,
// weather alert) asal database row ko badalta hai.
//
// GET    /api/admin            → counts + users + listings + orders +
//                                bids + warehouses + bookings +
//                                deliveries + complaints + mandi + weather
// PATCH  /api/admin {action}   → verify | status | cancelListing |
//                                rejectBid | cancelOrder | booking |
//                                resolveComplaint | mandi | weather |
//                                deleteWeather
// DELETE /api/admin {type,id}  → user | warehouse
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/auth";
import User from "@/models/User";
import Listing from "@/models/Listing";
import Order from "@/models/Order";
import Bid from "@/models/Bid";
import Warehouse from "@/models/Warehouse";
import WarehouseBooking from "@/models/WarehouseBooking";
import Delivery from "@/models/Delivery";
import Complaint from "@/models/Complaint";
import Stock from "@/models/Stock";
import Notification from "@/models/Notification";
import MandiRate from "@/models/MandiRate";
import WeatherAlert from "@/models/WeatherAlert";

// Warehouse model upar import hai — Listing/Stock ke populate("warehouse")
// ke liye is function ki registry mein hona lazmi hai (warna
// MissingSchemaError aata hai, AI route wali purani ghalti).
void Warehouse;

async function adminOnly() {
  await connectDB();
  const session = await requireRole("admin");
  return session;
}

export async function GET() {
  const session = await adminOnly();
  if (!session) return NextResponse.json({ error: "Sirf Admin is panel ko khol sakta hai." }, { status: 403 });
  const [users, listings, orders, bids, warehouses, bookings, deliveries, complaints, mandi, weather] =
    await Promise.all([
      User.find({}).select("-passwordHash").sort({ createdAt: -1 }).lean(),
      Listing.find({})
        .populate("seller", "name city")
        .populate("warehouse", "name city")
        .sort({ createdAt: -1 })
        .lean(),
      Order.find({})
        .populate("seller", "name city")
        .populate("buyer", "name city")
        .sort({ createdAt: -1 })
        .lean(),
      Bid.find({})
        .populate("buyer", "name city")
        .populate("listing", "crop city quantityKg")
        .sort({ createdAt: -1 })
        .lean(),
      Warehouse.find({}).populate("manager", "name email city").lean(),
      WarehouseBooking.find({})
        .populate("farmer", "name city")
        .populate("warehouse", "name city")
        .sort({ createdAt: -1 })
        .lean(),
      Delivery.find({}).populate("loader", "name").sort({ createdAt: -1 }).lean(),
      Complaint.find({}).populate("user", "name role").sort({ createdAt: -1 }).lean(),
      MandiRate.find({}).sort({ crop: 1, city: 1 }).lean(),
      WeatherAlert.find({}).sort({ createdAt: -1 }).lean(),
    ]);
  const byRole = (r) => users.filter((u) => u.role === r).length;
  const counts = {
    totalUsers: users.length,
    farmers: byRole("farmer"),
    buyers: byRole("buyer"),
    warehouseManagers: byRole("warehouse"),
    loaders: byRole("loader"),
    admins: byRole("admin"),
    warehouses: warehouses.length,
    listings: listings.length,
    activeListings: listings.filter((l) => l.status === "active").length,
    orders: orders.length,
    bids: bids.length,
    pendingBids: bids.filter((b) => b.status === "pending").length,
    deliveries: deliveries.length,
    pendingBookings: bookings.filter((b) => b.status === "pending").length,
    openComplaints: complaints.filter((c) => c.status === "open").length,
  };
  return NextResponse.json({
    counts,
    users,
    listings,
    orders,
    bids,
    warehouses,
    bookings,
    deliveries,
    complaints,
    mandi,
    weather,
  });
}

export async function PATCH(req) {
  const session = await adminOnly();
  if (!session) return NextResponse.json({ error: "Sirf Admin ye kar sakta hai." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const { action } = body;

  if (action === "verify") {
    const user = await User.findById(body.userId);
    if (!user) return NextResponse.json({ error: "User nahi mila." }, { status: 404 });
    user.verified = Boolean(body.verified);
    await user.save();
    if (user.verified) {
      await Notification.create({ user: user._id, title: "Account verified", message: "Admin ne aapka AgriConnect account verify kar diya hai.", kind: "info" });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "status") {
    if (String(body.userId) === String(session.sub)) {
      return NextResponse.json({ error: "Aap apna khud ka Admin account suspend nahi kar sakte." }, { status: 400 });
    }
    if (!["active", "suspended"].includes(body.status)) {
      return NextResponse.json({ error: "Status ghalat hai." }, { status: 400 });
    }
    const user = await User.findById(body.userId);
    if (!user) return NextResponse.json({ error: "User nahi mila." }, { status: 404 });
    user.status = body.status;
    await user.save();
    return NextResponse.json({ ok: true });
  }

  if (action === "cancelListing") {
    const listing = await Listing.findById(body.listingId);
    if (!listing) return NextResponse.json({ error: "Listing nahi mili." }, { status: 404 });
    listing.status = "cancelled";
    await listing.save();
    return NextResponse.json({ ok: true });
  }

  if (action === "rejectBid") {
    const bid = await Bid.findById(body.bidId).populate("listing", "crop");
    if (!bid) return NextResponse.json({ error: "Bid nahi mili." }, { status: 404 });
    if (bid.status !== "pending") return NextResponse.json({ error: "Sirf pending bid reject ho sakti hai." }, { status: 400 });
    bid.status = "rejected";
    await bid.save();
    await Notification.create({ user: bid.buyer, title: "Bid removed by Admin", message: `Aapki Rs. ${bid.amountPerKg}/kg wali bid (${bid.listing?.crop || "crop"}) Admin ne reject kar di hai.`, kind: "bid" });
    return NextResponse.json({ ok: true });
  }

  if (action === "cancelOrder") {
    const order = await Order.findById(body.orderId);
    if (!order) return NextResponse.json({ error: "Order nahi mila." }, { status: 404 });
    if (order.status === "delivered" || order.status === "completed") {
      return NextResponse.json({ error: "Delivered order cancel nahi ho sakta." }, { status: 400 });
    }
    if (order.status === "cancelled") return NextResponse.json({ error: "Ye order pehle hi cancelled hai." }, { status: 400 });
    const wasHeld = order.paymentStatus === "held";
    order.status = "cancelled";
    if (wasHeld) order.paymentStatus = "refunded";
    await order.save();
    await Notification.create({ user: order.buyer, title: "Order cancelled by Admin", message: `Order (${order.crop}) Admin ne cancel kar diya hai.${wasHeld ? " Held payment refund ho jayegi." : ""}`, kind: "order", order: order._id });
    await Notification.create({ user: order.seller, title: "Order cancelled by Admin", message: `Order (${order.crop}) Admin ne cancel kar diya hai.`, kind: "order", order: order._id });
    return NextResponse.json({ ok: true });
  }

  if (action === "booking") {
    const booking = await WarehouseBooking.findById(body.bookingId).populate("warehouse", "name capacityKg");
    if (!booking) return NextResponse.json({ error: "Booking nahi mili." }, { status: 404 });
    if (booking.status !== "pending") return NextResponse.json({ error: "Is booking ka jawab pehle diya ja chuka hai." }, { status: 400 });
    if (!body.approve) {
      booking.status = "rejected";
      await booking.save();
      await Notification.create({ user: booking.farmer, title: "Warehouse booking rejected", message: `${booking.warehouse?.name || "Warehouse"} aapki ${booking.crop} booking accept nahi kar saka.`, kind: "warehouse" });
      return NextResponse.json({ ok: true });
    }
    const listing = booking.listing ? await Listing.findById(booking.listing) : null;
    if (booking.listing && (!listing || !["active", "stored"].includes(listing.status))) {
      return NextResponse.json({ error: "Ye crop ab storage ke liye available nahi hai." }, { status: 400 });
    }
    const used = await Stock.find({ warehouse: booking.warehouse._id }).lean();
    const usedKg = used.reduce((s, x) => s + x.quantityKg, 0);
    if (booking.warehouse.capacityKg - usedKg < booking.quantityKg) {
      return NextResponse.json({ error: "Warehouse mein itni jagah baaki nahi hai." }, { status: 400 });
    }
    booking.status = "approved";
    await booking.save();
    if (listing) {
      if (booking.quantityKg >= listing.quantityKg) {
        listing.status = "stored";
        listing.warehouse = booking.warehouse._id;
      } else {
        listing.quantityKg -= booking.quantityKg;
      }
      await listing.save();
    }
    await Stock.create({ warehouse: booking.warehouse._id, listing: listing?._id || null, crop: booking.crop, quantityKg: booking.quantityKg, freshness: listing?.freshness || 95, owner: booking.farmer });
    await Notification.create({ user: booking.farmer, title: "Warehouse booking approved", message: `Aapki ${booking.crop} (${booking.quantityKg.toLocaleString()} kg) ${booking.warehouse.name} mein store ho gayi hai.`, kind: "warehouse" });
    return NextResponse.json({ ok: true });
  }

  if (action === "resolveComplaint") {
    const complaint = await Complaint.findById(body.complaintId);
    if (!complaint) return NextResponse.json({ error: "Complaint nahi mili." }, { status: 404 });
    complaint.status = "resolved";
    complaint.adminReply = String(body.reply || "").slice(0, 1000);
    await complaint.save();
    await Notification.create({ user: complaint.user, title: "Your complaint was answered", message: complaint.adminReply || `Aapki complaint "${complaint.subject}" Admin ne resolve kar di hai.`, kind: "complaint" });
    return NextResponse.json({ ok: true });
  }

  if (action === "mandi") {
    const crop = String(body.crop || "").trim();
    const city = String(body.city || "").trim();
    const ratePerKg = Number(body.ratePerKg);
    if (!crop || !city || !ratePerKg || ratePerKg < 1) {
      return NextResponse.json({ error: "Crop, city aur sahi rate lazmi hai." }, { status: 400 });
    }
    await MandiRate.findOneAndUpdate({ crop, city }, { ratePerKg }, { upsert: true, new: true });
    return NextResponse.json({ ok: true });
  }

  if (action === "weather") {
    const title = String(body.title || "").trim();
    if (title.length < 3) return NextResponse.json({ error: "Alert ka title lazmi hai." }, { status: 400 });
    await WeatherAlert.create({
      city: String(body.city || "All").trim() || "All",
      title,
      message: String(body.message || "").slice(0, 500),
      severity: ["info", "warning", "danger"].includes(body.severity) ? body.severity : "info",
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "deleteWeather") {
    await WeatherAlert.findByIdAndDelete(body.alertId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
}

export async function DELETE(req) {
  const session = await adminOnly();
  if (!session) return NextResponse.json({ error: "Sirf Admin ye kar sakta hai." }, { status: 403 });
  const body = await req.json().catch(() => ({}));

  if (body.type === "user") {
    if (String(body.id) === String(session.sub)) {
      return NextResponse.json({ error: "Aap apna khud ka Admin account remove nahi kar sakte." }, { status: 400 });
    }
    const user = await User.findById(body.id);
    if (!user) return NextResponse.json({ error: "User nahi mila." }, { status: 404 });
    if (user.role === "admin") return NextResponse.json({ error: "Admin accounts yahan se remove nahi hote." }, { status: 400 });
    // Jo cheez is account ki taraf ishara karti hai wo pehle saaf karo:
    // farmer ki live listings cancel, buyer ki pending bids reject,
    // warehouses se manager link hata do (warehouse khud rehta hai).
    await Listing.updateMany({ seller: user._id, status: "active" }, { status: "cancelled" });
    await Bid.updateMany({ buyer: user._id, status: "pending" }, { status: "rejected" });
    await Warehouse.updateMany({ manager: user._id }, { manager: null });
    await User.findByIdAndDelete(user._id);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "warehouse") {
    const warehouse = await Warehouse.findById(body.id);
    if (!warehouse) return NextResponse.json({ error: "Warehouse nahi mila." }, { status: 404 });
    await Stock.deleteMany({ warehouse: warehouse._id });
    await WarehouseBooking.updateMany({ warehouse: warehouse._id, status: "pending" }, { status: "rejected" });
    await Listing.updateMany({ warehouse: warehouse._id }, { warehouse: null });
    await Warehouse.findByIdAndDelete(warehouse._id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown delete type." }, { status: 400 });
}
