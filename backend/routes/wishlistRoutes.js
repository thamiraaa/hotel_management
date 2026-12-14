import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { addWishlist, listWishlist, removeWishlist } from "../controllers/hotelController.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
const wishlistLimit = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false });
router.use(authenticate);
router.get("/", asyncHandler(listWishlist));
const emptyBody = z.object({}).strict();
router.post("/:hotelId", wishlistLimit, validate(z.object({ hotelId: objectIdSchema }), "params"), validate(emptyBody), asyncHandler(addWishlist));
router.delete("/:hotelId", wishlistLimit, validate(z.object({ hotelId: objectIdSchema }), "params"), validate(emptyBody), asyncHandler(removeWishlist));
export default router;
