// Buyer ek loader ko chun kar request bhejta hai; loader accept/reject
// karta hai, accept par delivery usi loader ko assign ho jati hai.
import mongoose from "mongoose";

const TransportRequestSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    delivery: { type: mongoose.Schema.Types.ObjectId, ref: "Delivery", required: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    loader: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ratePerKg: { type: Number, default: 0 },
    fee: { type: Number, default: 0 },
    pickupAddress: { type: String, default: "" },
    deliveryAddress: { type: String, default: "" },
    status: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
  },
  { timestamps: true }
);

export default mongoose.models.TransportRequest ||
  mongoose.model("TransportRequest", TransportRequestSchema);
