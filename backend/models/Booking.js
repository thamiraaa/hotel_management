import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  bookingRef: { type: String, unique: true, required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true, index: true },
  checkIn: { type: Date, required: true },
  checkOut: { type: Date, required: true },
  guests: { type: Number, required: true, min: 1, max: 12 },
  nightlyRate: { type: Number, required: true, min: 0 },
  subtotal: { type: Number, required: true, min: 0 },
  taxAmount: { type: Number, required: true, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  amountPaid: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ["Confirmed", "Checked-In", "Checked-Out", "Cancelled"], default: "Confirmed" },
  specialRequests: { type: String, trim: true, maxlength: 1000, default: "" },
  actualCheckIn: { type: Date, default: null },
  actualCheckOut: { type: Date, default: null },
}, { timestamps: true, strict: "throw" });

bookingSchema.index({ room: 1, checkIn: 1, checkOut: 1, status: 1 });
export const Booking = mongoose.model("Booking", bookingSchema);
