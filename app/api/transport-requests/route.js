import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import TransportRequest from "@/models/TransportRequest";
import Delivery from "@/models/Delivery";
import Notification from "@/models/Notification";
import User from "@/models/User";
import Order from "@/models/Order";
import Warehouse from "@/models/Warehouse";
import WarehouseBooking from "@/models/WarehouseBooking";

// Populate ke liye models register karna lazmi hai.
void User;
void Order;
void Warehouse;
void WarehouseBooking;

// Loader requests — poora flow ek jagah:
//  • Buyer/Farmer Transport & Loaders (ya Loaders) list se kisi
//    loader ko chun kar request bhejta hai (crop, quantity, pickup,
//    delivery). Checkout par loader choose karne se bhi yahi
//    request banti hai (lib/createOrder).
//  • Request usi Loader ke portal (Transport Requests) mein aati
//    hai — Accept par delivery job usi loader ko assign ho jati
//    hai, Reject par job baaki loaders ke Open Jobs mein khul
//    jati hai taake crop atak na jaye.
//  • Buyer/Farmer apni requests ka status (Waiting / Accepted /
//    Rejected) apne portal mein dekhta hai.

async function populated(filter) {
  return TransportRequest.find(filter)
    .populate("loader", "name phone city vehicleType ratePerKg")
    .populate("buyer", "name phone city")
    .populate("delivery", "crop quantityKg fromCity toCity pickupAddress deliveryAddress status currentLocation fee")
    .populate("order", "crop quantityKg totalAmount status")
    .populate("warehouse", "name city address manager")
    .sort({ createdAt: -1 })
    .lean();
}

// GET /api/transport-requests — loader: mere paas aayi requests;
// buyer/farmer: meri bheji hui requests; admin: saari.
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  let filter = null;
  if (session.role === "loader") filter = { loader: session.sub };
  else if (["buyer", "farmer"].includes(session.role)) filter = { buyer: session.sub };
  else if (session.role === "admin") filter = {};
  else return NextResponse.json({ requests: [] });
  const requests = await populated(filter);
  return NextResponse.json({ requests });
}

// POST /api/transport-requests — Buyer/Farmer chune hue loader ko
// seedhi request bhejta hai. Delivery job + request + loader ko
// notification, teeno ek saath bante hain.
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || !["buyer", "farmer"].includes(session.role)) {
    return NextResponse.json({ error: "Sirf Buyer ya Farmer loader ko request bhej sakta hai." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const loader = await User.findOne({ _id: body.loaderId, role: "loader", status: "active" })
    .select("name ratePerKg vehicleCapacityKg")
    .lean()
    .catch(() => null);
  if (!loader) return NextResponse.json({ error: "Loader choose karein — ye loader available nahi hai." }, { status: 400 });

  const crop = String(body.crop || "").trim().slice(0, 80);
  const quantityKg = Number(body.quantityKg);
  const fromCity = String(body.fromCity || body.pickupCity || "").trim().slice(0, 80);
  const toCity = String(body.toCity || body.deliveryCity || "").trim().slice(0, 80);
  const pickupAddress = String(body.pickupAddress || "").trim().slice(0, 300);
  const deliveryAddress = String(body.deliveryAddress || "").trim().slice(0, 300);
  if (!crop) return NextResponse.json({ error: "Crop ka naam likhein." }, { status: 400 });
  if (!quantityKg || quantityKg < 1) return NextResponse.json({ error: "Sahi quantity (kg) likhein." }, { status: 400 });
  if (!fromCity && !pickupAddress) return NextResponse.json({ error: "Pickup city/address likhein — loader crop kahan se uthaye ga?" }, { status: 400 });
  if (!toCity && !deliveryAddress) return NextResponse.json({ error: "Delivery city/address likhein — crop kahan pohanchana hai?" }, { status: 400 });

  const ratePerKg = loader.ratePerKg || 0;
  const fee = ratePerKg * quantityKg;
  const job = await Delivery.create({
    order: null,
    listing: null,
    crop,
    quantityKg,
    fromCity: fromCity || pickupAddress,
    toCity: toCity || deliveryAddress,
    pickupAddress: pickupAddress || fromCity,
    deliveryAddress: deliveryAddress || toCity,
    fee,
    loader: loader._id,
    status: "available",
  });
  const request = await TransportRequest.create({
    order: null,
    delivery: job._id,
    buyer: session.sub,
    requesterRole: session.role,
    loader: loader._id,
    crop,
    quantityKg,
    ratePerKg,
    fee,
    pickupAddress: job.pickupAddress,
    deliveryAddress: job.deliveryAddress,
    status: "pending",
  });
  await Notification.create({
    user: loader._id,
    title: "New Transport Request",
    message: `${session.name || "AgriConnect user"} ne aapko loader request bheji hai: ${crop} (${quantityKg.toLocaleString()} kg) ${job.pickupAddress} se ${job.deliveryAddress} tak${fee ? `, fee Rs. ${fee.toLocaleString()}` : ""}. Loader portal ke Transport Requests mein Accept ya Reject karein.`,
    kind: "transport",
  });
  const [full] = await populated({ _id: request._id });
  return NextResponse.json(
    { request: full || request, delivery: job, message: `Request ${loader.name} ko bhej di gayi — Loader portal mein pohanch gayi hai. Accept hote hi yahan status badal jayega.` },
    { status: 201 }
  );
}

// PATCH /api/transport-requests — Loader Accept/Reject karta hai.
export async function PATCH(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || session.role !== "loader") {
    return NextResponse.json({ error: "Sirf Loader request ka jawab de sakta hai." }, { status: 403 });
  }
  const { requestId, action } = await req.json().catch(() => ({}));
  const request = await TransportRequest.findById(requestId).catch(() => null);
  if (!request) return NextResponse.json({ error: "Request nahi mili." }, { status: 404 });
  if (String(request.loader) !== String(session.sub)) {
    return NextResponse.json({ error: "Ye request kisi aur loader ko bheji gayi thi." }, { status: 403 });
  }
  if (request.status !== "pending") {
    return NextResponse.json({ error: "Is request ka jawab pehle diya ja chuka hai." }, { status: 400 });
  }
  if (!["accept", "reject"].includes(action)) {
    return NextResponse.json({ error: "Action accept ya reject hona chahiye." }, { status: 400 });
  }
  const job = await Delivery.findById(request.delivery);
  const label = `${request.crop || job?.crop || "Crop"} (${Number(request.quantityKg || job?.quantityKg || 0).toLocaleString()} kg)`;

  if (action === "accept") {
    request.status = "accepted";
    await request.save();
    if (job && job.status === "available") {
      job.loader = session.sub;
      job.status = "accepted";
      if (!job.fee && request.fee) job.fee = request.fee;
      await job.save();
    }
    await Notification.create({
      user: request.buyer,
      title: "Loader ne request accept kar li",
      message: `${session.name || "Loader"} ne ${label} ki transport request accept kar li hai. Delivery Tracking mein status dekhein.`,
      kind: "transport",
      order: request.order || null,
    });
    return NextResponse.json({ request, message: "Request accept ho gayi — job aapki My Deliveries mein hai." });
  }

  // Reject: request band, lekin delivery job baaki loaders ke
  // Open Jobs mein khul jati hai taake crop atak na jaye.
  request.status = "rejected";
  await request.save();
  if (job && job.status === "available" && String(job.loader || "") === String(session.sub)) {
    job.loader = null;
    await job.save();
    const others = await User.find({ role: "loader", status: "active", _id: { $ne: session.sub } }).select("_id").lean();
    if (others.length) {
      await Notification.insertMany(
        others.map((l) => ({
          user: l._id,
          title: "New Delivery Job",
          message: `${label} — pickup ${job.pickupAddress || job.fromCity}, deliver ${job.deliveryAddress || job.toCity}. Open Jobs mein Accept karein.`,
          kind: "transport",
          order: request.order || null,
        }))
      ).catch(() => {});
    }
  }
  await Notification.create({
    user: request.buyer,
    title: "Loader ne request reject kar di",
    message: `${session.name || "Loader"} ${label} ki request accept nahi kar saka. Job baaki loaders ko bhej di gayi hai — ya Transport & Loaders se koi aur loader choose karein.`,
    kind: "transport",
    order: request.order || null,
  });
  return NextResponse.json({ request, message: "Request reject kar di gayi — job baaki loaders ke Open Jobs mein khul gayi hai." });
}
