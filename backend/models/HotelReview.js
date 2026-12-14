import mongoose from "mongoose";

const hotelReviewSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, index: true },
  hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewerName: { type: String, required: true, trim: true, maxlength: 100 },
  country: { type: String, trim: true, maxlength: 100, default: "" },
  travelerType: { type: String, enum: ["Couple", "Family", "Solo", "Business", "Friends"], default: "Couple" },
  rating: { type: Number, required: true, min: 1, max: 10 },
  service: { type: Number, required: true, min: 1, max: 10 },
  value: { type: Number, required: true, min: 1, max: 10 },
  cleanliness: { type: Number, required: true, min: 1, max: 10 },
  facilities: { type: Number, required: true, min: 1, max: 10 },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  comment: { type: String, required: true, trim: true, maxlength: 2000 },
  helpfulVotes: { type: Number, default: 0, min: 0 },
  helpfulVoters: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  verified: { type: Boolean, default: false },
  guestPhoto: { type: String, trim: true, maxlength: 2000, default: "" },
  seedKey: { type: String, trim: true, default: undefined },
}, { timestamps: true, strict: "throw" });

hotelReviewSchema.index({ hotel: 1, createdAt: -1 });
hotelReviewSchema.index({ hotel: 1, seedKey: 1 }, {
  unique: true,
  partialFilterExpression: { seedKey: { $type: "string" } },
});
export const HotelReview = mongoose.model("HotelReview", hotelReviewSchema);
