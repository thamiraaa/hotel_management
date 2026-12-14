import mongoose from "mongoose";

const hotelSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, trim: true, default: "hotelease", index: true },
  name: { type: String, required: true, trim: true, maxlength: 150 },
  stars: { type: Number, required: true, min: 1, max: 5 },
  address: { type: String, required: true, trim: true, maxlength: 300 },
  city: { type: String, required: true, trim: true, maxlength: 100, index: true },
  country: { type: String, required: true, trim: true, maxlength: 100, index: true },
  lat: { type: Number, required: true, min: -90, max: 90 },
  lng: { type: Number, required: true, min: -180, max: 180 },
  images: {
    type: [{ url: { type: String, required: true }, alt: { type: String, default: "" } }],
    default: [],
  },
  guestPhotos: {
    type: [{ url: { type: String, required: true }, alt: { type: String, default: "" } }],
    default: [],
  },
  facilities: {
    type: [{ category: { type: String, required: true }, name: { type: String, required: true } }],
    default: [],
  },
  nearby: {
    type: [{ name: { type: String, required: true }, lat: { type: Number, required: true }, lng: { type: Number, required: true }, distanceKm: { type: Number, required: true, min: 0 } }],
    default: [],
  },
  policies: {
    checkIn: { type: String, default: "2:00 PM" },
    checkOut: { type: String, default: "11:00 AM" },
    cancellation: { type: String, default: "Flexible cancellation is available on selected rates." },
    children: { type: String, default: "Children are welcome." },
    pets: { type: String, default: "Contact the property before bringing a pet." },
    payment: { type: String, default: "Payment is handled securely through the property." },
  },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
}, { timestamps: true, strict: "throw" });

hotelSchema.index({ tenantId: 1, city: 1, name: 1 });
export const Hotel = mongoose.model("Hotel", hotelSchema);
