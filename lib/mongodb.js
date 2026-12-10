// MongoDB Atlas connection — Mongoose, cached on globalThis.
//
// Vercel par har API route ek serverless function hai: har request par
// naya connection banana Atlas ko thaka deta hai aur "too many
// connections" error deta hai. Is liye connection ko global cache mein
// rakha jata hai — ek hi connection baar baar reuse hota hai, local dev
// mein hot-reload par bhi naya connection nahi banta.
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

// NOTE: yahan module load par throw NAHI karte. Pehle ye file import
// hote hi throw karti thi agar MONGODB_URI missing ho — us se har API
// route (AI Assistant samet) load hi nahi hota tha aur har request
// 500 ho jati thi. Ab error connectDB() ke andar uthta hai, jahan
// route use try/catch se sambhal sakta hai.

let cached = globalThis._agcMongoose;
if (!cached) {
  cached = globalThis._agcMongoose = { conn: null, promise: null };
}

export async function connectDB() {
  // Cache mein para connection agar chup chaap mar chuka ho (Atlas
  // restart, network drop, serverless freeze/thaw) to use reuse NA
  // karo: readyState 1 (connected) ho tab hi purana connection do,
  // warna cache saaf karke fresh connection banao. Warna ek mara hua
  // connection har query ko fail karta rehta hai jabke baqi routes
  // (jo fresh connect karte hain) theek chalte hain — bilkul wahi
  // alamat jo AI route par nazar aayi thi: dashboard par data, AI par
  // "database unreachable".
  if (cached.conn && mongoose.connection.readyState === 1) return cached.conn;
  if (cached.conn) {
    cached.conn = null;
    cached.promise = null;
  }
  if (!MONGODB_URI) {
    throw new Error(
      "MONGODB_URI missing hai — .env.local (local) ya Vercel → Settings → Environment Variables mein Atlas ki connection string daalo."
    );
  }
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGODB_URI, {
        bufferCommands: false,
        // Atlas na mile to 30 second atakne ke bajaye 8 second mein
        // fail ho — taake user ko jawab waqt par mile.
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
      })
      .then((m) => m)
      .catch((err) => {
        // SAB SE AAHM FIX: fail hua promise cache mein NA rakho.
        // Pehle rejected promise hamesha ke liye cache ho jata tha —
        // ek baar connection fail hota to us ke baad HAR request wahi
        // purani error leti rehti, chahe Atlas theek ho jaye. Ab agli
        // request par fresh koshish hoti hai.
        cached.promise = null;
        throw err;
      });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

export default connectDB;
