import { Booking } from "../models/Booking.js";
import { Review } from "../models/Review.js";
import { audit } from "../services/auditService.js";
import { AppError } from "../utils/errors.js";
import { config } from "../config.js";
import { Room } from "../models/Room.js";

export async function listReviews(req, res) {
  const query = req.validatedQuery || req.query;
  let filter = { tenantId: config.TENANT_ID };
  if (query.roomId) {
    const bookings = await Booking.find({
      room: query.roomId,
      tenantId: config.TENANT_ID,
    }).select("_id").lean();
    filter.booking = { $in: bookings.map(({ _id }) => _id) };
  }
  const reviews = await Review.find(filter)
    .populate("customer", "name")
    .populate("booking", "room")
    .sort({ createdAt: -1 }).limit(100).lean();
  res.json({ reviews });
}

export async function createReview(req, res) {
  const booking = await Booking.findOne({
    _id: req.body.bookingId,
    customer: req.user._id,
    tenantId: req.user.tenantId,
  });
  if (!booking || booking.status !== "Checked-Out") {
    throw new AppError("Only guests with a checked-out booking can review a stay", 403);
  }
  // WAPT B.1: the booking must belong to this authenticated customer before review creation.
  const review = await Review.create({
    tenantId: req.user.tenantId,
    booking: booking._id,
    customer: req.user._id,
    rating: req.body.rating,
    serviceRating: req.body.serviceRating,
    cleanlinessRating: req.body.cleanlinessRating,
    facilitiesRating: req.body.facilitiesRating,
    valueRating: req.body.valueRating,
    title: req.body.title,
    comment: req.body.comment,
    hotel: (await Room.findOne({ _id: booking.room, tenantId: req.user.tenantId }).select("hotel").lean())?.hotel || null,
  });
  await audit(req, "review.created", "review", review.id);
  res.status(201).json({ review });
}

export async function respondToReview(req, res) {
  const review = await Review.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.user.tenantId },
    { $set: { staffResponse: req.body.response } },
    { new: true, runValidators: true },
  );
  if (!review) throw new AppError("Review not found", 404);
  await audit(req, "review.responded", "review", review.id);
  res.json({ review });
}
