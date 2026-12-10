import mongoose from "mongoose";

const WarehouseBookingSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true },
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", required: true },
    crop: { type: String, required: true },
    quantityKg: { type: Number, required: true },
    days: { type: Number, default: 30 },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  },
  { timestamps: true }
);

export default mongoose.models.WarehouseBooking ||
  mongoose.model("WarehouseBooking", WarehouseBookingSchema);
