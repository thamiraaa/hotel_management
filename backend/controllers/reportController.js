import { Booking } from "../models/Booking.js";

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export async function exportBookings(req, res) {
  const filter = { tenantId: req.user.tenantId };
  if (req.user.role === "Customer") filter.customer = req.user._id;
  const bookings = await Booking.find(filter)
    .populate("customer", "name email")
    .populate("room", "roomNumber category")
    .sort({ createdAt: -1 })
    .lean();
  const columns = ["bookingRef", "guestName", "guestEmail", "roomNumber", "category", "checkIn", "checkOut", "status", "totalAmount", "amountPaid"];
  const rows = bookings.map((booking) => [
    booking.bookingRef, booking.customer?.name, booking.customer?.email, booking.room?.roomNumber,
    booking.room?.category, booking.checkIn?.toISOString().slice(0, 10),
    booking.checkOut?.toISOString().slice(0, 10), booking.status, booking.totalAmount, booking.amountPaid,
  ]);
  const csv = [columns, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  res.type("text/csv").attachment("hotelease-bookings.csv").send(csv);
}
