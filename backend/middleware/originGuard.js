import { config } from "../config.js";
import { AppError } from "../utils/errors.js";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export function originGuard(req, _res, next) {
  if (safeMethods.has(req.method)) return next();
  const origin = req.get("origin");
  if (!origin || !config.FRONTEND_ORIGINS.includes(origin)) {
    return next(new AppError("Request origin is not allowed", 403));
  }
  return next();
}
