import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/errors.js";

export async function authenticate(req, _res, next) {
  try {
    const token = req.cookies.hotelease_session;
    if (!token) throw new AppError("Authentication required", 401);
    const payload = jwt.verify(token, config.JWT_SECRET, { issuer: "hotelease" });
    const user = await User.findById(payload.sub).select("_id email name role tenantId isActive +sessionVersion");
    // WAPT A.3: reject tokens from before logout, password changes, or account deactivation.
    if (!user || !user.isActive || payload.sv !== (user.sessionVersion || 0)) {
      throw new AppError("Authentication required", 401);
    }
    req.user = user;
    next();
  } catch (error) {
    next(error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError
      ? new AppError("Authentication required", 401)
      : error);
  }
}

export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError("Authentication required", 401));
    if (!roles.includes(req.user.role)) return next(new AppError("Insufficient permissions", 403));
    return next();
  };
}
