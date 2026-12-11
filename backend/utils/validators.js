import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier");
export const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
// WAPT A.2: require length, upper/lowercase, digits, and symbols within bcrypt's byte limit.
export const passwordSchema = z.string().min(12).max(72)
  .regex(/[a-z]/, "Password must include a lowercase letter")
  .regex(/[A-Z]/, "Password must include an uppercase letter")
  .regex(/\d/, "Password must include a number")
  .regex(/[^A-Za-z0-9]/, "Password must include a symbol")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password is too long");
export const dateSchema = z.string().date();
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
