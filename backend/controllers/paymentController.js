import mongoose from "mongoose";
import { Booking } from "../models/Booking.js";
import { Invoice } from "../models/Invoice.js";
import { Payment } from "../models/Payment.js";
import { Notification } from "../models/Notification.js";
import { audit } from "../services/auditService.js";
import { AppError } from "../utils/errors.js";

export async function recordPayment(req, res) {
  const session = await mongoose.startSession();
  let payment;
  let amountDue;
  try {
    await session.withTransaction(async () => {
      const booking = await Booking.findOneAndUpdate(
        {
          _id: req.body.bookingId,
          status: { $ne: "Cancelled" },
          $expr: { $lte: ["$amountPaid", { $subtract: ["$totalAmount", req.body.amount] }] },
        },
        { $inc: { amountPaid: req.body.amount } },
        { new: true, session },
      );
      if (!booking) throw new AppError("Booking not found or payment exceeds the balance due", 409);
      [payment] = await Payment.create([{
        booking: booking._id,
        amount: req.body.amount,
        method: req.body.method,
        note: req.body.note || "",
        processedBy: req.user._id,
      }], { session });
      const invoice = await Invoice.findOne({ booking: booking._id }).session(session);
      if (!invoice) throw new AppError("Invoice record is missing", 500);
      invoice.amountPaid = booking.amountPaid;
      invoice.balanceDue = Number((booking.totalAmount - booking.amountPaid).toFixed(2));
      invoice.status = invoice.balanceDue === 0 ? "Paid" : "Partial";
      await invoice.save({ session });
      amountDue = invoice.balanceDue;
      await Notification.create([{
        targetRole: "Admin",
        title: "Payment recorded",
        message: `A ${req.body.method} ledger payment of ${req.body.amount.toFixed(2)} was recorded.`,
        category: "success",
      }], { session });
      await audit(req, "payment.recorded", "payment", payment.id, { amount: payment.amount }, session);
    });
  } finally {
    await session.endSession();
  }
  res.status(201).json({ payment, amountDue });
}

export async function refundPayment(req, res) {
  const session = await mongoose.startSession();
  let payment;
  try {
    await session.withTransaction(async () => {
      payment = await Payment.findOne({ _id: req.params.id, status: "Completed" }).session(session);
      if (!payment) throw new AppError("Completed payment was not found", 404);
      payment.status = "Refunded";
      payment.note = [payment.note, `Refund: ${req.body.reason}`].filter(Boolean).join(" | ").slice(0, 500);
      await payment.save({ session });

      const booking = await Booking.findById(payment.booking).session(session);
      if (!booking) throw new AppError("Booking not found", 404);
      if (booking.amountPaid < payment.amount) throw new AppError("Payment ledger is inconsistent", 409);
      booking.amountPaid = Number((booking.amountPaid - payment.amount).toFixed(2));
      await booking.save({ session });

      const invoice = await Invoice.findOne({ booking: booking._id }).session(session);
      if (!invoice) throw new AppError("Invoice record is missing", 500);
      invoice.amountPaid = booking.amountPaid;
      invoice.balanceDue = Number(Math.max(0, invoice.totalAmount - booking.amountPaid).toFixed(2));
      invoice.status = booking.amountPaid === 0 ? "Refunded" : invoice.balanceDue === 0 ? "Paid" : "Partial";
      await invoice.save({ session });
      await Notification.create([{
        targetRole: "Admin",
        title: "Payment refunded",
        message: `A ledger payment of ${payment.amount.toFixed(2)} was refunded.`,
        category: "warning",
      }], { session });
      await audit(req, "payment.refunded", "payment", payment.id, { amount: payment.amount }, session);
    });
  } finally {
    await session.endSession();
  }
  res.json({ payment });
}
