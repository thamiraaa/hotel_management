import { Notification } from "../models/Notification.js";
import { AppError } from "../utils/errors.js";

export async function listNotifications(req, res) {
  const notifications = await Notification.find({
    tenantId: req.user.tenantId,
    $or: [{ user: req.user._id }, { user: null, targetRole: { $in: [req.user.role, "All"] } }],
  }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ notifications });
}

export async function markNotificationRead(req, res) {
  const notification = await Notification.findOneAndUpdate(
    {
      _id: req.params.id,
      tenantId: req.user.tenantId,
      $or: [{ user: req.user._id }, { user: null, targetRole: { $in: [req.user.role, "All"] } }],
    },
    { $set: { isRead: true } },
    { new: true },
  );
  if (!notification) throw new AppError("Notification not found", 404);
  res.json({ notification });
}
