import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Message from "@/models/Message";
import Order from "@/models/Order";
import Bid from "@/models/Bid";
import Listing from "@/models/Listing";
import Delivery from "@/models/Delivery";
import WarehouseBooking from "@/models/WarehouseBooking";
import TransportRequest from "@/models/TransportRequest";
import Warehouse from "@/models/Warehouse";
import Notification from "@/models/Notification";
import User from "@/models/User";

void Listing;
void Warehouse;

// Connected-role chat: jin logon se connection bana hai (order, bid,
// delivery job, warehouse booking ya pehle ki chat) wahi contacts
// mein aate hain — Buyer↔Farmer, Buyer/Farmer↔Loader,
// Farmer↔Warehouse Manager.
async function connectedContactIds(session) {
  const me = String(session.sub);
  const ids = new Set();
  const add = (id) => {
    if (id && String(id) !== me) ids.add(String(id));
  };
  const [orders, messages, bookings] = await Promise.all([
    Order.find({ $or: [{ buyer: me }, { seller: me }] }).select("buyer seller warehouse pickupSource pickupName").lean(),
    Message.find({ $or: [{ sender: me }, { receiver: me }] }).select("sender receiver").lean(),
    WarehouseBooking.find(session.role === "farmer" ? { farmer: me } : {}).select("farmer warehouse").lean(),
  ]);
  orders.forEach((o) => { add(o.buyer); add(o.seller); });
  messages.forEach((m) => { add(m.sender); add(m.receiver); });
  if (session.role === "buyer") {
    const bids = await Bid.find({ buyer: me }).populate("listing", "seller").lean();
    bids.forEach((b) => add(b.listing?.seller));
  }
  if (session.role === "farmer") {
    const myListings = await Listing.find({ seller: me }).select("_id").lean();
    const bids = await Bid.find({ listing: { $in: myListings.map((l) => l._id) } }).select("buyer").lean();
    bids.forEach((b) => add(b.buyer));
    const warehouseIds = [...new Set(bookings.map((b) => String(b.warehouse)))];
    if (warehouseIds.length) {
      const warehouses = await Warehouse.find({ _id: { $in: warehouseIds } }).select("manager").lean();
      const managers = warehouses.map((w) => w.manager).filter(Boolean);
      if (managers.length) managers.forEach(add);
      else {
        const all = await User.find({ role: "warehouse", status: "active" }).select("_id").lean();
        all.forEach((u) => add(u._id));
      }
    }
  }
  if (session.role === "warehouse") {
    bookings.forEach((b) => add(b.farmer));
  }
  // Loader connection: jis delivery par loader assign/accept hai,
  // us order ke buyer + farmer se chat; buyer/farmer ko apne order
  // ke loader se chat.
  // Loader request connection: jis loader ko request bheji, us se
  // chat; loader ko request bhejne wale (Buyer/Farmer) se chat.
  // Warehouse destination wali request par Loader/Farmer ka
  // Warehouse Manager se bhi chat connection banta hai.
  const requests = await TransportRequest.find({ $or: [{ buyer: me }, { loader: me }] })
    .select("buyer loader warehouse")
    .lean()
    .catch(() => []);
  requests.forEach((r) => { add(r.buyer); add(r.loader); });
  const requestWarehouseIds = [...new Set(requests.map((r) => r.warehouse).filter(Boolean).map(String))];
  if (requestWarehouseIds.length) {
    const whs = await Warehouse.find({ _id: { $in: requestWarehouseIds } }).select("manager").lean().catch(() => []);
    whs.forEach((w) => add(w.manager));
  }
  if (session.role === "warehouse") {
    const myWh = await Warehouse.find({ manager: me }).select("_id").lean().catch(() => []);
    const myWhIds = myWh.map((w) => w._id);
    if (myWhIds.length) {
      const whRequests = await TransportRequest.find({ warehouse: { $in: myWhIds } })
        .select("buyer loader")
        .lean()
        .catch(() => []);
      whRequests.forEach((r) => { add(r.buyer); add(r.loader); });
      // Buyer ne warehouse stock se crop khareedi ho to Buyer se chat.
      const whOrders = await Order.find({ warehouse: { $in: myWhIds } }).select("buyer seller").lean().catch(() => []);
      whOrders.forEach((o) => { add(o.buyer); add(o.seller); });
    }
  }
  // Buyer/Farmer: order warehouse se pickup ho to us warehouse ke
  // manager se chat connection.
  const orderWarehouseIds = [...new Set(orders.map((o) => o.warehouse).filter(Boolean).map(String))];
  if (orderWarehouseIds.length) {
    const whs = await Warehouse.find({ _id: { $in: orderWarehouseIds } }).select("manager").lean().catch(() => []);
    whs.forEach((w) => add(w.manager));
  }
  const orderIds = orders.map((o) => o._id);
  const deliveries = await Delivery.find({
    $or: [{ loader: me }, ...(orderIds.length ? [{ order: { $in: orderIds } }] : [])],
  }).select("loader order").lean();
  deliveries.forEach((d) => add(d.loader));
  if (session.role === "loader" && deliveries.length) {
    const linked = await Order.find({ _id: { $in: deliveries.map((d) => d.order).filter(Boolean) } })
      .select("buyer seller").lean();
    linked.forEach((o) => { add(o.buyer); add(o.seller); });
  }
  return [...ids];
}

// GET /api/messages — mere contacts + saari chat history (live DB).
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  const contactIds = await connectedContactIds(session);
  const [contacts, messages] = await Promise.all([
    User.find({ _id: { $in: contactIds } }).select("name role city").lean(),
    Message.find({ $or: [{ sender: session.sub }, { receiver: session.sub }] })
      .sort({ createdAt: 1 })
      .lean(),
  ]);
  return NextResponse.json({ contacts, messages, me: session.sub });
}

// POST /api/messages — message bhejo; doosre portal mein foran
// dikhta hai (ChatPanel poll karta hai) + notification bhi jati hai.
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const receiverId = String(body.receiverId || "");
  const text = String(body.body || "").trim().slice(0, 2000);
  if (!receiverId || receiverId === String(session.sub)) {
    return NextResponse.json({ error: "Chat ke liye sahi banda choose karein." }, { status: 400 });
  }
  if (!text) return NextResponse.json({ error: "Message likhein." }, { status: 400 });
  const receiver = await User.findById(receiverId).select("name role").lean().catch(() => null);
  if (!receiver) return NextResponse.json({ error: "Ye user nahi mila." }, { status: 404 });
  // Connection check: pehle se connected ho, ya listing page se
  // buyer kisi farmer ko pehla message bhej raha ho (listingId ke
  // saath) — dono surat mein chat banti hai.
  const contactIds = await connectedContactIds(session);
  let allowed = contactIds.includes(receiverId);
  if (!allowed && body.listingId && session.role === "buyer") {
    const listing = await Listing.findById(body.listingId).select("seller").lean().catch(() => null);
    allowed = Boolean(listing && String(listing.seller) === receiverId);
  }
  if (!allowed) {
    return NextResponse.json(
      { error: "Chat sirf connected logon se hoti hai — pehle order, bid, delivery ya booking se connection banayein." },
      { status: 403 }
    );
  }
  const message = await Message.create({
    sender: session.sub,
    receiver: receiverId,
    order: body.orderId || null,
    body: text,
  });
  await Notification.create({
    user: receiverId,
    title: `New message from ${session.name || "AgriConnect user"}`,
    message: text.slice(0, 140),
    kind: "info",
  });
  return NextResponse.json({ message }, { status: 201 });
}
