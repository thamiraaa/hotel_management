import { Router } from "express";
import { dashboard } from "../controllers/adminController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();
router.use(authenticate, authorize("Admin", "Staff", "Receptionist", "Housekeeping"));
router.get("/dashboard", asyncHandler(dashboard));
export default router;
