import dns from "node:dns";
import mongoose from "mongoose";
import { config } from "./config.js";
import { logger } from "./utils/logger.js";

export async function connectDatabase() {
  if (config.DNS_SERVERS.length) dns.setServers(config.DNS_SERVERS);
  await mongoose.connect(config.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  logger.info("Connected to MongoDB");
}
