import mongoose from "mongoose";

const DeliveryProofSchema = new mongoose.Schema(
  {
    delivery: { type: mongoose.Schema.Types.ObjectId, ref: "Delivery", required: true },
    loader: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    receiverName: { type: String, required: true },
    signature: { type: String, default: "" },
    note: { type: String, default: "" },
    photoUrl: { type: String, default: "" }, // Cloudinary URL
  },
  { timestamps: true }
);

export default mongoose.models.DeliveryProof ||
  mongoose.model("DeliveryProof", DeliveryProofSchema);
