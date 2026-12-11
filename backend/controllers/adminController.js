import { ActivityLog } from "../models/ActivityLog.js";
import { Booking } from "../models/Booking.js";
import { Payment } from "../models/Payment.js";
import { Room } from "../models/Room.js";
import { User } from "../models/User.js";
import { audit } from "../services/auditService.js";

export async function dashboard(_req, res) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [rooms, occupiedRooms, bookings, weekBookings, customers, revenue, recentBookings] = await Promise.all([
    Room.countDocuments(),
    Room.countDocuments({ status: "Occupied" }),
    Booking.countDocuments({ status: { $nin: ["Cancelled", "Checked-Out"] } }),
    Booking.countDocuments({ createdAt: { $gte: weekAgo } }),
    User.countDocuments({ role: "Customer", isActive: true }),
    Payment.aggregate([{ $match: { status: "Completed" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    Booking.find().populate("customer", "name email").populate("room", "roomNumber").sort({ createdAt: -1 }).limit(10).lean(),
  ]);
  res.json({
    stats: {
      rooms,
      occupiedRooms,
      occupancyRate: rooms ? Math.round((occupiedRooms / rooms) * 100) : 0,
      activeBookings: bookings,
      weekBookings,
      customers,
      revenue: revenue[0]?.total || 0,
    },
    recentBookings,
  });
}

export async function listAuditLogs(req, res) {
  const logs = await ActivityLog.find().sort({ createdAt: -1 }).limit(100).populate("actor", "name email").lean();
  await audit(req, "audit.viewed", "activity-log");
  res.json({ logs });
}
