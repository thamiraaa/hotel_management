import { audit } from "../services/auditService.js";
import { uploadRoomImage } from "../services/uploadService.js";

export async function uploadRoomPhoto(req, res) {
  const imageUrl = await uploadRoomImage(req.file);
  await audit(req, "room.image-uploaded", "room", "", { imageUrl });
  res.status(201).json({ imageUrl });
}
