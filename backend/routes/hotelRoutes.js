import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  createHotelReview,
  getHotel,
  listHotelReviews,
  listHotelRooms,
  searchHotels,
  suggestHotels,
  voteHelpful,
} from "../controllers/hotelController.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { dateSchema, objectIdSchema, paginationSchema } from "../utils/validators.js";

const router = Router();
const reviewLimit = rateLimit({ windowMs: 60_000, limit: 6, standardHeaders: "draft-7", legacyHeaders: false });
const idParams = z.object({ id: objectIdSchema });
const reviewParams = z.object({ id: objectIdSchema, reviewId: objectIdSchema });
const searchQuery = z.object({ q: z.string().trim().max(100).optional().default("") }).strict();
const reviewQuery = paginationSchema.extend({
  sort: z.enum(["newest", "highest"]).default("newest"),
  travelerType: z.enum(["Couple", "Family", "Solo", "Business", "Friends"]).optional(),
  minScore: z.coerce.number().int().min(1).max(10).optional(),
}).strict();
const roomQuery = z.object({
  checkIn: dateSchema.optional(),
  checkOut: dateSchema.optional(),
  guests: z.coerce.number().int().min(1).max(12).optional(),
}).strict().refine((value) => Boolean(value.checkIn) === Boolean(value.checkOut), "Provide both check-in and check-out dates");
const reviewBody = z.object({
  bookingId: objectIdSchema,
  rating: z.number().int().min(1).max(5),
  serviceRating: z.number().int().min(1).max(5),
  cleanlinessRating: z.number().int().min(1).max(5),
  facilitiesRating: z.number().int().min(1).max(5),
  valueRating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(100),
  comment: z.string().trim().min(5).max(2000),
}).strict();

router.get("/search", validate(searchQuery, "query"), asyncHandler(searchHotels));
router.get("/suggest", validate(z.object({ q: z.string().trim().min(1).max(80) }).strict(), "query"), asyncHandler(suggestHotels));
router.get("/:id/reviews", validate(idParams, "params"), validate(reviewQuery, "query"), asyncHandler(listHotelReviews));
router.get("/:id/rooms", validate(idParams, "params"), validate(roomQuery, "query"), asyncHandler(listHotelRooms));
router.post("/:id/reviews", authenticate, reviewLimit, validate(idParams, "params"), validate(reviewBody), asyncHandler(createHotelReview));
router.post("/:id/reviews/:reviewId/helpful", authenticate, reviewLimit, validate(reviewParams, "params"), validate(z.object({}).strict()), asyncHandler(voteHelpful));
router.get("/:id", validate(idParams, "params"), asyncHandler(getHotel));

export default router;
