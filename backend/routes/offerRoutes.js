import { Router } from "express";
import { z } from "zod";
import { createOffer, listOffers, updateOffer } from "../controllers/offerController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
const offerShape = z.object({
  code: z.string().trim().min(2).max(30),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().default(""),
  discountPercent: z.number().min(1).max(90),
  validFrom: z.string().date(),
  validTo: z.string().date(),
  isActive: z.boolean().optional().default(true),
}).strict();
const offerBody = offerShape.refine((value) => value.validTo >= value.validFrom, "Valid-to date must be after valid-from");
const offerUpdateBody = offerShape.partial().refine(
  (value) => !value.validFrom || !value.validTo || value.validTo >= value.validFrom,
  "Valid-to date must be after valid-from",
);

router.use(authenticate, authorize("Admin"));
router.get("/", asyncHandler(listOffers));
router.post("/", validate(offerBody), asyncHandler(createOffer));
router.patch("/:id", validate(z.object({ id: objectIdSchema }), "params"),
  validate(offerUpdateBody), asyncHandler(updateOffer));

export default router;
