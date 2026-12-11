import { NextResponse } from "next/server";
import mongoose from "mongoose";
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

// WhatsApp-style proper conversation system — chaaron portals
// (Farmer, Buyer, Loader, Warehouse Manager) ke darmiyan har pair
// chat kar sakta hai: Farmer↔Buyer, Farmer↔Loader,
// Farmer↔Warehouse, Buyer↔Loader, Buyer↔Warehouse,
// Loader↔Warehouse.
//
// Thread ka usool: ek pair = EK hi thread. Messages Message
// collection mein sender/receiver ke saath save hote hain; dono
// taraf GET wahi rows laata hai (sender=me OR receiver=me), is
// liye jo message ek portal se gaya wo doosre portal mein usi
// thread mein dikhta hai, reply wapas usi thread mein aata hai —
// duplicate thread kabhi nahi banta, chahe chat kahin se bhi
// shuru hui ho (order, booking, job, people list ya Messages page).
//
// Conversation list: jin se connection hai (order / bid / delivery
// job / transport request / warehouse booking) ya pehle chat ho
// chuki hai, wo contacts mein aate hain — last message, time aur
// unread count ke saath. "people" mein chaaron roles ke saare
// active users hote hain taake koi bhi kisi ko bhi pehla message
// bhej sake (masalan Loader seedha Farmer ko, Buyer Warehouse ko).
const CHAT_ROLES = ["farmer", "buyer", "loader", "warehouse"];

async function connectedContactIds(session) {
  const me = String(session.sub);
  const ids = new Set();
  const add = (id) => {
    if (id && String(id) !== me) ids.add(String(id));
  };
  const [orders, messages] = await Promise.all([
    Order.find({ $or: [{ buyer: me }, { seller: me }] }).select("buyer seller warehouse").lean(),
    Message.find({ $or: [{ sender: me }, { receiver: me }] }).select("sender receiver").lean(),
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
    // Meri warehouse bookings ke managers.
    const bookings = await WarehouseBooking.find({ farmer: me }).select("warehouse").lean();
    const warehouseIds = [...new Set(bookings.map((b) => String(b.warehouse)))];
    if (warehouseIds.length) {
      const warehouses = await Warehouse.find({ _id: { $in: warehouseIds } }).select("manager").lean();
      warehouses.forEach((w) => add(w.manager));
    }
  }
  if (session.role === "warehouse") {
    // Sirf MERI warehouses ki bookings wale farmers — saari
    // bookings ke farmers nahi.
    const myWh = await Warehouse.find({ manager: me }).select("_id").lean();
    const myWhIds = myWh.map((w) => w._id);
    if (myWhIds.length) {
      const [bookings, whRequests, whOrders] = await Promise.all([
        WarehouseBooking.find({ warehouse: { $in: myWhIds } }).select("farmer").lean().catch(() => []),
        TransportRequest.find({ warehouse: { $in: myWhIds } }).select("buyer loader").lean().catch(() => []),
        Order.find({ warehouse: { $in: myWhIds } }).select("buyer seller").lean().catch(() => []),
      ]);
      bookings.forEach((b) => add(b.farmer));
      whRequests.forEach((r) => { add(r.buyer); add(r.loader); });
      whOrders.forEach((o) => { add(o.buyer); add(o.seller); });
    }
  }
  // Transport requests: jis loader ko request bheji / jis ne bheji,
  // aur destination warehouse ka manager (Loader↔Warehouse bhi).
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
  // Order warehouse se pickup ho to Buyer/Farmer ka us manager se chat.
  const orderWarehouseIds = [...new Set(orders.map((o) => o.warehouse).filter(Boolean).map(String))];
  if (orderWarehouseIds.length) {
    const whs = await Warehouse.find({ _id: { $in: orderWarehouseIds } }).select("manager").lean().catch(() => []);
    whs.forEach((w) => add(w.manager));
  }
  // Delivery jobs: Buyer/Farmer ko apne order ke loader se, Loader
  // ko us order ke buyer + farmer se chat.
  const orderIds = orders.map((o) => o._id);
  const deliveries = await Delivery.find({
    $or: [{ loader: me }, ...(orderIds.length ? [{ order: { $in: orderIds } }] : [])],
  }).select("loader order").lean();
  deliveries.forEach((d) => add(d.loader));
  if (session.role === "loader" && deliveries.length) {
    const linked = await Order.find({ _id: { $in: deliveries.map((d) => d.order).filter(Boolean) } })
      .select("buyer seller warehouse").lean();
    linked.forEach((o) => { add(o.buyer); add(o.seller); });
    const linkedWhIds = [...new Set(linked.map((o) => o.warehouse).filter(Boolean).map(String))];
    if (linkedWhIds.length) {
      const whs = await Warehouse.find({ _id: { $in: linkedWhIds } }).select("manager").lean().catch(() => []);
      whs.forEach((w) => add(w.manager));
    }
  }
  return [...ids];
}

// GET /api/messages — conversation list (last message + time +
// unread badge ke saath), saari chat history, aur new-chat ke liye
// people list. ChatPanel isay poll karta hai, is liye doosre
// portal se aaya message bina reload dikh jata hai.
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  const me = String(session.sub);
  const [contactIds, messages, people] = await Promise.all([
    connectedContactIds(session),
    Message.find({ $or: [{ sender: me }, { receiver: me }] }).sort({ createdAt: 1 }).lean(),
    User.find({ role: { $in: CHAT_ROLES }, status: "active", _id: { $ne: me } })
      .select("name role city verified rating")
      .sort({ name: 1 })
      .limit(300)
      .lean(),
  ]);
  // Har contact ka last message + unread count — WhatsApp wali
  // conversation list isi se banti hai.
  const summary = new Map();
  for (const m of messages) {
    const other = String(m.sender) === me ? String(m.receiver) : String(m.sender);
    const cur = summary.get(other) || { unreadCount: 0, lastMessage: null };
    if (String(m.receiver) === me && !m.isRead) cur.unreadCount += 1;
    cur.lastMessage = {
      body: m.body,
      createdAt: m.createdAt,
      mine: String(m.sender) === me,
      isRead: Boolean(m.isRead),
    };
    summary.set(other, cur);
  }
  const allIds = [...new Set([...contactIds, ...summary.keys()])];
  const users = await User.find({ _id: { $in: allIds } }).select("name role city verified rating").lean();
  const contacts = users
    .map((u) => {
      const s = summary.get(String(u._id));
      return {
        ...u,
        unreadCount: s?.unreadCount || 0,
        lastMessage: s?.lastMessage || null,
        lastAt: s?.lastMessage?.createdAt || null,
      };
    })
    .sort((a, b) => {
      const ta = a.lastAt ? new Date(a.lastAt).getTime() : 0;
      const tb = b.lastAt ? new Date(b.lastAt).getTime() : 0;
      if (tb !== ta) return tb - ta;
      return String(a.name).localeCompare(String(b.name));
    });
  const totalUnread = contacts.reduce((sum, c) => sum + c.unreadCount, 0);
  return NextResponse.json({ contacts, people, messages, me, totalUnread });
}

// POST /api/messages — message bhejo. Chaaron portals ke koi bhi
// do users (alag alag bande) chat kar sakte hain: pehla message
// kahin se bhi aaye — order, booking, job, people list — thread
// wahi ek rehta hai aur reply usi mein wapas aata hai.
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  if (!CHAT_ROLES.includes(session.role)) {
    return NextResponse.json({ error: "Chat sirf Farmer, Buyer, Loader aur Warehouse portals mein hai." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const receiverId = String(body.receiverId || "");
  const text = String(body.body || "").trim().slice(0, 2000);
  if (!receiverId || receiverId === String(session.sub) || !mongoose.isValidObjectId(receiverId)) {
    return NextResponse.json({ error: "Chat ke liye sahi banda choose karein." }, { status: 400 });
  }
  if (!text) return NextResponse.json({ error: "Message likhein." }, { status: 400 });
  const receiver = await User.findById(receiverId).select("name role status").lean().catch(() => null);
  if (!receiver || !CHAT_ROLES.includes(receiver.role) || receiver.status !== "active") {
    return NextResponse.json({ error: "Ye user chat ke liye available nahi hai." }, { status: 404 });
  }
  const orderId = body.orderId && mongoose.isValidObjectId(String(body.orderId)) ? body.orderId : null;
  const message = await Message.create({
    sender: session.sub,
    receiver: receiverId,
    order: orderId,
    body: text,
    isRead: false,
  });
  // Notification best-effort hai — fail ho jaye to bhi message
  // save ho chuka hota hai, chat kabhi nahi rukti.
  await Notification.create({
    user: receiverId,
    title: `New message from ${session.name || "AgriConnect user"}`,
    message: text.slice(0, 140),
    kind: "chat",
  }).catch(() => {});
  return NextResponse.json({ message }, { status: 201 });
}

// PATCH /api/messages — thread khulne par us bande ke saare unread
// messages read mark karo (unread badge khatam, sender ko ✓✓ blue).
export async function PATCH(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login lazmi hai." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const contactId = String(body.contactId || "");
  if (!contactId || !mongoose.isValidObjectId(contactId)) {
    return NextResponse.json({ error: "Sahi chat choose karein." }, { status: 400 });
  }
  const result = await Message.updateMany(
    { sender: contactId, receiver: session.sub, isRead: false },
    { $set: { isRead: true } }
  );
  const totalUnread = await Message.countDocuments({ receiver: session.sub, isRead: false });
  return NextResponse.json({ ok: true, marked: result.modifiedCount || 0, totalUnread });
}
