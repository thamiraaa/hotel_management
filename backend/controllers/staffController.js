import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { StaffProfile } from "../models/StaffProfile.js";
import { User } from "../models/User.js";
import { audit } from "../services/auditService.js";
import { AppError } from "../utils/errors.js";

export async function listStaff(req, res) {
  const users = await User.find({ tenantId: req.user.tenantId, role: "Staff" }).select("_id").lean();
  const staff = await StaffProfile.find({ user: { $in: users.map(({ _id }) => _id) } }).populate("user", "name email phone isActive").sort({ employeeCode: 1 }).lean();
  res.json({ staff });
}

export async function createStaff(req, res) {
  const session = await mongoose.startSession();
  let profile;
  try {
    await session.withTransaction(async () => {
      const passwordHash = await bcrypt.hash(req.body.password, 12);
      const [user] = await User.create([{
        email: req.body.email,
        name: req.body.name,
        phone: req.body.phone,
        passwordHash,
        role: "Staff",
        tenantId: req.user.tenantId,
      }], { session });
      [profile] = await StaffProfile.create([{
        tenantId: req.user.tenantId,
        user: user._id,
        employeeCode: req.body.employeeCode,
        department: req.body.department,
        position: req.body.position,
        shift: req.body.shift,
        salary: req.body.salary,
        hireDate: req.body.hireDate,
      }], { session });
      await audit(req, "staff.created", "staff", profile.id, {}, session);
    });
  } finally {
    await session.endSession();
  }
  res.status(201).json({ staff: profile });
}

export async function setStaffActive(req, res) {
  const session = await mongoose.startSession();
  let profile;
  try {
    await session.withTransaction(async () => {
      profile = await StaffProfile.findOne({ _id: req.params.id, tenantId: req.user.tenantId }).session(session);
      if (!profile) throw new AppError("Staff profile not found", 404);
      profile.isActive = req.body.isActive;
      await profile.save({ session });
      await User.findByIdAndUpdate(profile.user, {
        isActive: req.body.isActive,
        $inc: { sessionVersion: 1 },
      }, { session });
      await audit(req, req.body.isActive ? "staff.activated" : "staff.deactivated", "staff", profile.id, {}, session);
    });
  } finally {
    await session.endSession();
  }
  if (!req.body.isActive) req.app.get("io")?.revokeUser(String(profile.user));
  res.json({ staff: profile });
}

export async function listCustomers(req, res) {
  const customers = await User.find({ tenantId: req.user.tenantId, role: "Customer" }).select("_id name email phone isActive createdAt").sort({ createdAt: -1 }).lean();
  res.json({ customers });
}

export async function setCustomerActive(req, res) {
  if (String(req.user._id) === req.params.id) throw new AppError("You cannot deactivate your own account", 400);
  const customer = await User.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.user.tenantId, role: "Customer" },
    { $set: { isActive: req.body.isActive }, $inc: { sessionVersion: 1 } },
    { new: true, runValidators: true },
  ).select("_id name email phone isActive");
  if (!customer) throw new AppError("Customer not found", 404);
  await audit(req, req.body.isActive ? "customer.activated" : "customer.deactivated", "user", customer.id);
  if (!req.body.isActive) req.app.get("io")?.revokeUser(customer.id);
  res.json({ customer });
}
