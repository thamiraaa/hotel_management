import { ContactMessage } from "../models/ContactMessage.js";

export async function submitContact(req, res) {
  const message = await ContactMessage.create(req.body);
  res.status(201).json({
    message: "Thank you. The HotelEase team has received your message.",
    reference: message.id,
  });
}
