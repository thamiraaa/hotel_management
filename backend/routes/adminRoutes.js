import { Router } from "express";
import { z } from "zod";
import { dashboard, listAuditLogs } from "../controllers/adminController.js";
import { addSource } from "../controllers/aiController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { rateLimit } from "express-rate-limit";

const router = Router();
router.use(authenticate, authorize("Admin"));
router.get("/dashboard", asyncHandler(dashboard));
router.get("/audit-logs", asyncHandler(listAuditLogs));
router.post("/knowledge", rateLimit({ windowMs: 60_000, limit: 3, standardHeaders: "draft-7", legacyHeaders: false }),
  validate(z.object({
  source: z.string().trim().min(1).max(500),
  text: z.string().trim().min(1).max(50000),
  }).strict()), asyncHandler(addSource));
export default router;
