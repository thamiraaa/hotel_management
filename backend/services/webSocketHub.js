import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { User } from "../models/User.js";
import { logger } from "../utils/logger.js";

function sessionToken(cookieHeader = "") {
  const pair = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith("hotelease_session="));
  if (!pair) return "";
  try {
    return decodeURIComponent(pair.slice("hotelease_session=".length));
  } catch {
    return "";
  }
}

/*
 * Vulnerable vs Hardened (WAPT A.3 / D - Real-Time Socket Authentication):
 * Vulnerable:
 *   const io = new Server(server, { cors: { origin: "*" } });
 *   io.on("connection", (socket) => socket.join(socket.handshake.query.role));
 *   // Any origin can connect and impersonate Admin/Staff rooms without a verified JWT.
 * Hardened:
 *   - Strict CORS allowlist matching FRONTEND_ORIGINS with credentials: true
 *   - JWT parsed from HttpOnly cookie during handshake, verified against issuer and DB sessionVersion
 *   - Users can only join rooms derived from their database-verified userId, tenantId, and role
 */
export function attachWebSocketHub(server) {
  const io = new Server(server, {
    cors: {
      origin(origin, callback) {
        if (!origin || config.FRONTEND_ORIGINS.includes(origin)) return callback(null, true);
        return callback(new Error("Origin is not allowed"));
      },
      credentials: true,
    },
    maxHttpBufferSize: 64 * 1024,
  });

  io.use(async (socket, next) => {
    const origin = socket.handshake.headers.origin;
    if (origin && !config.FRONTEND_ORIGINS.includes(origin)) {
      return next(new Error("Forbidden origin"));
    }

    const token = sessionToken(socket.handshake.headers.cookie);
    if (!token) return next(new Error("Authentication required"));

    let payload;
    try {
      payload = jwt.verify(token, config.JWT_SECRET, { issuer: "hotelease" });
    } catch {
      return next(new Error("Invalid or expired session"));
    }

    let user;
    try {
      user = await User.findById(payload.sub).select("_id role tenantId isActive +sessionVersion");
    } catch (error) {
      logger.error("Socket.io session lookup failed", { message: error.message });
      return next(new Error("Service unavailable"));
    }

    // WAPT A.3: sockets use the same revocable session version as authenticated HTTP routes.
    if (!user?.isActive || payload.sv !== (user.sessionVersion || 0)) {
      return next(new Error("Session revoked"));
    }

    socket.data.user = user;
    socket.data.exp = payload.exp;
    return next();
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);
    socket.join(`tenant:${user.tenantId}:role:${user.role}`);

    const expiresIn = Math.max(0, socket.data.exp * 1000 - Date.now());
    const expiryTimer = setTimeout(() => socket.disconnect(true), expiresIn);
    expiryTimer.unref();
    socket.on("disconnect", () => clearTimeout(expiryTimer));
  });

  io.revokeUser = (userId) => {
    io.in(`user:${userId}`).disconnectSockets(true);
  };

  return io;
}
