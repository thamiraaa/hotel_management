import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  targetRole: { type: String, enum: ["Admin", "Staff", "Customer", "All"], default: null },
  title: { type: String, required: true, maxlength: 120 },
  message: { type: String, required: true, maxlength: 1000 },
  category: { type: String, enum: ["info", "success", "warning"], default: "info" },
  isRead: { type: Boolean, default: false },
}, { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" });

notificationSchema.index({ user: 1, createdAt: -1 });
export const Notification = mongoose.model("Notification", notificationSchema);
