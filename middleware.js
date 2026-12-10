// Dashboard protection — bina login ke koi portal nahi khulta, aur
// har portal SIRF apne role ke session se khulta hai (role-locked):
// Farmer session Buyer/Loader/Warehouse/Admin portal nahi khol sakta.
//
// Session JWT ki signature yahan WebCrypto (HMAC-SHA256) se VERIFY
// hoti hai — sirf payload par trust nahi kiya jata, is liye koi nakli
// cookie bana kar role badal kar portal nahi khol sakta. JWT_SECRET
// env missing ho to har dashboard login par redirect hoga.
import { NextResponse } from "next/server";

const GUARDS = [
  { prefix: "/farmer/dashboard", role: "farmer", login: "/login" },
  { prefix: "/buyer/dashboard", role: "buyer", login: "/login" },
  { prefix: "/loader/dashboard", role: "loader", login: "/login" },
  { prefix: "/warehouse/dashboard", role: "warehouse", login: "/login" },
  { prefix: "/admin/dashboard", role: "admin", login: "/admin/login" },
];

function base64UrlToBytes(part) {
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function verifySession(token) {
  const secret = process.env.JWT_SECRET;
  if (!secret || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToBytes(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1])));
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function middleware(req) {
  const { pathname } = req.nextUrl;
  const guard = GUARDS.find((g) => pathname.startsWith(g.prefix));
  if (!guard) return NextResponse.next();
  const payload = await verifySession(req.cookies.get("agc_session")?.value);
  if (!payload || payload.role !== guard.role)
    return NextResponse.redirect(new URL(guard.login, req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/farmer/:path*", "/buyer/:path*", "/loader/:path*", "/warehouse/:path*", "/admin/:path*"] };
