import mongoose from "mongoose";

const ComplaintSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    subject: { type: String, required: true },
    message: { type: String, default: "" },
    status: { type: String, enum: ["open", "resolved"], default: "open" },
    adminReply: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.models.Complaint || mongoose.model("Complaint", ComplaintSchema);
