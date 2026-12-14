import { Router } from "express";
import { z } from "zod";
import { getInvoice, listInvoices } from "../controllers/invoiceController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
router.get("/", authenticate, authorize("Admin", "Staff", "Receptionist"), asyncHandler(listInvoices));
router.get("/:bookingId", authenticate, authorize("Admin", "Staff", "Receptionist", "Customer"),
  validate(z.object({ bookingId: objectIdSchema }), "params"),
  asyncHandler(getInvoice));
export default router;
