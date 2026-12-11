import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Warehouse from "@/models/Warehouse";
import Stock from "@/models/Stock";
import Notification from "@/models/Notification";
import User from "@/models/User";

// User register karna lazmi hai — populate ke liye (warna
// MissingSchemaError, request 500; /api/listings wala bug).
void User;

function cleanWarehouse(body) {
  const name = String(body.name || "").trim().slice(0, 120);
  const city = String(body.city || "").trim().slice(0, 80);
  const address = String(body.address || "").trim().slice(0, 300);
  const phone = String(body.phone || "").trim().slice(0, 30);
  const capacityKg = Number(body.capacityKg);
  const ratePerKg = body.ratePerKg === undefined || body.ratePerKg === "" ? 0 : Number(body.ratePerKg);
  if (!name) return { error: "Warehouse ka naam likhein." };
  if (!city) return { error: "Warehouse ka city likhein." };
  if (!Number.isFinite(capacityKg) || capacityKg < 1) return { error: "Sahi capacity (kg) likhein." };
  if (!Number.isFinite(ratePerKg) || ratePerKg < 0) return { error: "Sahi storage rate (Rs. per kg) likhein." };
  return { values: { name, city, address, phone, capacityKg, ratePerKg } };
}

// GET /api/warehouses — saare warehouses LIVE database se + unka
// live stock, used/free space aur manager ka naam/phone. Naya
// Warehouse Manager jo warehouse add kare wo Farmer ki Warehouse
// Booking list mein foran dikhta hai. Koi hardcoded list nahi.
export async function GET() {
  await connectDB();
  const [warehouses, stock] = await Promise.all([
    Warehouse.find({}).populate("manager", "name phone city role").sort({ createdAt: 1 }).lean(),
    Stock.find({}).populate("owner", "name").populate("warehouse", "name city").lean(),
  ]);
  const usedByWarehouse = {};
  for (const s of stock) {
    const wid = String(s.warehouse?._id || s.warehouse);
    usedByWarehouse[wid] = (usedByWarehouse[wid] || 0) + (s.quantityKg || 0);
  }
  const enriched = warehouses.map((w) => {
    const usedKg = usedByWarehouse[String(w._id)] || 0;
    return { ...w, usedKg, freeKg: Math.max(0, (w.capacityKg || 0) - usedKg) };
  });
  return NextResponse.json({ warehouses: enriched, stock });
}

// POST /api/warehouses — Warehouse Manager apna warehouse add
// karta hai (naam, city, address, capacity, storage rate, phone).
// Save hote hi warehouse Farmer ki booking list mein live dikhta
// hai aur us par booking usi manager ke Incoming Bookings mein
// aati hai.
export async function POST(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || !["warehouse", "admin"].includes(session.role)) {
    return NextResponse.json({ error: "Sirf Warehouse Manager warehouse add kar sakta hai." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const { values, error } = cleanWarehouse(body);
  if (error) return NextResponse.json({ error }, { status: 400 });
  const warehouse = await Warehouse.create({ ...values, manager: session.sub });
  // Farmers ko khabar: naya warehouse booking ke liye available hai.
  const farmers = await User.find({ role: "farmer", status: "active" }).select("_id").lean();
  if (farmers.length) {
    await Notification.insertMany(
      farmers.map((f) => ({
        user: f._id,
        title: "New Warehouse Available",
        message: `${values.name} (${values.city}) ab booking ke liye available hai — capacity ${values.capacityKg.toLocaleString()} kg${values.ratePerKg ? `, rate Rs. ${values.ratePerKg}/kg` : ""}. Warehouse Booking mein book karein.`,
        kind: "warehouse",
      }))
    ).catch(() => {});
  }
  return NextResponse.json(
    { warehouse, message: "Warehouse add ho gaya — Farmer ki Warehouse Booking list mein live dikh raha hai." },
    { status: 201 }
  );
}

// PATCH /api/warehouses — manager apne warehouse ki details edit
// karta hai (naam, city, address, capacity, rate, phone). Sirf
// apna warehouse — doosre manager ka nahi.
export async function PATCH(req) {
  await connectDB();
  const session = await getSessionUser();
  if (!session || !["warehouse", "admin"].includes(session.role)) {
    return NextResponse.json({ error: "Sirf Warehouse Manager warehouse edit kar sakta hai." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const warehouse = await Warehouse.findById(body.warehouseId).catch(() => null);
  if (!warehouse) return NextResponse.json({ error: "Warehouse nahi mila." }, { status: 404 });
  if (session.role === "warehouse" && String(warehouse.manager || "") !== String(session.sub)) {
    return NextResponse.json({ error: "Ye warehouse aapka nahi hai." }, { status: 403 });
  }
  const { values, error } = cleanWarehouse({ ...warehouse.toObject(), ...body });
  if (error) return NextResponse.json({ error }, { status: 400 });
  const stored = await Stock.find({ warehouse: warehouse._id }).select("quantityKg").lean();
  const usedKg = stored.reduce((s, x) => s + (x.quantityKg || 0), 0);
  if (values.capacityKg < usedKg) {
    return NextResponse.json(
      { error: `Capacity stored stock (${usedKg.toLocaleString()} kg) se kam nahi ho sakti.` },
      { status: 400 }
    );
  }
  Object.assign(warehouse, values);
  await warehouse.save();
  return NextResponse.json({ warehouse, message: "Warehouse update ho gaya." });
}
