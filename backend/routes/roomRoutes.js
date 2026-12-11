import { Router } from "express";
import { z } from "zod";
import { createRoom, deleteRoom, listRooms, updateRoom } from "../controllers/roomController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { objectIdSchema } from "../utils/validators.js";

const router = Router();
const roomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(20),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(2000).optional().default(""),
  nightlyRate: z.number().positive().max(100000),
  maxOccupancy: z.number().int().min(1).max(12),
  amenities: z.array(z.string().trim().min(1).max(60)).max(30).optional().default([]),
  imageUrl: z.string().url().max(2000).optional().default(""),
  imageUrls: z.array(z.string().url().max(2000)).max(7).optional().default([]),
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
router.post("/", authenticate, authorize("Admin", "Staff"), validate(roomSchema), asyncHandler(createRoom));
router.patch("/:id", authenticate, authorize("Admin", "Staff"), validate(idParams, "params"), validate(roomSchema.partial()), asyncHandler(updateRoom));
router.delete("/:id", authenticate, authorize("Admin"), validate(idParams, "params"), asyncHandler(deleteRoom));

export default router;
