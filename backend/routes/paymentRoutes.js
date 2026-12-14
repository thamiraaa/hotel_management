import { Router } from "express";
import { z } from "zod";
import { listPayments, recordPayment, refundPayment } from "../controllers/paymentController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
const paymentSchema = z.object({
  bookingId: objectIdSchema,
  amount: z.number().positive().multipleOf(0.01).max(1000000),
  method: z.enum(["Cash", "Bank Transfer", "Credit Card", "Debit Card", "Online Wallet"]),
  note: z.string().trim().max(500).optional().default(""),
}).strict();
const refundSchema = z.object({ reason: z.string().trim().min(2).max(500) }).strict();

router.post("/", authenticate, authorize("Admin", "Staff"), validate(paymentSchema), asyncHandler(recordPayment));
router.get("/", authenticate, authorize("Admin", "Staff"), validate(z.object({
  status: z.enum(["Pending", "Completed", "Refunded"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict(), "query"), asyncHandler(listPayments));
router.post("/:id/refund", authenticate, authorize("Admin"), validate(z.object({ id: objectIdSchema }), "params"),
  validate(refundSchema), asyncHandler(refundPayment));
export default router;
