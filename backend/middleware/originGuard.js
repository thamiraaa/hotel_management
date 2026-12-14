import { config } from "../config.js";
import { AppError } from "../utils/errors.js";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export function originGuard(req, _res, next) {
  if (safeMethods.has(req.method)) return next();
  const origin = req.get("origin");
  // WAPT B.5: browsers send Origin. Allowing a missing Origin keeps server-to-server
  // and health tooling usable while browser and webhook-style requests remain allowlisted.
  if (origin && !config.FRONTEND_ORIGINS.includes(origin)) {
    return next(new AppError("Request origin is not allowed", 403));
  }
  return next();
}
