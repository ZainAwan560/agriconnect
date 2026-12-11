// Buyer (ya Farmer) ek loader ko chun kar request bhejta hai; loader
// accept/reject karta hai, accept par delivery usi loader ko assign
// ho jati hai. Request checkout order se bhi banti hai (order set)
// aur Transport & Loaders page se seedhi bhi (order null, crop aur
// quantity request par hi likhe hote hain).
import mongoose from "mongoose";

const TransportRequestSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
    delivery: { type: mongoose.Schema.Types.ObjectId, ref: "Delivery", required: true },
    // Request bhejne wala (Buyer ya Farmer) — field ka naam purana
    // "buyer" hi hai taake purana data/API na toote.
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    requesterRole: { type: String, default: "buyer" },
    // Farmer crop Loader ke zariye Warehouse bhej raha ho to
    // destination warehouse aur us ki booking yahan link hoti hai.
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", default: null },
    warehouseBooking: { type: mongoose.Schema.Types.ObjectId, ref: "WarehouseBooking", default: null },
    crop: { type: String, default: "" },
    quantityKg: { type: Number, default: 0 },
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
