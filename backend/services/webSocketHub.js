import { WebSocket, WebSocketServer } from "ws";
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

function rejectUpgrade(socket, statusCode, statusText) {
  socket.write(`HTTP/1.1 ${statusCode} ${statusText}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}

export function attachWebSocketHub(server) {
  const webSockets = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const peers = new Set();
  const hub = {
    to(room) {
      const rooms = [room];
      const sender = {
        to(nextRoom) {
          rooms.push(nextRoom);
          return sender;
        },
        emit(event, data) {
          const message = JSON.stringify({ event, data });
          for (const client of peers) {
            if (client.readyState === WebSocket.OPEN && rooms.some((name) => client.rooms.has(name))) {
              client.send(message);
            }
          }
        },
      };
      return sender;
    },
  };

  server.on("upgrade", async (request, socket, head) => {
    const url = new URL(request.url || "/", "http://localhost");
    if (url.pathname !== "/ws") {
      rejectUpgrade(socket, 404, "Not Found");
      return;
    }
    if (!config.FRONTEND_ORIGINS.includes(request.headers.origin || "")) {
      rejectUpgrade(socket, 403, "Forbidden");
      return;
    }

    const token = sessionToken(request.headers.cookie);
    if (!token) {
      rejectUpgrade(socket, 401, "Unauthorized");
      return;
    }

    let payload;
    try {
      payload = jwt.verify(token, config.JWT_SECRET, { issuer: "hotelease" });
    } catch {
      rejectUpgrade(socket, 401, "Unauthorized");
      return;
    }

    let user;
    try {
      user = await User.findById(payload.sub).select("_id role isActive +sessionVersion");
    } catch (error) {
      logger.error("WebSocket session lookup failed", { message: error.message });
      rejectUpgrade(socket, 503, "Service Unavailable");
      return;
    }
    // WAPT A.3: sockets use the same revocable session version as authenticated HTTP routes.
    if (!user?.isActive || payload.sv !== (user.sessionVersion || 0)) {
      rejectUpgrade(socket, 401, "Unauthorized");
      return;
    }

    webSockets.handleUpgrade(request, socket, head, (client) => {
      client.rooms = new Set([`user:${user.id}`, `role:${user.role}`]);
      peers.add(client);
      client.on("close", () => peers.delete(client));
      client.on("error", () => peers.delete(client));
      const expiresIn = Math.max(0, payload.exp * 1000 - Date.now());
      const expiryTimer = setTimeout(() => client.close(1008, "Session expired"), expiresIn);
      expiryTimer.unref();
      client.on("close", () => clearTimeout(expiryTimer));
      webSockets.emit("connection", client, request);
    });
  });

  server.on("close", () => webSockets.close());
  hub.revokeUser = (userId) => {
    for (const client of peers) {
      if (client.rooms.has(`user:${userId}`)) client.close(1008, "Session revoked");
    }
  };
  return hub;
}
