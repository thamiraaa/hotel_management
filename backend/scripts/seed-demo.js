import mongoose from "mongoose";
import { config } from "../config.js";
import { Room } from "../models/Room.js";

await mongoose.connect(config.MONGODB_URI);
if (await Room.exists({})) {
  await mongoose.disconnect();
  throw new Error("Rooms already exist; refusing to replace hotel inventory.");
}
await Room.insertMany([
  {
    roomNumber: "101",
    category: "Garden King",
    description: "A serene king room with garden views and a private reading nook.",
    nightlyRate: 189,
    maxOccupancy: 2,
    amenities: ["King bed", "Garden view", "Wi-Fi", "Breakfast"],
    floor: 1,
  },
  {
    roomNumber: "204",
    category: "Aurelia Suite",
    description: "A spacious suite with a separate sitting room and a deep soaking tub.",
    nightlyRate: 315,
    maxOccupancy: 3,
    amenities: ["King bed", "Lounge", "Soaking tub", "Wi-Fi"],
    floor: 2,
  },
  {
    roomNumber: "305",
    category: "Terrace Double",
    description: "A bright double room opening onto a private terrace.",
    nightlyRate: 229,
    maxOccupancy: 4,
    amenities: ["Two beds", "Private terrace", "Wi-Fi", "Breakfast"],
    floor: 3,
  },
]).then(() => mongoose.disconnect());
process.stdout.write("Demo rooms created.\n");
