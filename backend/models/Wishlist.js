import mongoose from "mongoose";

const wishlistSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true, index: true },
}, { timestamps: true, strict: "throw" });

wishlistSchema.index({ tenantId: 1, user: 1, hotel: 1 }, { unique: true });
export const Wishlist = mongoose.model("Wishlist", wishlistSchema);
