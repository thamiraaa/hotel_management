import { v2 as cloudinary } from "cloudinary";
import { config } from "../config.js";
import { AppError } from "../utils/errors.js";

function hasExpectedImageSignature(file) {
  const { buffer, mimetype } = file;
  if (mimetype === "image/jpeg") return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimetype === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimetype === "image/webp") {
    return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
}

export async function uploadRoomImage(file) {
  // WAPT C: do not trust the client-supplied MIME type; verify the image file signature.
  if (!hasExpectedImageSignature(file)) throw new AppError("Uploaded file is not a valid JPEG, PNG, or WebP image");
  if (!config.CLOUDINARY_CLOUD_NAME || !config.CLOUDINARY_API_KEY || !config.CLOUDINARY_API_SECRET) {
    throw new AppError("Image storage is not configured. Set Cloudinary credentials.", 503);
  }
  cloudinary.config({
    cloud_name: config.CLOUDINARY_CLOUD_NAME,
    api_key: config.CLOUDINARY_API_KEY,
    api_secret: config.CLOUDINARY_API_SECRET,
    secure: true,
  });
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "hotelease/rooms", resource_type: "image", allowed_formats: ["jpg", "jpeg", "png", "webp"] },
      (error, uploaded) => error ? reject(error) : resolve(uploaded),
    );
    stream.end(file.buffer);
  });
  if (typeof result.secure_url !== "string" || !result.secure_url.startsWith("https://res.cloudinary.com/")) {
    throw new AppError("Image provider returned an unexpected URL", 502);
  }
  return result.secure_url;
}
