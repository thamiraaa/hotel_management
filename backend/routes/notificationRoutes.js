import { Router } from "express";
import { z } from "zod";
import { listNotifications, markNotificationRead } from "../controllers/notificationController.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
router.use(authenticate);
router.get("/", asyncHandler(listNotifications));
router.patch("/:id/read", validate(z.object({ id: objectIdSchema }), "params"), asyncHandler(markNotificationRead));
export default router;
