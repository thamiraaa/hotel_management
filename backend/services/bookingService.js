import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { Booking } from "../models/Booking.js";
import { Room } from "../models/Room.js";
import { Invoice } from "../models/Invoice.js";
import { Notification } from "../models/Notification.js";
import { audit } from "./auditService.js";
import { AppError } from "../utils/errors.js";

/*
 * Vulnerable vs Hardened (Business Rules & Server-Side Integrity):
 * Vulnerable:
 *   const totalAmount = req.body.totalAmount; // client-supplied price tampering!
 *   await Booking.create({ ...req.body });    // race condition allows double-booking on overlapping dates!
 * Hardened:
 *   1) Atomically bump room.bookingRevision inside a MongoDB transaction to serialize concurrent bookings.
 *   2) Reject any overlapping Confirmed/Checked-In booking (checkIn < requestedCheckOut && checkOut > requestedCheckIn).
 *   3) Compute nights, subtotal, 12% tax, and totalAmount strictly on the server from Room.nightlyRate.
 */
export async function createBooking(user, input, req) {
  const checkIn = new Date(`${input.checkIn}T00:00:00.000Z`);
  const checkOut = new Date(`${input.checkOut}T00:00:00.000Z`);
  if (checkOut <= checkIn) throw new AppError("Check-out must be after check-in");
  if (checkIn < new Date(new Date().toISOString().slice(0, 10))) throw new AppError("Check-in date cannot be in the past");

  const session = await mongoose.startSession();
  let created;
  try {
    await session.withTransaction(async () => {
      const room = await Room.findOneAndUpdate(
        { _id: input.roomId, tenantId: user.tenantId, status: { $ne: "Maintenance" } },
        { $inc: { bookingRevision: 1 } },
        { new: true, session },
      );
      if (!room) throw new AppError("Selected room is unavailable", 404);
      if (input.guests > room.maxOccupancy) throw new AppError("Guest count exceeds room occupancy");
      const conflict = await Booking.exists({
        room: room._id,
        status: { $in: ["Confirmed", "Checked-In"] },
        checkIn: { $lt: checkOut },
        checkOut: { $gt: checkIn },
      }).session(session);
      if (conflict) throw new AppError("Room is already booked for those dates", 409);

      const nights = Math.round((checkOut - checkIn) / 86400000);
      const subtotal = Number((room.nightlyRate * nights).toFixed(2));
      const taxAmount = Number((subtotal * 0.12).toFixed(2));
      const totalAmount = Number((subtotal + taxAmount).toFixed(2));
      [created] = await Booking.create([{
        bookingRef: `BK-${randomUUID().slice(0, 8).toUpperCase()}`,
        tenantId: user.tenantId,
        customer: user._id,
        room: room._id,
        checkIn,
        checkOut,
        guests: input.guests,
        nightlyRate: room.nightlyRate,
        subtotal,
        taxAmount,
        totalAmount,
        specialRequests: input.specialRequests,
      }], { session });
      await Invoice.create([{
        invoiceNumber: `INV-${randomUUID().slice(0, 8).toUpperCase()}`,
        tenantId: user.tenantId,
        booking: created._id,
        customer: user._id,
        subtotal,
        taxRate: 12,
        taxAmount,
        totalAmount,
        amountPaid: 0,
        balanceDue: totalAmount,
        status: "Unpaid",
        dueDate: checkIn,
      }], { session });
      await Notification.create([
        {
          tenantId: user.tenantId,
          user: user._id,
          targetRole: "Customer",
          title: "Reservation confirmed",
          message: `Your booking ${created.bookingRef} is confirmed.`,
          category: "success",
        },
        {
          tenantId: user.tenantId,
          targetRole: "Staff",
          title: "New reservation",
          message: `${created.bookingRef} requires front-desk attention.`,
          category: "info",
        },
      ], { session });
      await audit(req, "booking.created", "booking", created.id, {}, session);
    });
  } finally {
    await session.endSession();
  }
  if (!created) throw new AppError("Booking could not be created", 500);
  return created;
}
