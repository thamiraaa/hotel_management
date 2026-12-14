import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { ask } from "../controllers/aiController.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const aiLimit = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false });
router.post("/", authenticate, aiLimit,
  validate(z.object({
    question: z.string().trim().min(3).max(1000),
    context: z.string().trim().max(2000).optional().default(""),
  }).strict()),
  asyncHandler(ask));
export default router;
