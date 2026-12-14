import { Booking } from "../models/Booking.js";
import { Hotel } from "../models/Hotel.js";
import { HotelReview } from "../models/HotelReview.js";
import { Review } from "../models/Review.js";
import { Room } from "../models/Room.js";
import { Wishlist } from "../models/Wishlist.js";
import { audit } from "../services/auditService.js";
import { AppError } from "../utils/errors.js";
import { config } from "../config.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function normalizedLegacyReview(review) {
  const scale = (value) => Number(value || review.rating) * 2;
  return {
    _id: review._id,
    reviewerName: review.customer?.name || "Hotel guest",
    country: review.country || "",
    travelerType: review.travelerType || "Couple",
    rating: scale(review.rating),
    service: scale(review.serviceRating),
    value: scale(review.valueRating),
    cleanliness: scale(review.cleanlinessRating),
    facilities: scale(review.facilitiesRating),
    title: review.title,
    comment: review.comment,
    helpfulVotes: review.helpfulVotes || 0,
    verified: review.verified !== false,
    createdAt: review.createdAt,
    source: "booking",
  };
}

async function reviewsForHotel(hotelId, tenantId) {
  const [hotelReviews, legacyReviews] = await Promise.all([
    HotelReview.find({ hotel: hotelId, tenantId }).sort({ createdAt: -1 }).limit(5000).lean(),
    Review.find({ hotel: hotelId, tenantId })
      .populate("customer", "name")
      .sort({ createdAt: -1 }).limit(5000).lean(),
  ]);
  return [
    ...hotelReviews.map((review) => ({ ...review, source: "hotel" })),
    ...legacyReviews.map(normalizedLegacyReview),
  ];
}

function calculateScores(reviews) {
  const average = (field) => reviews.length
    ? Number((reviews.reduce((sum, review) => sum + Number(review[field] || 0), 0) / reviews.length).toFixed(1))
    : 0;
  return {
    score: average("rating"),
    count: reviews.length,
    service: average("service"),
    value: average("value"),
    cleanliness: average("cleanliness"),
    facilitiesScore: average("facilities"),
  };
}

export async function searchHotels(req, res) {
  const { q } = req.validatedQuery;
  const filter = { tenantId: config.TENANT_ID };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: pattern }, { city: pattern }, { country: pattern }, { address: pattern }];
  }
  const hotels = await Hotel.find(filter).sort({ city: 1, name: 1 }).limit(30).lean();
  const hotelCounts = await Promise.all(hotels.map(async (hotel) => ({
    hotelId: hotel._id,
    cityCount: await Hotel.countDocuments({ tenantId: config.TENANT_ID, city: hotel.city }),
    countryCount: await Hotel.countDocuments({ tenantId: config.TENANT_ID, country: hotel.country }),
  })));
  const counts = new Map(hotelCounts.map((item) => [String(item.hotelId), item]));
  res.json({
    hotels: hotels.map((hotel) => ({
      ...hotel,
      cityHotelCount: counts.get(String(hotel._id))?.cityCount || 0,
      countryHotelCount: counts.get(String(hotel._id))?.countryCount || 0,
    })),
  });
}

export async function suggestHotels(req, res) {
  const q = req.validatedQuery.q;
  const pattern = new RegExp(escapeRegex(q), "i");
  const suggestions = await Hotel.find({
    tenantId: config.TENANT_ID,
    $or: [{ name: pattern }, { city: pattern }, { country: pattern }],
  }).select("name city country").sort({ city: 1, name: 1 }).limit(8).lean();
  res.json({ suggestions });
}

export async function getHotel(req, res) {
  const hotel = await Hotel.findOne({ _id: req.params.id, tenantId: config.TENANT_ID }).lean();
  if (!hotel) throw new AppError("Hotel not found", 404);
  const reviews = await reviewsForHotel(hotel._id, config.TENANT_ID);
  const scores = calculateScores(reviews);
  const [countryHotelCount, cityHotelCount, guestPhotoCount, isWishlisted] = await Promise.all([
    Hotel.countDocuments({ tenantId: config.TENANT_ID, country: hotel.country }),
    Hotel.countDocuments({ tenantId: config.TENANT_ID, city: hotel.city }),
    HotelReview.countDocuments({ tenantId: config.TENANT_ID, hotel: hotel._id, guestPhoto: { $exists: true, $ne: "" } }),
    req.user
      ? Wishlist.exists({ tenantId: req.user.tenantId, user: req.user._id, hotel: hotel._id })
      : false,
  ]);
  res.json({
    hotel: {
      ...hotel,
      ...scores,
      countryHotelCount,
      cityHotelCount,
      guestPhotoCount: Math.max(hotel.guestPhotos?.length || 0, guestPhotoCount),
      isWishlisted: Boolean(isWishlisted),
    },
  });
}

export async function listHotelReviews(req, res) {
  const { id } = req.params;
  const { page, limit, sort, travelerType, minScore } = req.validatedQuery;
  const hotel = await Hotel.exists({ _id: id, tenantId: config.TENANT_ID });
  if (!hotel) throw new AppError("Hotel not found", 404);
  let reviews = await reviewsForHotel(id, config.TENANT_ID);
  if (travelerType) reviews = reviews.filter((review) => review.travelerType === travelerType);
  if (minScore) reviews = reviews.filter((review) => review.rating >= minScore);
  reviews.sort((a, b) => sort === "highest"
    ? b.rating - a.rating || new Date(b.createdAt) - new Date(a.createdAt)
    : new Date(b.createdAt) - new Date(a.createdAt));
  const total = reviews.length;
  const start = (page - 1) * limit;
  res.json({ reviews: reviews.slice(start, start + limit), page, pages: Math.ceil(total / limit), total });
}

export async function listHotelRooms(req, res) {
  const hotel = await Hotel.exists({ _id: req.params.id, tenantId: config.TENANT_ID });
  if (!hotel) throw new AppError("Hotel not found", 404);
  const { checkIn, checkOut, guests } = req.validatedQuery;
  const filter = {
    tenantId: config.TENANT_ID,
    hotel: req.params.id,
    status: { $in: ["Available", "Occupied"] },
  };
  if (guests) filter.maxOccupancy = { $gte: guests };
  if (checkIn && checkOut) {
    const start = new Date(`${checkIn}T00:00:00.000Z`);
    const end = new Date(`${checkOut}T00:00:00.000Z`);
    if (end <= start) throw new AppError("Check-out must be after check-in");
    const reservedRooms = await Booking.distinct("room", {
      tenantId: config.TENANT_ID,
      status: { $in: ["Confirmed", "Checked-In"] },
      checkIn: { $lt: end },
      checkOut: { $gt: start },
    });
    filter._id = { $nin: reservedRooms };
  }
  const rooms = await Room.find(filter).sort({ nightlyRate: 1, roomNumber: 1 }).lean();
  res.json({ rooms });
}

export async function createHotelReview(req, res) {
  const hotel = await Hotel.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
  if (!hotel) throw new AppError("Hotel not found", 404);
  const booking = await Booking.findOne({
    _id: req.body.bookingId,
    customer: req.user._id,
    tenantId: req.user.tenantId,
    status: "Checked-Out",
  }).populate("room", "hotel");
  if (!booking || String(booking.room?.hotel) !== String(hotel._id)) {
    throw new AppError("Only guests with a completed stay at this hotel can review it", 403);
  }
  const review = await Review.create({
    tenantId: req.user.tenantId,
    booking: booking._id,
    customer: req.user._id,
    hotel: hotel._id,
    rating: req.body.rating,
    serviceRating: req.body.serviceRating,
    cleanlinessRating: req.body.cleanlinessRating,
    facilitiesRating: req.body.facilitiesRating,
    valueRating: req.body.valueRating,
    title: req.body.title,
    comment: req.body.comment,
    verified: true,
  });
  await audit(req, "hotel.review.created", "review", review.id);
  res.status(201).json({ review });
}

export async function voteHelpful(req, res) {
  const update = {
    $addToSet: { helpfulVoters: req.user._id },
    $inc: { helpfulVotes: 1 },
  };
  const filter = { _id: req.params.reviewId, hotel: req.params.id, tenantId: req.user.tenantId, helpfulVoters: { $ne: req.user._id } };
  let review = await HotelReview.findOneAndUpdate(filter, update, { new: true });
  if (!review) {
    const alreadyVoted = await HotelReview.findOne({
      _id: req.params.reviewId, hotel: req.params.id, tenantId: req.user.tenantId,
      helpfulVoters: req.user._id,
    }).select("helpfulVotes");
    if (alreadyVoted) return res.json({ helpfulVotes: alreadyVoted.helpfulVotes, alreadyVoted: true });
    review = await Review.findOneAndUpdate(filter, update, { new: true });
  }
  if (!review) throw new AppError("Review not found", 404);
  await audit(req, "hotel.review.helpful", "review", review.id);
  res.json({ helpfulVotes: review.helpfulVotes, alreadyVoted: false });
}

export async function listWishlist(req, res) {
  const items = await Wishlist.find({ tenantId: req.user.tenantId, user: req.user._id })
    .populate({ path: "hotel", match: { tenantId: req.user.tenantId }, select: "name city country images stars" })
    .lean();
  res.json({ hotels: items.map((item) => item.hotel).filter(Boolean) });
}

export async function addWishlist(req, res) {
  const hotel = await Hotel.exists({ _id: req.params.hotelId, tenantId: req.user.tenantId });
  if (!hotel) throw new AppError("Hotel not found", 404);
  await Wishlist.updateOne(
    { tenantId: req.user.tenantId, user: req.user._id, hotel: req.params.hotelId },
    { $setOnInsert: { tenantId: req.user.tenantId, user: req.user._id, hotel: req.params.hotelId } },
    { upsert: true },
  );
  await audit(req, "wishlist.hotel.added", "hotel", req.params.hotelId);
  res.status(201).json({ saved: true });
}

export async function removeWishlist(req, res) {
  await Wishlist.deleteOne({ tenantId: req.user.tenantId, user: req.user._id, hotel: req.params.hotelId });
  await audit(req, "wishlist.hotel.removed", "hotel", req.params.hotelId);
  res.json({ saved: false });
}
