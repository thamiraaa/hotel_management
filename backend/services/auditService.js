import { ActivityLog } from "../models/ActivityLog.js";

export async function audit(req, action, resource, resourceId = "", details = {}, session = null) {
  const entry = {
    actor: req.user?._id || null,
    action,
    resource,
    resourceId: String(resourceId),
    details,
    ipAddress: req.ip,
  };
  await ActivityLog.create([entry], session ? { session } : {});
}
