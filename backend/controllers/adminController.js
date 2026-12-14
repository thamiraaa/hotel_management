import { ActivityLog } from "../models/ActivityLog.js";
import { Booking } from "../models/Booking.js";
import { Payment } from "../models/Payment.js";
import { Room } from "../models/Room.js";
import { User } from "../models/User.js";
import { audit } from "../services/auditService.js";

export async function dashboard(req, res) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const tenant = req.user.tenantId;
  const [
    rooms,
    occupiedRooms,
    bookings,
    weekBookings,
    customers,
    revenue,
    recentBookings,
    statusBreakdown,
    categoryRevenue,
  ] = await Promise.all([
    Room.countDocuments({ tenantId: tenant }),
    Room.countDocuments({ tenantId: tenant, status: "Occupied" }),
    Booking.countDocuments({ tenantId: tenant, status: { $nin: ["Cancelled", "Checked-Out"] } }),
    Booking.countDocuments({ tenantId: tenant, createdAt: { $gte: weekAgo } }),
    User.countDocuments({ tenantId: tenant, role: "Customer", isActive: true }),
    Payment.aggregate([
      { $match: { tenantId: tenant, status: "Completed" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Booking.find({ tenantId: tenant })
      .populate("customer", "name email")
      .populate("room", "roomNumber category")
      .sort({ createdAt: -1 })
      .limit(25)
      .lean(),
    Booking.aggregate([
      { $match: { tenantId: tenant } },
      { $group: { _id: "$status", count: { $sum: 1 }, value: { $sum: "$totalAmount" } } },
    ]),
    Booking.aggregate([
      { $match: { tenantId: tenant, status: { $ne: "Cancelled" } } },
      { $lookup: { from: "rooms", localField: "room", foreignField: "_id", as: "roomDoc" } },
      { $unwind: { path: "$roomDoc", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ["$roomDoc.category", "Standard"] },
          bookings: { $sum: 1 },
          totalAmount: { $sum: "$totalAmount" },
          amountPaid: { $sum: "$amountPaid" },
        },
      },
      { $sort: { totalAmount: -1 } },
    ]),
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
    analytics: {
      byStatus: statusBreakdown.map((item) => ({ status: item._id, count: item.count, value: item.value })),
      byCategory: categoryRevenue.map((item) => ({
        category: item._id,
        bookings: item.bookings,
        totalAmount: Number(item.totalAmount.toFixed(2)),
        amountPaid: Number(item.amountPaid.toFixed(2)),
      })),
    },
    recentBookings,
  });
}

export async function listAuditLogs(req, res) {
  // WAPT F: audit logs are scoped to the authenticated admin's tenant.
  const logs = await ActivityLog.find({ tenantId: req.user.tenantId })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("actor", "name email role")
    .lean();
  await audit(req, "audit.viewed", "activity-log");
  res.json({ logs });
}
