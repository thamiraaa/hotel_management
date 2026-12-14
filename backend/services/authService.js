import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { config } from "../config.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

/*
 * Vulnerable vs Hardened (WAPT A - Authentication & Password Storage):
 * Vulnerable:
 *   const user = await User.findOne({ email });
 *   if (!user) return res.status(404).json({ error: "User not found" }); // leaks account existence
 *   if (user.password !== password) return res.status(401).json({ error: "Wrong password" }); // plaintext + unlimited tries
 * Hardened:
 *   - bcrypt >= 10 rounds (12 rounds used here)
 *   - 5-attempt lockout for 15 minutes
 *   - Identical 401 error message whether email is unknown, locked, or password mismatches
 */
export async function registerCustomer({ email, name, phone, password }) {
  if (await User.exists({ email })) throw new AppError("An account with that email already exists", 409);
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ email, name, phone, passwordHash, role: "Customer", tenantId: config.TENANT_ID });
  return user;
}

export async function authenticateUser(email, password) {
  const user = await User.findOne({ email }).select("+passwordHash +failedLoginAttempts +lockedUntil +sessionVersion");
  if (!user || !user.isActive) throw new AppError("Invalid email or password", 401);

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new AppError("Invalid email or password", 401);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    // WAPT D: failed attempts are recorded per account; rate limiting also bounds requests per IP.
    const failedLoginAttempts = user.failedLoginAttempts + 1;
    const lockedUntil = failedLoginAttempts >= MAX_FAILED_LOGINS
      ? new Date(Date.now() + LOCKOUT_MS)
      : null;
    await User.updateOne({ _id: user._id }, {
      $set: {
        failedLoginAttempts,
        lockedUntil,
      },
    });
    if (lockedUntil) {
      logger.warn("audit_event", {
        tenantId: user.tenantId,
        actorId: String(user._id),
        action: "auth.account-locked",
        resource: "user",
        resourceId: String(user._id),
        failedLoginAttempts,
      });
    }
    throw new AppError("Invalid email or password", 401);
  }

  if (user.failedLoginAttempts || user.lockedUntil) {
    await User.updateOne({ _id: user._id }, { $set: { failedLoginAttempts: 0, lockedUntil: null } });
  }
  return user;
}

export function createSessionToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, sv: user.sessionVersion || 0 },
    config.JWT_SECRET,
    { expiresIn: "8h", issuer: "hotelease" },
  );
}
