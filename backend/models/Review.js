import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", unique: true, required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", default: null, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  serviceRating: { type: Number, min: 1, max: 5 },
  cleanlinessRating: { type: Number, min: 1, max: 5 },
  facilitiesRating: { type: Number, min: 1, max: 5 },
  valueRating: { type: Number, min: 1, max: 5 },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  comment: { type: String, required: true, trim: true, maxlength: 2000 },
  staffResponse: { type: String, trim: true, maxlength: 2000, default: "" },
  country: { type: String, trim: true, maxlength: 100, default: "" },
  travelerType: { type: String, enum: ["Couple", "Family", "Solo", "Business", "Friends"], default: "Couple" },
  helpfulVotes: { type: Number, default: 0, min: 0 },
  helpfulVoters: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  verified: { type: Boolean, default: true },
}, { timestamps: true, strict: "throw" });

export const Review = mongoose.model("Review", reviewSchema);
