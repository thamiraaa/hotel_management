import { Router } from "express";
import { z } from "zod";
import { cancel, create, getBooking, listBookings, updateStayStatus } from "../controllers/bookingController.js";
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
const listQuerySchema = z.object({
  status: z.enum(["Confirmed", "Checked-In", "Checked-Out", "Cancelled"]).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sort: z.enum(["newest", "oldest", "check-in", "amount"]).optional(),
}).strict();
const idParams = z.object({ id: objectIdSchema });

router.use(authenticate);
router.get("/", validate(listQuerySchema, "query"), asyncHandler(listBookings));
router.get("/:id", validate(idParams, "params"), asyncHandler(getBooking));
router.post("/", validate(createSchema), asyncHandler(create));
router.post("/:id/cancel", validate(idParams, "params"), asyncHandler(cancel));
router.patch("/:id/status", authorize("Admin", "Staff", "Receptionist"), validate(idParams, "params"),
  validate(z.object({ status: z.enum(["Checked-In", "Checked-Out"]) }).strict()), asyncHandler(updateStayStatus));

export default router;
