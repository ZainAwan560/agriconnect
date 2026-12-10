// Demo / starter accounts — sirf seed recovery ke liye.
// Ye 4 emails hi starter/demo accounts hain. Admin is list mein
// NAHI hai: admin hamesha ADMIN_EMAIL / ADMIN_PASSWORD env se
// banta hai aur seed/reset use kabhi nahi chhoota.
//
// Recovery password code mein FIXED nahi hota: har reset par
// server ek naya random password banata hai (ya, agar operator
// ne server-only env DEMO_RESET_PASSWORD set kiya ho, to wahi
// use hota hai) aur use SIRF us reset ki guarded response mein
// ek baar wapas karta hai — बिल्कुल one-time starter password
// ki tarah. Koi jaana-pehchana password source/repo mein nahi
// likha jata, taake source padhne wala demo accounts mein
// login na kar sake.
import { randomBytes } from "crypto";

export const DEMO_EMAILS = [
  "farmer@agriconnect.pk",
  "buyer@agriconnect.pk",
  "loader@agriconnect.pk",
  "warehouse@agriconnect.pk",
];

export function recoveryPassword() {
  const fromEnv = (process.env.DEMO_RESET_PASSWORD || "").trim();
  if (fromEnv) return fromEnv;
  return randomBytes(12).toString("base64url");
}
