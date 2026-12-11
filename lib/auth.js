// Login session helpers — JWT in an httpOnly cookie.
// Passwords bcrypt se hash hote hain (models/User.js dekho).
//
// SECURITY RULES (proper authentication — koi demo/empty login nahi):
//  - JWT_SECRET environment variable se aata hai. Koi fallback secret
//    NAHI hai: secret missing ho to app fail hoga, taake kabhi bhi ek
//    jaana-pehchana default secret production mein na chal jaye.
//  - Admin account code mein hardcoded NAHI hai: wo sirf ADMIN_EMAIL /
//    ADMIN_PASSWORD environment variables se seed hota hai
//    (ensureAdminUser dekho, jo login par chalta hai).
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { timingSafeEqual } from "crypto";

export const SESSION_COOKIE = "agc_session";

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      "JWT_SECRET missing hai — .env.local (local) ya Vercel → Settings → Environment Variables mein ek lambi random string daalo."
    );
  }
  return secret;
}

export function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

export function checkPassword(plain, hash) {
  if (!plain || !hash) return Promise.resolve(false);
  return bcrypt.compare(plain, hash);
}

export function signSession(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, name: user.name },
    jwtSecret(),
    { expiresIn: "7d" }
  );
}

export async function getSessionUser() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    return jwt.verify(token, jwtSecret());
  } catch {
    return null;
  }
}

/**
 * Role-locked guard for API routes: returns the session payload only
 * when the logged-in user's role is EXACTLY one of `roles` — a Farmer
 * session can never pass a Buyer/Loader/Warehouse/Admin check.
 */
export async function requireRole(...roles) {
  const session = await getSessionUser();
  if (!session || !roles.includes(session.role)) return null;
  return session;
}

export function sessionCookie(token) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production",
  };
}

export function clearedSessionCookie() {
  return {
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  };
}

/**
 * Admin seeding — SIRF environment variables se.
 * ADMIN_EMAIL / ADMIN_PASSWORD set hon to:
 *  - us email ka admin account na ho to bana do (bcrypt hash ke saath);
 *  - ho lekin password env se match na kare to password env wala kar do
 *    (taake env badalne se admin login bhi badal jaye);
 *  - us email par koi AUR role ka account ho to use admin NAHI banao —
 *    role-lock todna nahi hai.
 * Env missing ho to kuch nahi hota (koi default admin nahi banta).
 * User model yahan lazily import hota hai taake circular import na ho.
 */
export async function ensureAdminUser() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || !password) return null;
  const { default: User } = await import("@/models/User");
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== "admin") return null;
    if (!(await checkPassword(password, existing.passwordHash))) {
      existing.passwordHash = await hashPassword(password);
      existing.status = "active";
      await existing.save();
    }
    return existing;
  }
  return User.create({
    name: "Admin",
    email,
    passwordHash: await hashPassword(password),
    role: "admin",
    city: "Karachi",
    verified: true,
  });
}

/**
 * Seed / demo-password-reset guard. SEED_ENABLED=true akela KAAFI
 * nahi hai: caller ko ya to logged-in ADMIN session dikhana hoga,
 * ya server-only SEED_SECRET env se match karta "x-seed-secret"
 * header bhejna hoga. Bina in dono ke koi unauthenticated banda
 * demo accounts ka password reset karke response mein naya
 * password nahi le sakta. (Pehli seed ke liye operator Vercel mein
 * SEED_SECRET set karke header ke saath call kare.)
 */
export async function seedAccessAllowed(request) {
  if (process.env.SEED_ENABLED !== "true") return false;
  const secret = process.env.SEED_SECRET || "";
  const given = request?.headers?.get?.("x-seed-secret") || "";
  if (
    secret &&
    given &&
    secret.length === given.length &&
    timingSafeEqual(Buffer.from(secret), Buffer.from(given))
  ) {
    return true;
  }
  const session = await getSessionUser();
  return session?.role === "admin";
}
