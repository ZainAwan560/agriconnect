// Server-safe formatting helpers — NO "use client" here.
// Pehle fmt / listingSku components/CropCard.js mein thay, jo ek
// "use client" file hai. Server components (homepage app/page.js,
// MandiBoard, marketplace/[id]) jab wahan se fmt import karte thay
// to Next.js runtime error deta tha:
//   "Attempted to call fmt() from the server but fmt is on the client."
// Is liye ye helpers ab is plain module mein hain — server aur
// client dono yahan se import kar sakte hain.
export const fmt = (n) => `Rs. ${Number(n || 0).toLocaleString("en-PK")}`;
export function listingSku(l) {
  return `AGC-${(l.category || "OTH").slice(0, 3).toUpperCase()}-${String(l._id).slice(-6).toUpperCase()}`;
}
