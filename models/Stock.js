import mongoose from "mongoose";

const StockSchema = new mongoose.Schema(
  {
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", required: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", default: null },
    crop: { type: String, required: true },
    quantityKg: { type: Number, required: true },
    freshness: { type: Number, default: 95 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export default mongoose.models.Stock || mongoose.model("Stock", StockSchema);
