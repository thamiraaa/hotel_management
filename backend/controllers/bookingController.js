import mongoose from "mongoose";
import { Booking } from "../models/Booking.js";
import { Invoice } from "../models/Invoice.js";
import { Room } from "../models/Room.js";
import { Review } from "../models/Review.js";
import { User } from "../models/User.js";
import { audit } from "../services/auditService.js";
import { createBooking } from "../services/bookingService.js";
import { AppError } from "../utils/errors.js";

export async function listBookings(req, res) {
  const filter = { tenantId: req.user.tenantId };
  // WAPT B.1: Customers can list only their own bookings (prevents cross-account IDOR).
  if (req.user.role === "Customer") filter.customer = req.user._id;
  if (req.validatedQuery?.status) filter.status = req.validatedQuery.status;
  const requestQuery = req.validatedQuery || {};
  if (requestQuery.search) {
    const escaped = requestQuery.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    const [customers, rooms] = await Promise.all([
      User.find({
        tenantId: req.user.tenantId,
        role: "Customer",
        $or: [{ name: regex }, { email: regex }],
      }).select("_id").lean(),
      Room.find({
        tenantId: req.user.tenantId,
        $or: [{ roomNumber: regex }, { category: regex }],
      }).select("_id").lean(),
    ]);
    filter.$or = [
      { bookingRef: regex },
      { customer: { $in: customers.map(({ _id }) => _id) } },
      { room: { $in: rooms.map(({ _id }) => _id) } },
    ];
  }
  let bookingQuery = Booking.find(filter).populate("room", "roomNumber category nightlyRate");
  if (req.user.role !== "Customer") bookingQuery = bookingQuery.populate("customer", "name email");
  const sort = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    "check-in": { checkIn: 1 },
    amount: { totalAmount: -1 },
  }[requestQuery.sort || "newest"];
  const page = requestQuery.page || 1;
  const limit = requestQuery.limit || 0;
  const total = limit ? await Booking.countDocuments(filter) : 0;
  if (limit) bookingQuery = bookingQuery.skip((page - 1) * limit).limit(limit);
  const bookings = await bookingQuery.sort(sort).lean();
  const reviewed = req.user.role === "Customer"
    ? await Review.find({ customer: req.user._id, booking: { $in: bookings.map(({ _id }) => _id) } }).select("booking").lean()
    : [];
  const reviewedIds = new Set(reviewed.map(({ booking }) => String(booking)));
  res.json({
    bookings: bookings.map((booking) => ({ ...booking, hasReview: reviewedIds.has(String(booking._id)) })),
    ...(limit ? {
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    } : {}),
  });
}

export async function getBooking(req, res) {
  /*
   * Vulnerable vs Hardened (WAPT B.1 - IDOR Defense):
   * Vulnerable: const booking = await Booking.findById(req.params.id); // Any logged-in user can read any booking!
   * Hardened:   Include customer: req.user._id for Customer role and tenantId: req.user.tenantId on every query.
   */
  const filter = req.user.role === "Customer"
    ? { _id: req.params.id, customer: req.user._id, tenantId: req.user.tenantId }
    : { _id: req.params.id, tenantId: req.user.tenantId };
  const booking = await Booking.findOne(filter)
    .populate("room", "roomNumber category nightlyRate")
    .populate("customer", "name email")
    .lean();
  if (!booking) throw new AppError("Booking not found", 404);
  res.json({ booking });
}

export async function create(req, res) {
  const booking = await createBooking(req.user, req.body, req);
  const populated = await booking.populate("room", "roomNumber category");
  const io = req.app.get("io");
  if (io) {
    io.to(`user:${req.user.id}`).emit("booking:created", { booking: populated });
    io.to("role:Admin").to("role:Staff").emit("booking:created", {
      bookingId: booking.id,
      bookingRef: booking.bookingRef,
      roomNumber: populated.room?.roomNumber,
      status: booking.status,
    });
    io.to("role:Admin").to("role:Staff").emit("notification:new", {
      title: "New reservation",
      message: `${booking.bookingRef} booked for Room ${populated.room?.roomNumber || ""}.`,
      category: "info",
      createdAt: new Date().toISOString(),
    });
  }
  res.status(201).json({ booking: populated });
}

export async function cancel(req, res) {
  // WAPT B.1: enforce customer ownership on :id cancellation route.
  const filter = req.user.role === "Customer"
    ? { _id: req.params.id, customer: req.user._id, tenantId: req.user.tenantId }
    : { _id: req.params.id, tenantId: req.user.tenantId };
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findOne(filter).session(session);
      if (!booking) throw new AppError("Booking not found", 404);
      if (["Checked-In", "Checked-Out", "Cancelled"].includes(booking.status)) {
        throw new AppError(`Cannot cancel a ${booking.status.toLowerCase()} booking`);
      }
      booking.status = "Cancelled";
      await booking.save({ session });
      await Invoice.updateOne(
        { booking: booking._id, tenantId: req.user.tenantId, amountPaid: 0 },
        { $set: { status: "Refunded", balanceDue: 0 } },
        { session },
      );
      await audit(req, "booking.cancelled", "booking", booking.id, {}, session);
    });
  } finally {
    await session.endSession();
  }
  const io = req.app.get("io");
  if (io) {
    io.to(`user:${booking.customer}`).emit("booking:updated", { bookingId: booking.id, bookingRef: booking.bookingRef, status: booking.status });
    io.to("role:Admin").to("role:Staff").emit("booking:updated", { bookingId: booking.id, bookingRef: booking.bookingRef, status: booking.status });
    io.to("role:Admin").to("role:Staff").emit("notification:new", {
      title: "Booking cancelled",
      message: `${booking.bookingRef} was cancelled.`,
      category: "warning",
      createdAt: new Date().toISOString(),
    });
  }
  res.json({ booking });
}

export async function updateStayStatus(req, res) {
  const session = await mongoose.startSession();
  let booking;
  const nextStatus = req.body.status;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findOne({ _id: req.params.id, tenantId: req.user.tenantId }).session(session);
      if (!booking) throw new AppError("Booking not found", 404);
      const allowed = booking.status === "Confirmed" && nextStatus === "Checked-In"
        || booking.status === "Checked-In" && nextStatus === "Checked-Out";
      if (!allowed) throw new AppError(`Cannot change booking status from ${booking.status} to ${nextStatus}`);

      if (nextStatus === "Checked-In") {
        const room = await Room.findOneAndUpdate(
          { _id: booking.room, tenantId: req.user.tenantId, status: "Available" },
          { $set: { status: "Occupied" } },
          { new: true, session },
        );
        if (!room) throw new AppError("Room is not available for check-in", 409);
        booking.actualCheckIn = new Date();
      } else {
        const room = await Room.findOneAndUpdate(
          { _id: booking.room, tenantId: req.user.tenantId, status: "Occupied" },
          { $set: { status: "Cleaning" } },
          { new: true, session },
        );
        if (!room) throw new AppError("Room is not marked occupied", 409);
        booking.actualCheckOut = new Date();
      }
      booking.status = nextStatus;
      await booking.save({ session });
      await audit(req, `booking.${nextStatus.toLowerCase()}`, "booking", booking.id, {}, session);
    });
  } finally {
    await session.endSession();
  }
  const io = req.app.get("io");
  if (io) {
    io.to(`user:${booking.customer}`).emit("booking:updated", { bookingId: booking.id, bookingRef: booking.bookingRef, status: booking.status });
    io.to("role:Admin").to("role:Staff").emit("booking:updated", { bookingId: booking.id, bookingRef: booking.bookingRef, status: booking.status });
    io.to("role:Admin").to("role:Staff").emit("notification:new", {
      title: `Guest ${nextStatus}`,
      message: `${booking.bookingRef} moved to ${nextStatus}.`,
      category: "success",
      createdAt: new Date().toISOString(),
    });
  }
  res.json({ booking });
}
