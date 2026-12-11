import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import WarehouseBooking from "@/models/WarehouseBooking";
import Warehouse from "@/models/Warehouse";
import Listing from "@/models/Listing";
import Stock from "@/models/Stock";
import Notification from "@/models/Notification";
import User from "@/models/User";

// Populate ke liye models register karna lazmi hai.
void User;
void Warehouse;
void Listing;

// GET /api/bookings — farmer: apni bookings; warehouse manager:
// Incoming Bookings (apne warehouse ki, ya manager assign na ho to
// saari — taake demo/live mein koi booking atak na jaye).
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  let filter = null;
  if (session.role === "farmer") filter = { farmer: session.sub };
  else if (session.role === "warehouse") {
    const mine = await Warehouse.find({ manager: session.sub }).select("_id").lean();
    filter = mine.length ? { warehouse: { $in: mine.map((w) => w._id) } } : {};
  } else if (session.role === "admin") filter = {};
  else return NextResponse.json({ bookings: [] });
  const bookings = await WarehouseBooking.find(filter)
    .populate("warehouse", "name city address capacityKg")
    .populate("farmer", "name city phone")
    .sort({ createdAt: -1 })
    .lean();
  return NextResponse.json({ bookings });
}

// POST /api/bookings — farmer warehouse booking bhejta hai: crop
// (apni listing ya naam), quantity, warehouse aur dates. Booking
// Warehouse Manager portal ke Incoming Bookings mein foran aati hai.
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || session.role !== "farmer") {
    return NextResponse.json({ error: "Sirf Farmer warehouse booking kar sakta hai." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const warehouse = await Warehouse.findById(body.warehouseId).catch(() => null);
  if (!warehouse) return NextResponse.json({ error: "Warehouse choose karein." }, { status: 400 });
  const quantityKg = Number(body.quantityKg);
  if (!quantityKg || quantityKg < 1) return NextResponse.json({ error: "Sahi quantity (kg) likhein." }, { status: 400 });
  let listing = null;
  let crop = String(body.crop || "").trim();
  if (body.listingId) {
    listing = await Listing.findOne({ _id: body.listingId, seller: session.sub }).catch(() => null);
    if (!listing) return NextResponse.json({ error: "Ye crop aapki listings mein nahi mili." }, { status: 400 });
    crop = listing.crop;
    if (quantityKg > listing.quantityKg) {
      return NextResponse.json({ error: `Is crop mein sirf ${listing.quantityKg.toLocaleString()} kg hai.` }, { status: 400 });
    }
  }
  if (!crop) return NextResponse.json({ error: "Crop choose karein ya naam likhein." }, { status: 400 });
  const startDate = String(body.startDate || "");
  const endDate = String(body.endDate || "");
  let days = Number(body.days) || 30;
  if (startDate && endDate) {
    const diff = Math.round((new Date(endDate) - new Date(startDate)) / 86400000);
    if (diff < 0) return NextResponse.json({ error: "End date start date se pehle nahi ho sakti." }, { status: 400 });
    days = Math.max(1, diff);
  }
  const booking = await WarehouseBooking.create({
    listing: listing?._id || null,
    farmer: session.sub,
    warehouse: warehouse._id,
    crop,
    quantityKg,
    days,
    startDate,
    endDate,
    status: "pending",
  });
  const managers = warehouse.manager
    ? [{ _id: warehouse.manager }]
    : await User.find({ role: "warehouse", status: "active" }).select("_id").lean();
  if (managers.length) {
    await Notification.insertMany(
      managers.map((m) => ({
        user: m._id,
        title: "New Warehouse Booking",
        message: `${crop} (${quantityKg.toLocaleString()} kg) ${warehouse.name} mein store karne ki booking aayi hai. Incoming Bookings mein Approve ya Reject karein.`,
        kind: "warehouse",
      }))
    );
  }
  return NextResponse.json({ booking }, { status: 201 });
}

// PATCH /api/bookings — warehouse manager Approve/Reject karta hai.
// Approve par stock warehouse mein add ho jata hai aur crop
// "In Warehouse" ho jati hai (poori quantity store ho to).
export async function PATCH(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || !["warehouse", "admin"].includes(session.role)) {
    return NextResponse.json({ error: "Sirf Warehouse Manager booking ka jawab de sakta hai." }, { status: 403 });
  }
  const { bookingId, action } = await req.json().catch(() => ({}));
  const booking = await WarehouseBooking.findById(bookingId).populate("warehouse", "name capacityKg manager").catch(() => null);
  if (!booking) return NextResponse.json({ error: "Booking nahi mili." }, { status: 404 });
  if (
    session.role === "warehouse" &&
    booking.warehouse?.manager &&
    String(booking.warehouse.manager) !== String(session.sub)
  ) {
    return NextResponse.json({ error: "Ye booking kisi aur warehouse ki hai." }, { status: 403 });
  }
  if (booking.status !== "pending") {
    return NextResponse.json({ error: "Is booking ka jawab pehle diya ja chuka hai." }, { status: 400 });
  }
  if (action === "reject") {
    booking.status = "rejected";
    await booking.save();
    await Notification.create({
      user: booking.farmer,
      title: "Warehouse booking rejected",
      message: `${booking.warehouse?.name || "Warehouse"} aapki ${booking.crop} booking accept nahi kar saka. Koi aur warehouse try karein.`,
      kind: "warehouse",
    });
    return NextResponse.json({ booking });
  }
  if (action !== "approve") return NextResponse.json({ error: "Action approve ya reject hona chahiye." }, { status: 400 });
  const stored = await Stock.find({ warehouse: booking.warehouse._id }).lean();
  const usedKg = stored.reduce((s, x) => s + x.quantityKg, 0);
  if (booking.warehouse.capacityKg - usedKg < booking.quantityKg) {
    return NextResponse.json({ error: "Warehouse mein itni jagah baaki nahi hai." }, { status: 400 });
  }
  booking.status = "approved";
  await booking.save();
  const listing = booking.listing ? await Listing.findById(booking.listing) : null;
  await Stock.create({
    warehouse: booking.warehouse._id,
    listing: listing?._id || null,
    crop: booking.crop,
    quantityKg: booking.quantityKg,
    freshness: listing?.freshness || 95,
    owner: booking.farmer,
  });
  if (listing && ["active", "stored"].includes(listing.status)) {
    if (booking.quantityKg >= listing.quantityKg) {
      listing.status = "stored";
      listing.warehouse = booking.warehouse._id;
    } else {
      listing.quantityKg -= booking.quantityKg;
    }
    await listing.save();
  }
  await Notification.create({
    user: booking.farmer,
    title: "Warehouse booking approved",
    message: `Aapki ${booking.crop} (${booking.quantityKg.toLocaleString()} kg) ${booking.warehouse.name} mein store ho gayi hai.`,
    kind: "warehouse",
  });
  return NextResponse.json({ booking });
}
