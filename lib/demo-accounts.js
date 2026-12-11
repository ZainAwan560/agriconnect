// Demo / starter accounts — sirf seed recovery ke liye.
// Ye 4 emails hi starter/demo accounts hain (gmail style, user ki
// marzi se .pk se badle gaye). Admin is list mein NAHI hai: admin
// hamesha ADMIN_EMAIL / ADMIN_PASSWORD env se banta hai aur
// seed/reset use kabhi nahi chhoota.
//
// Recovery password code mein FIXED nahi hota: har reset par
// server ek naya random password banata hai (ya, agar operator
// ne server-only env DEMO_RESET_PASSWORD set kiya ho, to wahi
// use hota hai) aur use SIRF us reset ki guarded response mein
// ek baar wapas karta hai — bilkul one-time starter password
// ki tarah. Koi jaana-pehchana password source/repo mein nahi
// likha jata, taake source padhne wala demo accounts mein
// login na kar sake.
import { randomBytes } from "crypto";

export const DEMO_ACCOUNTS = [
  { role: "farmer", email: "farmer@gmail.com", legacyEmail: "farmer@agriconnect.pk" },
  { role: "buyer", email: "buyer@gmail.com", legacyEmail: "buyer@agriconnect.pk" },
  { role: "loader", email: "loader@gmail.com", legacyEmail: "loader@agriconnect.pk" },
  { role: "warehouse", email: "warehouse@gmail.com", legacyEmail: "warehouse@agriconnect.pk" },
];

export const DEMO_EMAILS = DEMO_ACCOUNTS.map((a) => a.email);
export const LEGACY_DEMO_EMAILS = DEMO_ACCOUNTS.map((a) => a.legacyEmail);

// Login par demo email pehchanne ke liye: gmail ya purani .pk,
// dono is map se apne account (role + gmail email) par aate hain.
export function demoAccountFor(email) {
  const e = String(email || "").trim().toLowerCase();
  return DEMO_ACCOUNTS.find((a) => a.email === e || a.legacyEmail === e) || null;
}

export function recoveryPassword() {
  const fromEnv = (process.env.DEMO_RESET_PASSWORD || "").trim();
  if (fromEnv) return fromEnv;
  return randomBytes(12).toString("base64url");
}

/**
 * Live database mein purane demo users (@agriconnect.pk) ko gmail
 * par rename karta hai — password, role, listings, sab waisa ka
 * waisa rehta hai, sirf email badalta hai. Idempotent hai: dobara
 * chalane par "already" aata hai, kuch nahi bigadta.
 *  - gmail user pehle se ho (sahi role)  -> already
 *  - sirf .pk user ho, gmail khaali ho   -> renamed
 *  - dono hon (kisi ne gmail register kar liya ho) -> conflict,
 *    kisi ko nahi chhoota (data delete kabhi nahi hota)
 *  - dono na hon                          -> missing
 * User model argument mein aata hai taake ye file model import
 * na kare (circular import se bachne ke liye).
 */
export async function renameDemoUsers(User) {
  const results = [];
  for (const account of DEMO_ACCOUNTS) {
    const [gmailUser, legacyUser] = await Promise.all([
      User.findOne({ email: account.email }),
      User.findOne({ email: account.legacyEmail }),
    ]);
    if (gmailUser && legacyUser) {
      results.push({ role: account.role, email: account.email, status: "conflict" });
    } else if (gmailUser) {
      results.push({
        role: account.role,
        email: account.email,
        status: gmailUser.role === account.role ? "already" : "conflict",
      });
    } else if (legacyUser) {
      if (legacyUser.role !== account.role) {
        results.push({ role: account.role, email: account.email, status: "conflict" });
        continue;
      }
      legacyUser.email = account.email;
      legacyUser.status = "active";
      await legacyUser.save();
      results.push({ role: account.role, email: account.email, status: "renamed" });
    } else {
      results.push({ role: account.role, email: account.email, status: "missing" });
    }
  }
  return results;
}
