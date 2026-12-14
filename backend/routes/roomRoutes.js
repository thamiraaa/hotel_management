import { Router } from "express";
import { z } from "zod";
import { createRoom, deleteRoom, getRoom, listRooms, updateRoom } from "../controllers/roomController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
const safeImageUrl = z.string().trim().max(2000).refine((value) => {
  if (!value) return true;
  if (value.startsWith("/images/")) return !value.includes("..");
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}, "Image URL must be an HTTPS URL or local /images/ asset");

const roomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(20),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(2000).optional().default(""),
  nightlyRate: z.number().positive().max(100000),
  maxOccupancy: z.number().int().min(1).max(12),
  amenities: z.array(z.string().trim().min(1).max(60)).max(30).optional().default([]),
  imageUrl: safeImageUrl.optional().default(""),
  imageUrls: z.array(safeImageUrl).max(7).optional().default([]),
  status: z.enum(["Available", "Occupied", "Cleaning", "Maintenance"]).optional(),
  floor: z.number().int().min(0).max(100).optional().default(1),
}).strict();
const idParams = z.object({ id: objectIdSchema });
const querySchema = z.object({
  checkIn: z.string().date().optional(),
  checkOut: z.string().date().optional(),
  guests: z.coerce.number().int().min(1).max(12).optional(),
  rooms: z.coerce.number().int().min(1).max(5).optional(),
  destination: z.string().trim().min(2).max(150).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["Available", "Occupied", "Cleaning", "Maintenance"]).optional(),
}).strict().refine((value) => Boolean(value.checkIn) === Boolean(value.checkOut), "Provide both check-in and check-out dates");

router.get("/", validate(querySchema, "query"), asyncHandler(listRooms));
router.get("/:id", validate(idParams, "params"), asyncHandler(getRoom));
router.post("/", authenticate, authorize("Admin", "Staff"), validate(roomSchema), asyncHandler(createRoom));
router.patch("/:id", authenticate, authorize("Admin", "Staff", "Housekeeping"), validate(idParams, "params"), validate(roomSchema.partial()), asyncHandler(updateRoom));
router.delete("/:id", authenticate, authorize("Admin"), validate(idParams, "params"), asyncHandler(deleteRoom));

export default router;
