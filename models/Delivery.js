import mongoose from "mongoose";

const DeliverySchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", default: null },
    crop: { type: String, required: true },
    quantityKg: { type: Number, required: true },
    fromCity: { type: String, required: true },
    toCity: { type: String, required: true },
    pickupAddress: { type: String, default: "" },
    deliveryAddress: { type: String, default: "" },
    fee: { type: Number, default: 0 },
    loader: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    currentLocation: { type: String, default: "" },
    status: {
      type: String,
      enum: ["available", "accepted", "picked_up", "on_the_way", "delivered"],
      default: "available",
    },
  },
  { timestamps: true }
);

export default mongoose.models.Delivery || mongoose.model("Delivery", DeliverySchema);
