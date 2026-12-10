// Mandi (wholesale market) reference rates — Admin maintain karta hai,
// AI price suggestion aur mandi board inhi live rows se padhte hain.
import mongoose from "mongoose";

const MandiRateSchema = new mongoose.Schema(
  {
    crop: { type: String, required: true },
    city: { type: String, required: true },
    ratePerKg: { type: Number, required: true },
  },
  { timestamps: true }
);

export default mongoose.models.MandiRate || mongoose.model("MandiRate", MandiRateSchema);
