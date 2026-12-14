import dns from "node:dns";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { config } from "../config.js";
import { User } from "../models/User.js";
import { passwordSchema } from "../utils/validators.js";

if (config.DNS_SERVERS.length) dns.setServers(config.DNS_SERVERS);

const validPassword = passwordSchema.safeParse(config.ADMIN_PASSWORD);
if (!config.ADMIN_EMAIL || config.ADMIN_EMAIL === "admin@example.com" || !validPassword.success) {
  throw new Error("Set a non-placeholder ADMIN_EMAIL and a strong ADMIN_PASSWORD in .env.");
}

await mongoose.connect(config.MONGODB_URI);
const email = config.ADMIN_EMAIL.toLowerCase();
const existing = await User.findOne({ email });
if (existing) {
  await mongoose.disconnect();
  throw new Error("An account already exists for ADMIN_EMAIL; refusing to overwrite it.");
}
const passwordHash = await bcrypt.hash(config.ADMIN_PASSWORD, 12);
await User.create({
  email,
  name: "HotelEase Administrator",
  passwordHash,
  role: "Admin",
  tenantId: config.TENANT_ID,
});
await mongoose.disconnect();
process.stdout.write("Administrator account created.\n");
