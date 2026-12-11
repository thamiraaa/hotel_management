import { Router } from "express";
import { exportBookings } from "../controllers/reportController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();
router.get("/bookings.csv", authenticate, authorize("Admin", "Staff", "Customer"), asyncHandler(exportBookings));
export default router;
