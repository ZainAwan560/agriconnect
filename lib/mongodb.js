// MongoDB Atlas connection — Mongoose, cached on globalThis.
//
// Vercel par har API route ek serverless function hai: har request par
// naya connection banana Atlas ko thaka deta hai aur "too many
// connections" error deta hai. Is liye connection ko global cache mein
// rakha jata hai — ek hi connection baar baar reuse hota hai, local dev
// mein hot-reload par bhi naya connection nahi banta.
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error(
    "MONGODB_URI missing hai — .env.local (local) ya Vercel → Settings → Environment Variables mein Atlas ki connection string daalo."
  );
}

let cached = globalThis._agcMongoose;
if (!cached) {
  cached = globalThis._agcMongoose = { conn: null, promise: null };
}

export async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGODB_URI, { bufferCommands: false })
      .then((m) => m);
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

export default connectDB;
