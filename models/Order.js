// Order — payment pehle HELD (escrow) rehti hai; loader "Delivered"
// kare to payment farmer ko RELEASE ho jati hai.
// pickupSource: "seller" (farm) ya "warehouse".
import mongoose from "mongoose";

const OrderSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    crop: { type: String, required: true },
    quantityKg: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    source: { type: String, enum: ["buy", "bid", "urgent"], required: true },
    paymentMethod: { type: String, default: "Cash on Delivery" },
    paymentStatus: { type: String, enum: ["held", "released", "refunded"], default: "held" },
    pickupSource: { type: String, default: "seller" },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", default: null },
    pickupName: { type: String, default: "" },
    pickupAddress: { type: String, default: "" },
    deliveryAddress: { type: String, default: "" },
    deliveryName: { type: String, default: "" },
    deliveryCity: { type: String, default: "" },
    deliveryPhone: { type: String, default: "" },
    loader: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    status: {
      type: String,
      enum: ["confirmed", "delivered", "completed", "cancelled"],
      default: "confirmed",
    },
  },
  { timestamps: true }
);

export default mongoose.models.Order || mongoose.model("Order", OrderSchema);
