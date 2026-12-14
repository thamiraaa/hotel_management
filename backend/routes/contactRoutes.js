import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { submitContact } from "../controllers/contactController.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { emailSchema } from "../utils/validators.js";

const router = Router();
router.post("/", rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
}), validate(z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  phone: z.string().trim().max(30).optional().default(""),
  subject: z.string().trim().min(2).max(120),
  message: z.string().trim().min(10).max(2000),
}).strict()), asyncHandler(submitContact));

export default router;
