import bcrypt from "bcryptjs";
import dns from "node:dns";
import mongoose from "mongoose";
import { config } from "../config.js";
import { Booking } from "../models/Booking.js";
import { KnowledgeChunk } from "../models/KnowledgeChunk.js";
import { Review } from "../models/Review.js";
import { Room } from "../models/Room.js";
import { User } from "../models/User.js";

if (config.DNS_SERVERS.length) dns.setServers(config.DNS_SERVERS);

const gallerySet = [
  "/images/suite-hero.svg",
  "/images/garden-king.svg",
  "/images/lounge-nook.svg",
  "/images/soaking-bath.svg",
  "/images/terrace-view.svg",
  "/images/horizon-desk.svg",
  "/images/dining-corner.svg",
];

await mongoose.connect(config.MONGODB_URI);
if (await Room.exists({ tenantId: config.TENANT_ID })) {
  await mongoose.disconnect();
  throw new Error("Rooms already exist; refusing to replace hotel inventory.");
}

const rooms = await Room.insertMany([
  {
    tenantId: config.TENANT_ID,
    roomNumber: "101",
    category: "Garden King",
    description: "A serene king room with garden views, warm timber accents, and a private reading nook.",
    nightlyRate: 189,
    maxOccupancy: 2,
    amenities: ["King bed", "Garden view", "Wi-Fi", "Breakfast", "Reading nook", "Rain shower"],
    imageUrl: "/images/garden-king.svg",
    imageUrls: ["/images/garden-king.svg", ...gallerySet.filter((img) => img !== "/images/garden-king.svg")],
    floor: 1,
  },
  {
    tenantId: config.TENANT_ID,
    roomNumber: "204",
    category: "Aurelia Suite",
    description: "A spacious signature suite with a separate sitting lounge and a deep marble soaking tub.",
    nightlyRate: 315,
    maxOccupancy: 3,
    amenities: ["King bed", "Lounge", "Soaking tub", "Wi-Fi", "Espresso bar", "Late check-out"],
    imageUrl: "/images/suite-hero.svg",
    imageUrls: gallerySet,
    floor: 2,
  },
  {
    tenantId: config.TENANT_ID,
    roomNumber: "305",
    category: "Terrace Double",
    description: "A bright double room opening onto a private sunset terrace overlooking the courtyard.",
    nightlyRate: 229,
    maxOccupancy: 4,
    amenities: ["Two queen beds", "Private terrace", "Wi-Fi", "Breakfast", "Outdoor seating"],
    imageUrl: "/images/terrace-view.svg",
    imageUrls: ["/images/terrace-view.svg", ...gallerySet.filter((img) => img !== "/images/terrace-view.svg")],
    floor: 3,
  },
  {
    tenantId: config.TENANT_ID,
    roomNumber: "401",
    category: "Horizon Deluxe",
    description: "A refined high-floor room with city skyline views and an ergonomic executive work space.",
    nightlyRate: 259,
    maxOccupancy: 2,
    amenities: ["King bed", "City view", "Work desk", "Wi-Fi", "Acoustic glazing"],
    imageUrl: "/images/horizon-desk.svg",
    imageUrls: ["/images/horizon-desk.svg", ...gallerySet.filter((img) => img !== "/images/horizon-desk.svg")],
    floor: 4,
  },
  {
    tenantId: config.TENANT_ID,
    roomNumber: "402",
    category: "Family Retreat",
    description: "A flexible family suite with connected sleeping areas, dining corner, and generous storage.",
    nightlyRate: 289,
    maxOccupancy: 4,
    amenities: ["Queen beds", "Family space", "Wi-Fi", "Breakfast", "Dining corner"],
    imageUrl: "/images/dining-corner.svg",
    imageUrls: ["/images/dining-corner.svg", ...gallerySet.filter((img) => img !== "/images/dining-corner.svg")],
    floor: 4,
  },
  {
    tenantId: config.TENANT_ID,
    roomNumber: "501",
    category: "Panorama Suite",
    description: "Our top-floor sanctuary with panoramic city views, private dining corner, and soaking bath.",
    nightlyRate: 389,
    maxOccupancy: 4,
    amenities: ["King bed", "Panoramic view", "Dining corner", "Soaking tub", "Concierge priority"],
    imageUrl: "/images/lounge-nook.svg",
    imageUrls: ["/images/lounge-nook.svg", ...gallerySet.filter((img) => img !== "/images/lounge-nook.svg")],
    floor: 5,
  },
]);

let demoGuest = await User.findOne({ email: "demo.guest@hotelease.test" });
if (!demoGuest) {
  demoGuest = await User.create({
    email: "demo.guest@hotelease.test",
    name: "Demo Guest",
    passwordHash: await bcrypt.hash("DemoStrong123!", 12),
    role: "Customer",
    tenantId: config.TENANT_ID,
  });
}

const checkOut = new Date();
checkOut.setUTCHours(0, 0, 0, 0);
const checkIn = new Date(checkOut);
checkIn.setUTCDate(checkIn.getUTCDate() - 2);

const demoSeeds = [
  {
    ref: "BK-DEMO-001",
    room: rooms[0],
    rating: 5,
    serviceRating: 5,
    cleanlinessRating: 5,
    facilitiesRating: 4,
    valueRating: 5,
    title: "Quiet garden mornings and spotless room",
    comment: "The reading nook overlooking the garden was peaceful and the front desk team made arrival effortless.",
  },
  {
    ref: "BK-DEMO-002",
    room: rooms[1],
    rating: 5,
    serviceRating: 5,
    cleanlinessRating: 5,
    facilitiesRating: 5,
    valueRating: 4,
    title: "Soaking tub and spacious lounge felt restorative",
    comment: "Having a separate sitting area for evening tea and a deep tub made our weekend stay memorable.",
  },
  {
    ref: "BK-DEMO-003",
    room: rooms[2],
    rating: 4,
    serviceRating: 5,
    cleanlinessRating: 5,
    facilitiesRating: 4,
    valueRating: 5,
    title: "Breezy terrace and generous breakfast",
    comment: "Loved stepping onto the terrace at sunset. Great value for a family of three.",
  },
];

for (let i = 0; i < demoSeeds.length; i += 1) {
  const item = demoSeeds[i];
  const itemOut = new Date(checkOut);
  itemOut.setUTCDate(itemOut.getUTCDate() - i * 3);
  const itemIn = new Date(itemOut);
  itemIn.setUTCDate(itemIn.getUTCDate() - 2);
  const booking = await Booking.findOneAndUpdate(
    { bookingRef: item.ref },
    {
      tenantId: config.TENANT_ID,
      bookingRef: item.ref,
      customer: demoGuest._id,
      room: item.room._id,
      checkIn: itemIn,
      checkOut: itemOut,
      guests: 2,
      nightlyRate: item.room.nightlyRate,
      subtotal: item.room.nightlyRate * 2,
      taxAmount: Number((item.room.nightlyRate * 2 * 0.12).toFixed(2)),
      totalAmount: Number((item.room.nightlyRate * 2 * 1.12).toFixed(2)),
      status: "Checked-Out",
    },
    { upsert: true, setDefaultsOnInsert: true, new: true, runValidators: true },
  );
  await Review.findOneAndUpdate(
    { booking: booking._id },
    {
      tenantId: config.TENANT_ID,
      booking: booking._id,
      customer: demoGuest._id,
      rating: item.rating,
      serviceRating: item.serviceRating,
      cleanlinessRating: item.cleanlinessRating,
      facilitiesRating: item.facilitiesRating,
      valueRating: item.valueRating,
      title: item.title,
      comment: item.comment,
    },
    { upsert: true, setDefaultsOnInsert: true, runValidators: true },
  );
}

const existingPolicyCount = await KnowledgeChunk.countDocuments({ tenantId: config.TENANT_ID });
if (existingPolicyCount === 0) {
  await KnowledgeChunk.insertMany([
    {
      tenantId: config.TENANT_ID,
      source: "Check-in & Check-out Policy",
      text: "Standard check-in begins at 2:00 PM local time and check-out is at 11:00 AM. Early check-in or late check-out can be requested through the front desk subject to room availability. Valid government-issued photo identification is required at arrival.",
      embedding: [],
    },
    {
      tenantId: config.TENANT_ID,
      source: "Cancellation & Billing Policy",
      text: "Confirmed reservations may be cancelled from the My Stays dashboard prior to check-in. Room rates are calculated per night with a 12% local hospitality tax. HotelEase records payments on the front-desk ledger and does not store card numbers online.",
      embedding: [],
    },
    {
      tenantId: config.TENANT_ID,
      source: "Amenities & Dining Guide",
      text: "Complimentary high-speed Wi-Fi is included across all guest rooms and lounges. Breakfast is served daily from 7:00 AM to 10:30 AM in the Courtyard Dining Room, and quiet hours run from 10:30 PM to 7:00 AM.",
      embedding: [],
    },
  ]);
}

await mongoose.disconnect();
process.stdout.write("Demo rooms, guest, bookings, reviews, and policy knowledge created.\n");
