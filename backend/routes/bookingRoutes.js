import { Router } from "express";
import { z } from "zod";
import { cancel, create, listBookings, updateStayStatus } from "../controllers/bookingController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
const createSchema = z.object({
  roomId: objectIdSchema,
  checkIn: z.string().date(),
  checkOut: z.string().date(),
  guests: z.number().int().min(1).max(12),
  specialRequests: z.string().trim().max(1000).optional().default(""),
}).strict();
const idParams = z.object({ id: objectIdSchema });

router.use(authenticate);
router.get("/", asyncHandler(listBookings));
router.post("/", validate(createSchema), asyncHandler(create));
router.post("/:id/cancel", validate(idParams, "params"), asyncHandler(cancel));
router.patch("/:id/status", authorize("Admin", "Staff"), validate(idParams, "params"),
  validate(z.object({ status: z.enum(["Checked-In", "Checked-Out"]) })), asyncHandler(updateStayStatus));

export default router;
