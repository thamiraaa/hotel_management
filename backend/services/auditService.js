import { config } from "../config.js";
import { ActivityLog } from "../models/ActivityLog.js";
import { logger } from "../utils/logger.js";

// WAPT B.9: record security-relevant events in both MongoDB ActivityLog and Winston structured logs.
export async function audit(req, action, resource, resourceId = "", details = {}, session = null) {
  const tenantId = req.user?.tenantId || config.TENANT_ID;
  const entry = {
    tenantId,
    actor: req.user?._id || null,
    action,
    resource,
    resourceId: String(resourceId),
    details,
    ipAddress: req.ip,
  };
  await ActivityLog.create([entry], session ? { session } : {});
  const logLevel = action.includes("failed") || action.includes("locked") ? "warn" : "info";
  logger.log(logLevel, "audit_event", {
    tenantId,
    actorId: req.user?._id ? String(req.user._id) : null,
    actorRole: req.user?.role || "anonymous",
    action,
    resource,
    resourceId: String(resourceId),
    ipAddress: req.ip,
  });
}
