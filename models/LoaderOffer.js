// Loader kisi open delivery job par apni rate offer lagata hai;
// buyer saari offers compare karke ek accept karta hai.
import mongoose from "mongoose";

const LoaderOfferSchema = new mongoose.Schema(
  {
    delivery: { type: mongoose.Schema.Types.ObjectId, ref: "Delivery", required: true },
    loader: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ratePerKg: { type: Number, required: true },
    fee: { type: Number, default: 0 },
    note: { type: String, default: "" },
    status: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
  },
  { timestamps: true }
);

export default mongoose.models.LoaderOffer ||
  mongoose.model("LoaderOffer", LoaderOfferSchema);
