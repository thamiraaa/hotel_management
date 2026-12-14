import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  method: { type: String, enum: ["Cash", "Bank Transfer", "Credit Card", "Debit Card", "Online Wallet"], required: true },
  status: { type: String, enum: ["Pending", "Completed", "Refunded"], default: "Completed" },
  note: { type: String, trim: true, maxlength: 500, default: "" },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true, strict: "throw" });

export const Payment = mongoose.model("Payment", paymentSchema);
