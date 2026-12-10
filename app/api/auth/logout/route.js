import { NextResponse } from "next/server";
import { clearedSessionCookie } from "@/lib/auth";

// POST /api/auth/logout — session cookie httpOnly hai, is liye logout
// bhi server se hi hota hai (browser ka JS cookie delete nahi kar
// sakta). Cookie clear kar ke response jata hai.
export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(clearedSessionCookie());
  return res;
}
