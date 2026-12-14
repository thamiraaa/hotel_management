import mongoose from "mongoose";

const roomSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", index: true, default: null },
  roomNumber: { type: String, required: true, unique: true, trim: true, maxlength: 20 },
  category: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, trim: true, maxlength: 2000, default: "" },
  nightlyRate: { type: Number, required: true, min: 0.01 },
  maxOccupancy: { type: Number, required: true, min: 1, max: 12 },
  amenities: { type: [String], default: [] },
  imageUrl: { type: String, default: "" },
  imageUrls: { type: [String], default: [] },
  status: { type: String, enum: ["Available", "Occupied", "Cleaning", "Maintenance"], default: "Available" },
  floor: { type: Number, min: 0, max: 100, default: 1 },
  bookingRevision: { type: Number, default: 0, select: false },
}, { timestamps: true, strict: "throw" });

roomSchema.index({ status: 1, nightlyRate: 1, maxOccupancy: 1 });
export const Room = mongoose.model("Room", roomSchema);
