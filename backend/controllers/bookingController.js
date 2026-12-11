import mongoose from "mongoose";
import { Booking } from "../models/Booking.js";
import { Invoice } from "../models/Invoice.js";
import { Room } from "../models/Room.js";
import { Review } from "../models/Review.js";
import { audit } from "../services/auditService.js";
import { createBooking } from "../services/bookingService.js";
import { AppError } from "../utils/errors.js";

export async function listBookings(req, res) {
  const filter = req.user.role === "Customer" ? { customer: req.user._id } : {};
  const bookings = await Booking.find(filter).populate("room", "roomNumber category").sort({ createdAt: -1 }).lean();
  const reviewed = req.user.role === "Customer"
    ? await Review.find({ customer: req.user._id, booking: { $in: bookings.map(({ _id }) => _id) } }).select("booking").lean()
    : [];
  const reviewedIds = new Set(reviewed.map(({ booking }) => String(booking)));
  res.json({ bookings: bookings.map((booking) => ({ ...booking, hasReview: reviewedIds.has(String(booking._id)) })) });
}

export async function create(req, res) {
  const booking = await createBooking(req.user, req.body, req);
  const populated = await booking.populate("room", "roomNumber category");
  const io = req.app.get("io");
  if (io) {
    io.to(`user:${req.user.id}`).emit("booking:created", { booking: populated });
    io.to("role:Admin").to("role:Staff").emit("booking:created", { bookingId: booking.id, bookingRef: booking.bookingRef });
  }
  res.status(201).json({ booking: populated });
}

export async function cancel(req, res) {
  const filter = req.user.role === "Customer"
    ? { _id: req.params.id, customer: req.user._id }
    : { _id: req.params.id };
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
        { booking: booking._id, amountPaid: 0 },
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
    io.to(`user:${booking.customer}`).emit("booking:updated", { bookingId: booking.id, status: booking.status });
    io.to("role:Admin").to("role:Staff").emit("booking:updated", { bookingId: booking.id, status: booking.status });
  }
  res.json({ booking });
}

export async function updateStayStatus(req, res) {
  const session = await mongoose.startSession();
  let booking;
  const nextStatus = req.body.status;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findById(req.params.id).session(session);
      if (!booking) throw new AppError("Booking not found", 404);
      const allowed = booking.status === "Confirmed" && nextStatus === "Checked-In"
        || booking.status === "Checked-In" && nextStatus === "Checked-Out";
      if (!allowed) throw new AppError(`Cannot change booking status from ${booking.status} to ${nextStatus}`);

      if (nextStatus === "Checked-In") {
        const room = await Room.findOneAndUpdate(
          { _id: booking.room, status: "Available" },
          { $set: { status: "Occupied" } },
          { new: true, session },
        );
        if (!room) throw new AppError("Room is not available for check-in", 409);
        booking.actualCheckIn = new Date();
      } else {
        const room = await Room.findOneAndUpdate(
          { _id: booking.room, status: "Occupied" },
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
    io.to(`user:${booking.customer}`).emit("booking:updated", { bookingId: booking.id, status: booking.status });
    io.to("role:Admin").to("role:Staff").emit("booking:updated", { bookingId: booking.id, status: booking.status });
  }
  res.json({ booking });
}
