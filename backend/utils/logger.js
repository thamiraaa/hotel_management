import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import winston from "winston";

const transports = [new winston.transports.Console()];

// WAPT B.9: persist structured security and audit logs locally outside test runs when writable.
if (process.env.NODE_ENV !== "test") {
  try {
    const logsDir = resolve(dirname(fileURLToPath(import.meta.url)), "../logs");
    mkdirSync(logsDir, { recursive: true });
    transports.push(
      new winston.transports.File({ filename: resolve(logsDir, "audit.log"), maxsize: 5_000_000, maxFiles: 3 }),
      new winston.transports.File({ filename: resolve(logsDir, "error.log"), level: "error", maxsize: 5_000_000, maxFiles: 3 }),
    );
  } catch {
    // Console transport remains active even on read-only container filesystems.
  }
}

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  defaultMeta: { service: "hotelease-api" },
  transports,
});
