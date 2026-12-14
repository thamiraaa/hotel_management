import mongoose from "mongoose";

const staffProfileSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  employeeCode: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 24 },
  department: { type: String, required: true, enum: ["Front Desk", "Housekeeping", "Concierge", "Management", "Maintenance", "Finance"] },
  position: { type: String, required: true, trim: true, maxlength: 80 },
  shift: { type: String, required: true, enum: ["Morning", "Afternoon", "Night"] },
  salary: { type: Number, required: true, min: 0 },
  hireDate: { type: Date, required: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, strict: "throw" });

export const StaffProfile = mongoose.model("StaffProfile", staffProfileSchema);
