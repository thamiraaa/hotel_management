import { Invoice } from "../models/Invoice.js";
import { AppError } from "../utils/errors.js";

export async function getInvoice(req, res) {
  const filter = { booking: req.params.bookingId };
  if (req.user.role === "Customer") filter.customer = req.user._id;
  const invoice = await Invoice.findOne(filter).populate({
    path: "booking",
    populate: { path: "room", select: "roomNumber category" },
  }).lean();
  if (!invoice) throw new AppError("Invoice not found", 404);
  res.json({ invoice });
}
