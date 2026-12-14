import { Booking } from "../models/Booking.js";
import { Room } from "../models/Room.js";
import { audit } from "../services/auditService.js";
import { AppError } from "../utils/errors.js";
import { config } from "../config.js";

export async function listRooms(req, res) {
  const query = req.validatedQuery || req.query;
  const filter = { tenantId: config.TENANT_ID, hotel: null };
  if (query.destination && query.destination.toLowerCase() !== config.HOTEL_DESTINATION.toLowerCase()) {
    return res.json({ rooms: [] });
  }
  if (query.search) {
    const safeSearch = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { category: { $regex: safeSearch, $options: "i" } },
      { description: { $regex: safeSearch, $options: "i" } },
      { amenities: { $regex: safeSearch, $options: "i" } },
      { roomNumber: { $regex: safeSearch, $options: "i" } },
    ];
  }
  if (query.status) filter.status = query.status;
  if (query.guests) filter.maxOccupancy = { $gte: query.guests };
  if (query.checkIn && query.checkOut) {
    const start = new Date(`${query.checkIn}T00:00:00.000Z`);
    const end = new Date(`${query.checkOut}T00:00:00.000Z`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      throw new AppError("Invalid availability date range");
    }
    const reserved = await Booking.distinct("room", {
      tenantId: config.TENANT_ID,
      status: { $in: ["Confirmed", "Checked-In"] },
      checkIn: { $lt: end },
      checkOut: { $gt: start },
    });
    filter._id = { $nin: reserved };
    filter.status = "Available";
  }
  const rooms = await Room.find(filter).sort({ roomNumber: 1 }).lean();
  res.json({
    rooms,
    requestedRooms: query.rooms || 1,
    destination: config.HOTEL_DESTINATION,
    address: config.HOTEL_ADDRESS,
  });
}

export async function getRoom(req, res) {
  const room = await Room.findOne({ _id: req.params.id, tenantId: config.TENANT_ID }).lean();
  if (!room) throw new AppError("Room not found", 404);
  res.json({ room, destination: config.HOTEL_DESTINATION, address: config.HOTEL_ADDRESS });
}

export async function createRoom(req, res) {
  const room = await Room.create({ ...req.body, tenantId: req.user.tenantId });
  await audit(req, "room.created", "room", room.id);
  res.status(201).json({ room });
}

export async function updateRoom(req, res) {
  const room = await Room.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.user.tenantId },
    req.body,
    { new: true, runValidators: true },
  );
  if (!room) throw new AppError("Room not found", 404);
  await audit(req, "room.updated", "room", room.id);
  res.json({ room });
}

export async function deleteRoom(req, res) {
  const room = await Room.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
  if (!room) throw new AppError("Room not found", 404);
  const hasBookings = await Booking.exists({ room: room._id, status: { $nin: ["Cancelled", "Checked-Out"] } });
  if (hasBookings) throw new AppError("Room has active bookings and cannot be deleted", 409);
  await room.deleteOne();
  await audit(req, "room.deleted", "room", room.id);
  res.status(204).end();
}
