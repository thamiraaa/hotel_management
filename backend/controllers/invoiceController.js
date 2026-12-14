import { Invoice } from "../models/Invoice.js";
import { AppError } from "../utils/errors.js";

export async function listInvoices(req, res) {
  const invoices = await Invoice.find({ tenantId: req.user.tenantId })
    .populate({
      path: "booking",
      select: "bookingRef checkIn checkOut status room",
      populate: { path: "room", select: "roomNumber category" },
    })
    .populate("customer", "name email")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.json({ invoices });
}

export async function getInvoice(req, res) {
  const filter = { booking: req.params.bookingId };
  // WAPT B.1/B.9: invoices are tenant-scoped and customers can read only their own booking.
  filter.tenantId = req.user.tenantId;
  if (req.user.role === "Customer") filter.customer = req.user._id;
  const invoice = await Invoice.findOne(filter).populate({
    path: "booking",
    populate: { path: "room", select: "roomNumber category" },
  }).lean();
  if (!invoice) throw new AppError("Invoice not found", 404);
  res.json({ invoice });
}
