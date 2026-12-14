import mongoose from "mongoose";

const contactMessageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, trim: true, maxlength: 30, default: "" },
  subject: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ["New", "Contacted", "Closed"], default: "New" },
}, { timestamps: true, strict: "throw" });

contactMessageSchema.index({ status: 1, createdAt: -1 });
export const ContactMessage = mongoose.model("ContactMessage", contactMessageSchema);
