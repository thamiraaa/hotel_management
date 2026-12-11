import { Router } from "express";
import { changePassword, login, logout, register, currentUser } from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { emailSchema, passwordSchema } from "../utils/validators.js";
import { z } from "zod";

const router = Router();
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(72) }).strict();
const registerSchema = z.object({
  email: emailSchema,
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).optional().default(""),
  password: passwordSchema,
}).strict();

router.post("/register", validate(registerSchema), asyncHandler(register));
router.post("/login", validate(loginSchema), asyncHandler(login));
router.post("/logout", authenticate, asyncHandler(logout));
router.get("/me", authenticate, currentUser);
router.patch("/password", authenticate, validate(z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: passwordSchema,
}).strict()), asyncHandler(changePassword));

export default router;
