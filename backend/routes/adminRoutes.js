import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { dashboard, listAuditLogs } from "../controllers/adminController.js";
import { addSource, ask, listSources, removeSource, uploadPolicyDocument } from "../controllers/aiController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const policyUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const allowedMime = ["text/plain", "text/markdown", "application/octet-stream"];
    const validExt = /\.(txt|md)$/i.test(file.originalname || "");
    if (!allowedMime.includes(file.mimetype) || !validExt) {
      return callback(new AppError("Only .txt and .md policy documents up to 1 MB are allowed"));
    }
    return callback(null, true);
  },
});

router.use(authenticate, authorize("Admin"));
router.get("/dashboard", asyncHandler(dashboard));
router.get("/audit-logs", asyncHandler(listAuditLogs));
router.post(
  "/ai",
  rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false }),
  validate(z.object({
    question: z.string().trim().min(3).max(1000),
    context: z.string().trim().max(2000).optional().default(""),
  }).strict()),
  asyncHandler(ask),
);
router.get("/knowledge", asyncHandler(listSources));
router.post(
  "/knowledge",
  rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false }),
  validate(z.object({
    source: z.string().trim().min(1).max(500),
    text: z.string().trim().min(1).max(50000),
  }).strict()),
  asyncHandler(addSource),
);
router.post(
  "/knowledge/upload",
  rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false }),
  policyUpload.single("document"),
  asyncHandler(uploadPolicyDocument),
);
router.delete(
  "/knowledge",
  validate(z.object({ source: z.string().trim().min(1).max(500) }).strict()),
  asyncHandler(removeSource),
);

export default router;
