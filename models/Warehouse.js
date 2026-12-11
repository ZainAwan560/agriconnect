import mongoose from "mongoose";

const WarehouseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, default: "" },
    capacityKg: { type: Number, required: true },
    // Storage rate (Rs. per kg) — Warehouse Manager apna rate khud
    // set karta hai; Farmer ko booking list mein dikhta hai.
    ratePerKg: { type: Number, default: 0 },
    phone: { type: String, default: "" },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export default mongoose.models.Warehouse || mongoose.model("Warehouse", WarehouseSchema);
