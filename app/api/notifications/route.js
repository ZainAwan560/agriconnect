import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import Notification from "@/models/Notification";

// GET /api/notifications — logged-in user ki apni notifications
// (orders / bids / deliveries / payments routes inhein banate hain).
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const notifications = await Notification.find({ user: session.sub }).sort({ createdAt: -1 }).limit(50).lean();
  const unread = notifications.filter((n) => !n.isRead).length;
  return NextResponse.json({ notifications, unread });
}

// PATCH /api/notifications — saari notifications read mark karein.
export async function PATCH() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Login required." }, { status: 401 });
  await Notification.updateMany({ user: session.sub, isRead: false }, { $set: { isRead: true } });
  return NextResponse.json({ ok: true });
}
