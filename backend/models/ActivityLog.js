import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  action: { type: String, required: true, maxlength: 100 },
  resource: { type: String, required: true, maxlength: 100 },
  resourceId: { type: String, default: "" },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  ipAddress: { type: String, default: "" },
}, { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" });

activityLogSchema.index({ createdAt: -1 });
export const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);
