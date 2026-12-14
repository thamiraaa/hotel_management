import { Router } from "express";
import { z } from "zod";
import {
  createHousekeepingTask,
  listHousekeepingStaff,
  listHousekeepingTasks,
  updateHousekeepingTask,
} from "../controllers/housekeepingController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
const taskBody = z.object({
  roomId: objectIdSchema,
  assignedStaff: objectIdSchema.optional().nullable(),
  status: z.enum(["Pending", "In Progress", "Cleaned", "Inspection"]).optional().default("Pending"),
  priority: z.enum(["Low", "Normal", "High", "Urgent"]).optional().default("Normal"),
  scheduledFor: z.string().datetime(),
  notes: z.string().trim().max(1000).optional().default(""),
}).strict();
const updateBody = z.object({
  assignedStaff: objectIdSchema.optional().nullable(),
  status: z.enum(["Pending", "In Progress", "Cleaned", "Inspection"]).optional(),
  priority: z.enum(["Low", "Normal", "High", "Urgent"]).optional(),
  notes: z.string().trim().max(1000).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one update");

router.use(authenticate);
router.get("/", authorize("Admin", "Staff", "Housekeeping"), validate(z.object({
  status: z.enum(["Pending", "In Progress", "Cleaned", "Inspection"]).optional(),
}).strict(), "query"), asyncHandler(listHousekeepingTasks));
router.get("/staff", authorize("Admin", "Staff", "Housekeeping"), asyncHandler(listHousekeepingStaff));
router.post("/", authorize("Admin", "Staff"), validate(taskBody), asyncHandler(createHousekeepingTask));
router.patch("/:id", authorize("Admin", "Staff", "Housekeeping"), validate(z.object({ id: objectIdSchema }), "params"),
  validate(updateBody), asyncHandler(updateHousekeepingTask));

export default router;
