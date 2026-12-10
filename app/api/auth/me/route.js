import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import User from "@/models/User";

// GET /api/auth/me — current logged-in user (portals check this on load).
export async function GET() {
  await connectDB();
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ user: null });
  const user = await User.findById(session.sub).select("-passwordHash").lean();
  return NextResponse.json({ user });
}
