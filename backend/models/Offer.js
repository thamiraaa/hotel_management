import mongoose from "mongoose";

const offerSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 500, default: "" },
  discountPercent: { type: Number, required: true, min: 1, max: 90 },
  validFrom: { type: Date, required: true },
  validTo: { type: Date, required: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, strict: "throw" });

offerSchema.index({ tenantId: 1, code: 1 }, { unique: true });
export const Offer = mongoose.model("Offer", offerSchema);
