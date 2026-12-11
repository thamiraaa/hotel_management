import { authenticateUser, createSessionToken, registerCustomer } from "../services/authService.js";
import { config } from "../config.js";
import { AppError } from "../utils/errors.js";
import { audit } from "../services/auditService.js";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";

const cookieOptions = () => ({
  httpOnly: true,
  secure: config.COOKIE_SECURE,
  sameSite: config.COOKIE_SAME_SITE,
  ...(config.COOKIE_DOMAIN ? { domain: config.COOKIE_DOMAIN } : {}),
  maxAge: 8 * 60 * 60 * 1000,
  path: "/",
});

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function setSession(res, user) {
  res.cookie("hotelease_session", createSessionToken(user), cookieOptions());
}

export async function register(req, res) {
  const user = await registerCustomer(req.body);
  req.user = user;
  await audit(req, "auth.registered", "user", user.id);
  setSession(res, user);
  res.status(201).json({ user: publicUser(user) });
}

export async function login(req, res) {
  let user;
  try {
    user = await authenticateUser(req.body.email, req.body.password);
  } catch (error) {
    await audit(req, "auth.login-failed", "user", "", { reason: "invalid_credentials" });
    throw error;
  }
  req.user = user;
  await audit(req, "auth.login-succeeded", "user", user.id);
  setSession(res, user);
  res.json({ user: publicUser(user) });
}

export async function logout(req, res) {
  // WAPT A.3: revoking the user's version invalidates copied JWTs, not just the browser cookie.
  await User.updateOne({ _id: req.user._id }, { $inc: { sessionVersion: 1 } });
  const io = req.app.get("io");
  if (io) io.revokeUser(req.user.id);
  await audit(req, "auth.logout", "user", req.user.id);
  const options = cookieOptions();
  delete options.maxAge;
  res.clearCookie("hotelease_session", options);
  res.status(204).end();
}

export async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select("+passwordHash +sessionVersion");
  if (!user || !await bcrypt.compare(req.body.currentPassword, user.passwordHash)) {
    throw new AppError("Current password is incorrect", 400);
  }
  user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  user.sessionVersion += 1;
  await user.save();
  await audit(req, "auth.password-changed", "user", user.id);
  setSession(res, user);
  res.status(204).end();
}

export function currentUser(req, res) {
  if (!req.user) throw new AppError("Authentication required", 401);
  res.json({ user: publicUser(req.user) });
}
