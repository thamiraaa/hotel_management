import { z } from "zod";

const emailSchema = z.string().trim().email().max(254).transform((email) => email.toLowerCase());
const strongPassword = z.string().min(12).max(72)
  .regex(/[a-z]/, "Use a lowercase letter.")
  .regex(/[A-Z]/, "Use an uppercase letter.")
  .regex(/\d/, "Use a number.")
  .regex(/[^A-Za-z0-9]/, "Use a symbol.")
  .refine((password) => new TextEncoder().encode(password).length <= 72, "Password is too long.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: strongPassword,
});

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  phone: z.string().trim().max(30),
  password: strongPassword,
  confirmPassword: z.string().min(1).max(72),
}).refine((values) => values.password === values.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

export const searchSchema = z.object({
  destination: z.string().trim().min(2).max(150),
  checkIn: z.string().date(),
  checkOut: z.string().date(),
  adults: z.string().regex(/^(?:[1-9]|1[0-2])$/),
  rooms: z.string().regex(/^[1-5]$/),
}).refine((values) => values.checkOut > values.checkIn, {
  path: ["checkOut"],
  message: "Check-out must be after check-in.",
});

export const bookingSchema = z.object({
  roomId: z.string().regex(/^[a-f\d]{24}$/i),
  checkIn: z.string().date(),
  checkOut: z.string().date(),
  guests: z.number().int().min(1).max(12),
  specialRequests: z.string().trim().max(1000),
}).refine((values) => values.checkOut > values.checkIn, {
  path: ["checkOut"],
  message: "Check-out must be after check-in.",
});

export const reviewSchema = z.object({
  bookingId: z.string().regex(/^[a-f\d]{24}$/i),
  rating: z.number().int().min(1).max(5),
  serviceRating: z.number().int().min(1).max(5),
  cleanlinessRating: z.number().int().min(1).max(5),
  facilitiesRating: z.number().int().min(1).max(5),
  valueRating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(100),
  comment: z.string().trim().min(5).max(2000),
});
