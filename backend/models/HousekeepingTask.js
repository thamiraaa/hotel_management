import mongoose from "mongoose";

const housekeepingTaskSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true, index: true },
  assignedStaff: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null, index: true },
  status: { type: String, enum: ["Pending", "In Progress", "Cleaned", "Inspection"], default: "Pending", index: true },
  priority: { type: String, enum: ["Low", "Normal", "High", "Urgent"], default: "Normal" },
  scheduledFor: { type: Date, required: true },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  notes: { type: String, trim: true, maxlength: 1000, default: "" },
}, { timestamps: true, strict: "throw" });

housekeepingTaskSchema.index({ tenantId: 1, status: 1, scheduledFor: 1 });
export const HousekeepingTask = mongoose.model("HousekeepingTask", housekeepingTaskSchema);
