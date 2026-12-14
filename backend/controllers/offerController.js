import { Offer } from "../models/Offer.js";
import { AppError } from "../utils/errors.js";
import { audit } from "../services/auditService.js";

export async function listOffers(req, res) {
  const offers = await Offer.find({ tenantId: req.user.tenantId }).sort({ createdAt: -1 }).lean();
  res.json({ offers });
}

export async function createOffer(req, res) {
  const offer = await Offer.create({ ...req.body, tenantId: req.user.tenantId });
  await audit(req, "offer.created", "offer", offer.id);
  res.status(201).json({ offer });
}

export async function updateOffer(req, res) {
  const offer = await Offer.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.user.tenantId },
    req.body,
    { new: true, runValidators: true },
  );
  if (!offer) throw new AppError("Offer not found", 404);
  await audit(req, "offer.updated", "offer", offer.id);
  res.json({ offer });
}
