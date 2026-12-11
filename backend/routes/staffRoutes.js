import { Router } from "express";
import { z } from "zod";
import { createStaff, listCustomers, listStaff, setCustomerActive, setStaffActive } from "../controllers/staffController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { emailSchema, objectIdSchema, passwordSchema } from "../utils/validators.js";

const router = Router();
const staffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  phone: z.string().trim().max(30).optional().default(""),
  password: passwordSchema,
  employeeCode: z.string().trim().min(2).max(24).regex(/^[A-Za-z0-9-]+$/),
  department: z.enum(["Front Desk", "Housekeeping", "Concierge", "Management", "Maintenance", "Finance"]),
  position: z.string().trim().min(2).max(80),
  shift: z.enum(["Morning", "Afternoon", "Night"]),
  salary: z.number().min(0).max(10000000),
  hireDate: z.string().date(),
}).strict();

router.use(authenticate, authorize("Admin"));
router.get("/staff", asyncHandler(listStaff));
router.post("/staff", validate(staffSchema), asyncHandler(createStaff));
router.patch("/staff/:id/active", validate(z.object({ id: objectIdSchema }), "params"),
  validate(z.object({ isActive: z.boolean() }).strict()), asyncHandler(setStaffActive));
router.get("/customers", asyncHandler(listCustomers));
router.patch("/users/:id/active", validate(z.object({ id: objectIdSchema }), "params"),
  validate(z.object({ isActive: z.boolean() }).strict()), asyncHandler(setCustomerActive));
export default router;
