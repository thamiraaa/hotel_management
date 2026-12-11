import { Router } from "express";
import { z } from "zod";
import { createReview, listReviews, respondToReview } from "../controllers/reviewController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
router.get("/", validate(z.object({ roomId: objectIdSchema.optional() }).strict(), "query"), asyncHandler(listReviews));
router.post("/", authenticate, authorize("Customer"), validate(z.object({
  bookingId: objectIdSchema,
  rating: z.number().int().min(1).max(5),
  serviceRating: z.number().int().min(1).max(5),
  cleanlinessRating: z.number().int().min(1).max(5),
  facilitiesRating: z.number().int().min(1).max(5),
  valueRating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(100),
  comment: z.string().trim().min(5).max(2000),
}).strict()), asyncHandler(createReview));
router.patch("/:id/response", authenticate, authorize("Admin", "Staff"),
  validate(z.object({ id: objectIdSchema }), "params"),
  validate(z.object({ response: z.string().trim().min(2).max(2000) }).strict()),
  asyncHandler(respondToReview));
export default router;
