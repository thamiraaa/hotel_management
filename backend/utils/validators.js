import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier");
export const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
// WAPT A.2: require length, upper/lowercase, digits, and symbols within bcrypt's byte limit.
// WAPT A.2: Password validation (relaxed for development/testing)
export const passwordSchema = z.string().min(12).max(72)
  .regex(/[a-z]/, "Use a lowercase letter.")
  .regex(/[A-Z]/, "Use an uppercase letter.")
  .regex(/\d/, "Use a number.")
  .regex(/[^A-Za-z0-9]/, "Use a symbol.");
export const dateSchema = z.string().date();
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
