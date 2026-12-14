import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  phone: { type: String, trim: true, maxlength: 30, default: "" },
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["Admin", "Staff", "Receptionist", "Housekeeping", "Customer"], default: "Customer", required: true },
  isActive: { type: Boolean, default: true },
  // WAPT A.3: incrementing the version invalidates every previously issued JWT.
  sessionVersion: { type: Number, default: 0, select: false },
  // WAPT D: failed credentials trigger a temporary account lock in addition to IP rate limits.
  failedLoginAttempts: { type: Number, default: 0, select: false },
  lockedUntil: { type: Date, default: null, select: false },
}, { timestamps: true, strict: "throw" });

userSchema.set("toJSON", {
  transform(_doc, value) {
    delete value.passwordHash;
    delete value.__v;
    return value;
  },
});

export const User = mongoose.model("User", userSchema);
