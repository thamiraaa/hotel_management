import dns from "node:dns";
import mongoose from "mongoose";
import { config } from "../config.js";
import { Hotel } from "../models/Hotel.js";
import { HotelReview } from "../models/HotelReview.js";
import { Room } from "../models/Room.js";

if (config.DNS_SERVERS.length) dns.setServers(config.DNS_SERVERS);

const properties = [
  ["Aurelia House Bengaluru", "Bengaluru", "India", 12.9716, 77.5946, "A calm city retreat with considered spaces, attentive hosting, and easy access to Bengaluru's gardens and dining."],
  ["Harbourlight Kochi", "Kochi", "India", 9.9312, 76.2673, "A relaxed waterfront stay inspired by Kochi's layered history, local art, and slow coastal mornings."],
  ["The Amber Courtyard", "Jaipur", "India", 26.9124, 75.7873, "A welcoming courtyard hotel for discovering Jaipur's craft, architecture, and vibrant food scene."],
  ["Cedar & Sea", "Mumbai", "India", 19.076, 72.8777, "A thoughtful urban base with warm service, restful rooms, and the energy of Mumbai close by."],
  ["Monsoon Grove", "Goa", "India", 15.2993, 74.124, "A leafy coastal hideaway designed for unhurried afternoons, breezy balconies, and local seafood."],
  ["Lakehouse Udaipur", "Udaipur", "India", 24.5854, 73.7125, "A tranquil lakeside stay with sunlit rooms and a front-row seat to Udaipur's historic old town."],
  ["Pine & Peak Shimla", "Shimla", "India", 31.1048, 77.1734, "A highland retreat with crisp mountain air, generous lounge spaces, and thoughtful family comforts."],
  ["The Nizam's Veranda", "Hyderabad", "India", 17.385, 78.4867, "An easygoing city hotel pairing contemporary comfort with Hyderabad's storied food and culture."],
  ["Marina House Chennai", "Chennai", "India", 13.0827, 80.2707, "A bright coastal base with welcoming service, quiet rooms, and Chennai's shoreline within reach."],
  ["Juniper Court Delhi", "New Delhi", "India", 28.6139, 77.209, "A restful, well-connected stay for discovering Delhi's museums, markets, and historic neighbourhoods."],
];
const facilityNames = [
  ["Dining", "All-day dining"], ["Dining", "Breakfast"], ["Wellness", "Fitness room"],
  ["Wellness", "Spa treatments"], ["Connectivity", "Complimentary Wi-Fi"],
  ["Services", "24-hour front desk"], ["Services", "Airport transfers"], ["Accessibility", "Step-free access"],
];
const roomTypes = [
  ["Garden King", "A restful king room with a quiet corner and generous natural light.", 145, 2, ["King bed", "Wi-Fi", "Rain shower"]],
  ["City View Deluxe", "A comfortable high-floor room with a work desk and wide city views.", 185, 2, ["Queen bed", "Work desk", "Wi-Fi"]],
  ["Family Retreat", "A flexible suite with extra space for family time and easy mornings.", 245, 4, ["Two queen beds", "Breakfast", "Lounge"]],
];
const countries = ["India", "United Kingdom", "Singapore", "Australia", "Canada", "Germany", "Japan", "France"];
const travelers = ["Couple", "Family", "Solo", "Business", "Friends"];
const comments = [
  "This sample feedback highlights a warm welcome and a comfortable, quiet room.",
  "An illustrative guest note about the convenient location and thoughtful breakfast.",
  "A demo stay comment mentioning clean spaces and helpful front-desk service.",
  "Sample traveler feedback: the room felt restful and the team made arrival easy.",
  "An example review praising the relaxed atmosphere and convenient amenities.",
];
await mongoose.connect(config.MONGODB_URI);
let roomsCreated = 0;
let reviewsCreated = 0;
try {
  for (let index = 0; index < properties.length; index += 1) {
    const [name, city, country, lat, lng, description] = properties[index];
    const images = Array.from({ length: 7 }, (_, imageIndex) => ({
      url: `https://picsum.photos/seed/hotelease-${index + 1}-${imageIndex + 1}/1200/800`,
      alt: `${name} hotel view ${imageIndex + 1}`,
    }));
    const guestPhotos = Array.from({ length: 61 }, (_, photoIndex) => ({
      url: `https://picsum.photos/seed/hotelease-guest-${index + 1}-${photoIndex + 1}/800/600`,
      alt: `Sample guest photo ${photoIndex + 1} at ${name}`,
    }));
    const hotel = await Hotel.findOneAndUpdate(
      { tenantId: config.TENANT_ID, name },
      {
        $set: {
          stars: 4 + (index % 2),
          address: `${100 + index} ${["Garden", "Harbour", "Market", "Palm", "Lake"][index % 5]} Road, ${city}`,
          city, country, lat, lng, images, guestPhotos, description,
          facilities: facilityNames.map(([category, facilityName]) => ({ category, name: facilityName })),
          nearby: [
            { name: `${city} heritage quarter`, lat: lat + 0.006, lng: lng + 0.004, distanceKm: 1.2 },
            { name: `${city} central gardens`, lat: lat - 0.007, lng: lng + 0.003, distanceKm: 1.8 },
            { name: `${city} arts and culture centre`, lat: lat + 0.002, lng: lng - 0.008, distanceKm: 2.4 },
          ],
          policies: {
            checkIn: "2:00 PM",
            checkOut: "11:00 AM",
            cancellation: "Free cancellation is available until 48 hours before arrival on flexible rates.",
            children: "Children of all ages are welcome; children under 6 stay free when sharing existing beds.",
            pets: "Pets are not permitted in guest rooms. Contact the property for assistance animals.",
            payment: "Major cards and secure online payments are accepted; cash is not stored or processed by HotelEase.",
          },
        },
        $setOnInsert: { tenantId: config.TENANT_ID },
      },
      { upsert: true, returnDocument: "after", runValidators: true },
    );

    for (let roomIndex = 0; roomIndex < roomTypes.length; roomIndex += 1) {
      const [category, roomDescription, nightlyRate, maxOccupancy, amenities] = roomTypes[roomIndex];
      const roomNumber = `HE${String(index + 1).padStart(2, "0")}-${101 + roomIndex}`;
      const room = await Room.findOneAndUpdate(
        { roomNumber },
        {
          $set: {
            tenantId: config.TENANT_ID,
            hotel: hotel._id,
            category,
            description: roomDescription,
            nightlyRate,
            maxOccupancy,
            amenities,
            imageUrl: images[roomIndex].url,
            imageUrls: images.slice(0, 5).map((image) => image.url),
            floor: roomIndex + 1,
          },
          $setOnInsert: { roomNumber, status: "Available" },
        },
        { upsert: true, returnDocument: "after", runValidators: true },
      );
      if (room) roomsCreated += 1;
    }

    for (let reviewIndex = 0; reviewIndex < 12; reviewIndex += 1) {
      const score = 7 + ((index * 3 + reviewIndex * 7) % 4);
      const seedKey = `demo-${index + 1}-${reviewIndex + 1}`;
      const review = await HotelReview.findOneAndUpdate(
        { hotel: hotel._id, seedKey },
        {
          $setOnInsert: {
            tenantId: config.TENANT_ID,
            reviewerName: `Sample traveler ${String(reviewIndex + 1).padStart(2, "0")}`,
            country: countries[(index + reviewIndex) % countries.length],
            travelerType: travelers[(index + reviewIndex) % travelers.length],
            rating: score,
            service: Math.min(10, score + (reviewIndex % 2)),
            value: Math.max(6, score - (reviewIndex % 3)),
            cleanliness: Math.min(10, score + ((reviewIndex + 1) % 2)),
            facilities: Math.max(6, score - (reviewIndex % 2)),
            title: "Illustrative demo stay feedback",
            comment: comments[(index + reviewIndex) % comments.length],
            helpfulVotes: (index + reviewIndex) % 9,
            verified: false,
            seedKey,
          },
        },
        { upsert: true, returnDocument: "after", runValidators: true },
      );
      if (review) reviewsCreated += 1;
    }
  }
} finally {
  await mongoose.disconnect();
}

process.stdout.write(`Hotel demo data ready: ${properties.length} hotels, ${roomsCreated} rooms checked, ${reviewsCreated} sample reviews checked.\n`);
