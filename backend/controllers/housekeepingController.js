import { HousekeepingTask } from "../models/HousekeepingTask.js";
import { StaffProfile } from "../models/StaffProfile.js";
import { Room } from "../models/Room.js";
import { AppError } from "../utils/errors.js";
import { audit } from "../services/auditService.js";

export async function listHousekeepingTasks(req, res) {
  const filter = { tenantId: req.user.tenantId };
  if (req.validatedQuery?.status) filter.status = req.validatedQuery.status;
  const tasks = await HousekeepingTask.find(filter)
    .populate("room", "roomNumber category status floor")
    .populate({ path: "assignedStaff", select: "employeeCode department position shift user", populate: { path: "user", select: "name email" } })
    .sort({ scheduledFor: 1, createdAt: -1 })
    .lean();
  res.json({ tasks });
}

export async function listHousekeepingStaff(req, res) {
  const staff = await StaffProfile.find({
    tenantId: req.user.tenantId,
    department: { $in: ["Housekeeping", "Maintenance"] },
    isActive: true,
  }).populate("user", "name email isActive").sort({ employeeCode: 1 }).lean();
  res.json({ staff });
}

export async function createHousekeepingTask(req, res) {
  const room = await Room.findOne({ _id: req.body.roomId, tenantId: req.user.tenantId });
  if (!room) throw new AppError("Room not found", 404);
  if (req.body.assignedStaff) {
    const staff = await StaffProfile.findOne({
      _id: req.body.assignedStaff,
      tenantId: req.user.tenantId,
      isActive: true,
    });
    if (!staff) throw new AppError("Assigned staff member not found", 404);
  }
  const task = await HousekeepingTask.create({
    tenantId: req.user.tenantId,
    room: room._id,
    assignedStaff: req.body.assignedStaff || null,
    status: req.body.status,
    priority: req.body.priority,
    scheduledFor: new Date(req.body.scheduledFor),
    notes: req.body.notes,
  });
  await audit(req, "housekeeping.task-created", "housekeeping-task", task.id);
  res.status(201).json({ task });
}

export async function updateHousekeepingTask(req, res) {
  if (req.user.role === "Housekeeping" && (req.body.assignedStaff !== undefined || req.body.priority !== undefined)) {
    throw new AppError("Housekeeping staff can only update task status and notes", 403);
  }
  const task = await HousekeepingTask.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
  if (!task) throw new AppError("Housekeeping task not found", 404);
  if (req.body.assignedStaff) {
    const staff = await StaffProfile.findOne({
      _id: req.body.assignedStaff,
      tenantId: req.user.tenantId,
      isActive: true,
    });
    if (!staff) throw new AppError("Assigned staff member not found", 404);
  }
  if (req.body.status) task.status = req.body.status;
  if (req.body.priority) task.priority = req.body.priority;
  if (req.body.assignedStaff !== undefined) task.assignedStaff = req.body.assignedStaff || null;
  if (req.body.notes !== undefined) task.notes = req.body.notes;
  if (req.body.status === "In Progress" && !task.startedAt) task.startedAt = new Date();
  if (["Cleaned", "Inspection"].includes(req.body.status) && !task.completedAt) task.completedAt = new Date();
  await task.save();
  if (req.body.status === "In Progress") {
    await Room.updateOne(
      { _id: task.room, tenantId: req.user.tenantId },
      { $set: { status: "Cleaning" } },
    );
  } else if (req.body.status === "Cleaned") {
    await Room.updateOne(
      { _id: task.room, tenantId: req.user.tenantId },
      { $set: { status: "Available" } },
    );
  }
  await audit(req, "housekeeping.task-updated", "housekeeping-task", task.id);
  res.json({ task });
}
