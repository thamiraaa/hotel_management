import { Router } from "express";
import multer from "multer";
import { uploadRoomPhoto } from "../controllers/uploadController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return callback(new AppError("Only JPEG, PNG, and WebP images are allowed"));
    }
    return callback(null, true);
  },
});

router.post("/room-image", authenticate, authorize("Admin", "Staff"), upload.single("image"), (req, _res, next) => {
  if (!req.file) return next(new AppError("An image file is required"));
  return next();
}, asyncHandler(uploadRoomPhoto));
export default router;
