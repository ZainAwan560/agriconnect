// Direct chat — chaaron portals (Farmer, Buyer, Loader, Warehouse
// Manager) ke darmiyan WhatsApp-style conversation. Ek pair ka EK
// hi thread hota hai: messages sender/receiver ke saath save hote
// hain aur dono taraf wahi rows dikhti hain, is liye message ek
// portal se jaye to doosre mein usi thread mein aata hai aur reply
// wapas usi thread mein — duplicate thread kabhi nahi banta.
import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
    body: { type: String, required: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Thread load + unread count tez rahe, chahe history kitni bhi bari ho.
MessageSchema.index({ sender: 1, receiver: 1, createdAt: 1 });
MessageSchema.index({ receiver: 1, isRead: 1, createdAt: 1 });

export default mongoose.models.Message || mongoose.model("Message", MessageSchema);
