import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  invoiceNumber: { type: String, unique: true, required: true },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", unique: true, required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  subtotal: { type: Number, required: true, min: 0 },
  taxRate: { type: Number, required: true, default: 12, min: 0 },
  taxAmount: { type: Number, required: true, min: 0 },
  discountAmount: { type: Number, default: 0, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  amountPaid: { type: Number, default: 0, min: 0 },
  balanceDue: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["Unpaid", "Partial", "Paid", "Refunded"], default: "Unpaid" },
  dueDate: { type: Date, required: true },
}, { timestamps: true, strict: "throw" });

export const Invoice = mongoose.model("Invoice", invoiceSchema);
