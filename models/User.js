// User — teeno portals + Admin isi ek collection se chalte hain.
// role: admin | farmer | buyer | loader | warehouse
// Loader ke vehicle/rate fields Loader portal se set hote hain.
import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["admin", "farmer", "buyer", "loader", "warehouse"],
      required: true,
    },
    phone: { type: String, default: "" },
    city: { type: String, default: "" },
    address: { type: String, default: "" },
    vehicleType: { type: String, default: "" },
    vehicleCapacityKg: { type: Number, default: 0 },
    ratePerKg: { type: Number, default: 0 },
    // Loader ke service areas (sheher / ilaqay jahan wo kaam karta
    // hai) — Loader portal se set hota hai, Buyer/Farmer ko dikhta hai.
    serviceAreas: { type: String, default: "" },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    verified: { type: Boolean, default: false },
    rating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", UserSchema);
