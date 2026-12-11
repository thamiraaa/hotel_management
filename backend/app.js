import http from "node:http";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";
import { connectDatabase } from "./database.js";
import { config } from "./config.js";
import { attachWebSocketHub } from "./services/webSocketHub.js";
import { originGuard } from "./middleware/originGuard.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { AppError } from "./utils/errors.js";
import authRoutes from "./routes/authRoutes.js";
import roomRoutes from "./routes/roomRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import staffRoutes from "./routes/staffRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import operationsRoutes from "./routes/operationsRoutes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.NODE_ENV === "production" ? 1 : false);
  app.use(helmet());
  // WAPT B.2: reject cleartext production requests; Render terminates TLS before the proxy.
  app.use((req, res, next) => {
    if (config.NODE_ENV === "production" && !req.secure) {
      return res.status(426).json({ error: "HTTPS is required" });
    }
    return next();
  });
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.FRONTEND_ORIGINS.includes(origin)) return callback(null, true);
      return callback(new AppError("Origin is not allowed", 403));
    },
    credentials: true,
  }));
  app.use(originGuard);
  app.use(express.json({ limit: "1mb", strict: true }));
  // WAPT B.3: strip MongoDB operators from request data before validation or database use.
  app.use(mongoSanitize({ replaceWith: "_" }));
  app.use(cookieParser());
  // WAPT D: IP rate limiting complements the per-account lockout in authService.
  app.use("/api/auth/login", rateLimit({ windowMs: 15 * 60_000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false }));
  app.use("/api/auth/register", rateLimit({ windowMs: 60 * 60_000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false }));
  app.use("/api/health", healthRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/rooms", roomRoutes);
  app.use("/api/bookings", bookingRoutes);
  app.use("/api/payments", paymentRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/admin", staffRoutes);
  app.use("/api/operations", operationsRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/uploads", uploadRoutes);
  app.use("/api/invoices", invoiceRoutes);
  app.use("/api/reviews", reviewRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/reports", reportRoutes);
  app.get("/api", (_req, res) => res.json({ name: "HotelEase API", version: "1.0.0" }));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

export function createServer() {
  const app = createApp();
  const server = http.createServer(app);
  app.set("io", attachWebSocketHub(server));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await connectDatabase();
  const server = createServer();
  server.listen(config.PORT, () => {
    process.stdout.write(`HotelEase API listening on port ${config.PORT}\n`);
  });
}
