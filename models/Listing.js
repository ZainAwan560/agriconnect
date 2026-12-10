// Listing — farmer ki crop jo Marketplace mein dikhti hai.
// status: active (for sale) | sold | stored (warehouse) | cancelled
import mongoose from "mongoose";

const ListingSchema = new mongoose.Schema(
  {
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    crop: { type: String, required: true },
    category: { type: String, default: "Others" },
    quantityKg: { type: Number, required: true },
    pricePerKg: { type: Number, required: true },
    city: { type: String, required: true },
    imageUrl: { type: String, default: "" }, // Cloudinary URL ya /images/<crop>.jpg
    freshness: { type: Number, default: 95 }, // 40–100, farmer slider se
    urgent: { type: Boolean, default: false },
    autoAcceptTotal: { type: Number, default: null }, // Urgent Sale auto-accept
    status: {
      type: String,
      enum: ["active", "sold", "stored", "cancelled"],
      default: "active",
    },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", default: null },
  },
  { timestamps: true }
);

export default mongoose.models.Listing || mongoose.model("Listing", ListingSchema);
