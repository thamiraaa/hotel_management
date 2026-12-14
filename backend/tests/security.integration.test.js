import { beforeAll, afterAll, beforeEach, describe, expect, test } from "@jest/globals";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-only-secret-that-is-at-least-thirty-two-characters";
process.env.FRONTEND_ORIGINS = "http://localhost:5173";

const configuredTestUri = process.env.MONGODB_TEST_URI;
const databaseTests = configuredTestUri ? describe : describe.skip;

let request;
let mongoose;
let User;
let Room;
let Hotel;
let HotelReview;
let Wishlist;
let app;
let testDatabaseName;

databaseTests("MongoDB security integration", () => {
  beforeAll(async () => {
    const parsedUri = new URL(configuredTestUri);
    const baseName = parsedUri.pathname.replace(/^\/+/, "");
    if (!baseName || !/test/i.test(baseName)) {
      throw new Error("MONGODB_TEST_URI must name a dedicated database containing 'test'.");
    }
    testDatabaseName = `${baseName}_${process.pid}`;
    parsedUri.pathname = `/${testDatabaseName}`;
    process.env.MONGODB_URI = parsedUri.toString();
    mongoose = (await import("mongoose")).default;
    await mongoose.connect(process.env.MONGODB_URI);
    ({ User } = await import("../models/User.js"));
    ({ Room } = await import("../models/Room.js"));
    ({ Booking } = await import("../models/Booking.js"));
    ({ Hotel } = await import("../models/Hotel.js"));
    ({ HotelReview } = await import("../models/HotelReview.js"));
    ({ Wishlist } = await import("../models/Wishlist.js"));
    ({ default: request } = await import("supertest"));
    ({ createApp: app } = await import("../app.js"));
    app = app();
  });

  beforeEach(async () => {
    await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})));
  });

  afterAll(async () => {
    if (!mongoose?.connection?.readyState) return;
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  async function createUser(email, role = "Customer", tenantId = "test-hotel") {
    const bcrypt = await import("bcryptjs");
    return User.create({
      email,
      name: role === "Admin" ? "Hotel Administrator" : "Test Guest",
      passwordHash: await bcrypt.hash("StrongPassword123!", 10),
      role,
      tenantId,
    });
  }

  async function signIn(email) {
    const response = await request(app).post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({ email, password: "StrongPassword123!" });
    expect(response.status).toBe(200);
    return response.headers["set-cookie"][0].split(";")[0];
  }

  async function createRoom() {
    return Room.create({
      roomNumber: "T-101",
      category: "Test Suite",
      nightlyRate: 100,
      maxOccupancy: 2,
    });
  }

  async function createHotel() {
    const { config } = await import("../config.js");
    return Hotel.create({
      tenantId: config.TENANT_ID,
      name: "Integration Test Hotel",
      stars: 4,
      address: "100 Test Road",
      city: "Test City",
      country: "Testland",
      lat: 12.97,
      lng: 77.59,
      description: "A hotel used for API integration tests.",
      images: [{ url: "https://picsum.photos/seed/test-hotel/800/600", alt: "Test hotel" }],
    });
  }

  async function createHotelRoom(hotel) {
    return Room.create({
      tenantId: hotel.tenantId,
      hotel: hotel._id,
      roomNumber: "HT-101",
      category: "Test Suite",
      nightlyRate: 100,
      maxOccupancy: 2,
    });
  }

  test("five invalid passwords lock the account and do not disclose the account state", async () => {
    const user = await createUser("locked@example.test");
    const { authenticateUser } = await import("../services/authService.js");
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(authenticateUser(user.email, "WrongPassword123!"))
        .rejects.toMatchObject({ statusCode: 401, message: "Invalid email or password" });
    }
    const lockedUser = await User.findById(user._id).select("+failedLoginAttempts +lockedUntil");
    expect(lockedUser.failedLoginAttempts).toBe(5);
    expect(lockedUser.lockedUntil.getTime()).toBeGreaterThan(Date.now());
    await expect(authenticateUser(user.email, "StrongPassword123!"))
      .rejects.toMatchObject({ statusCode: 401, message: "Invalid email or password" });
  });

  test("logout invalidates a copied cookie-backed JWT", async () => {
    await createUser("logout@example.test");
    const cookie = await signIn("logout@example.test");

    expect((await request(app).get("/api/bookings").set("Cookie", cookie)).status).toBe(200);
    const logout = await request(app).post("/api/auth/logout")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", cookie);
    expect(logout.status).toBe(204);

    const replay = await request(app).get("/api/bookings").set("Cookie", cookie);
    expect(replay.status).toBe(401);
  });

  test("customers cannot manage bookings they do not own; overlapping booking is rejected", async () => {
    await createUser("owner@example.test");
    await createUser("other@example.test");
    const room = await createRoom();
    const ownerCookie = await signIn("owner@example.test");
    const otherCookie = await signIn("other@example.test");
    const checkIn = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const checkOut = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
    const input = { roomId: String(room._id), checkIn, checkOut, guests: 2 };

    const created = await request(app).post("/api/bookings")
      .set("Origin", "http://localhost:5173").set("Cookie", ownerCookie).send(input);
    expect(created.status).toBe(201);

    const conflict = await request(app).post("/api/bookings")
      .set("Origin", "http://localhost:5173").set("Cookie", otherCookie).send(input);
    expect(conflict.status).toBe(409);

    const idor = await request(app).post(`/api/bookings/${created.body.booking._id}/cancel`)
      .set("Origin", "http://localhost:5173").set("Cookie", otherCookie).send({});
    expect(idor.status).toBe(404);
  });

  test("customer role cannot access admin resources; admin can manage rooms", async () => {
    await createUser("guest-rbac@example.test");
    await createUser("admin-rbac@example.test", "Admin");
    const guestCookie = await signIn("guest-rbac@example.test");
    const adminCookie = await signIn("admin-rbac@example.test");

    const forbidden = await request(app).get("/api/admin/customers").set("Cookie", guestCookie);
    expect(forbidden.status).toBe(403);

    const created = await request(app).post("/api/rooms")
      .set("Origin", "http://localhost:5173").set("Cookie", adminCookie)
      .send({ roomNumber: "A-1", category: "Garden Suite", nightlyRate: 150, maxOccupancy: 2 });
    expect(created.status).toBe(201);
    const updated = await request(app).patch(`/api/rooms/${created.body.room._id}`)
      .set("Origin", "http://localhost:5173").set("Cookie", adminCookie)
      .send({ nightlyRate: 175 });
    expect(updated.status).toBe(200);
    expect(updated.body.room.nightlyRate).toBe(175);
  });

  test("hotel detail aggregates scores and returns tenant-scoped available rooms", async () => {
    const hotel = await createHotel();
    const room = await createHotelRoom(hotel);
    await HotelReview.create({
      tenantId: hotel.tenantId,
      hotel: hotel._id,
      reviewerName: "Sample traveler",
      country: "India",
      travelerType: "Family",
      rating: 9,
      service: 9,
      value: 8,
      cleanliness: 10,
      facilities: 8,
      title: "Comfortable family stay",
      comment: "The room was clean and the team was welcoming.",
    });

    const detail = await request(app).get(`/api/hotels/${hotel._id}`);
    const availableRooms = await request(app).get(`/api/hotels/${hotel._id}/rooms?guests=2`);
    const filteredRooms = await request(app).get(`/api/hotels/${hotel._id}/rooms?guests=3`);

    expect(detail.status).toBe(200);
    expect(detail.body.hotel.score).toBe(9);
    expect(detail.body.hotel.count).toBe(1);
    expect(availableRooms.body.rooms.map((item) => String(item._id))).toContain(String(room._id));
    expect(filteredRooms.body.rooms).toHaveLength(0);
  });

  test("wishlist writes are authenticated and scoped to the signed-in user", async () => {
    const { config } = await import("../config.js");
    const hotel = await createHotel();
    await createUser("wishlist-owner@example.test", "Customer", config.TENANT_ID);
    const cookie = await signIn("wishlist-owner@example.test");

    const saved = await request(app).post(`/api/wishlist/${hotel._id}`)
      .set("Origin", "http://localhost:5173").set("Cookie", cookie).send({});
    const list = await request(app).get("/api/wishlist").set("Cookie", cookie);
    const removed = await request(app).delete(`/api/wishlist/${hotel._id}`)
      .set("Origin", "http://localhost:5173").set("Cookie", cookie);

    expect(saved.status).toBe(201);
    expect(list.body.hotels.map((item) => String(item._id))).toContain(String(hotel._id));
    expect(removed.body.saved).toBe(false);
    expect(await Wishlist.countDocuments({ hotel: hotel._id })).toBe(0);
  });

  test("hotel reviews require the authenticated guest's completed stay", async () => {
    const { config } = await import("../config.js");
    const hotel = await createHotel();
    const room = await createHotelRoom(hotel);
    const guest = await createUser("hotel-reviewer@example.test", "Customer", config.TENANT_ID);
    const now = new Date();
    const booking = await Booking.create({
      tenantId: config.TENANT_ID,
      bookingRef: "BK-HOTEL-REVIEW-001",
      customer: guest._id,
      room: room._id,
      checkIn: new Date(now.getTime() - 3 * 86400000),
      checkOut: new Date(now.getTime() - 86400000),
      guests: 2,
      nightlyRate: 100,
      subtotal: 200,
      taxAmount: 24,
      totalAmount: 224,
      status: "Checked-Out",
    });
    const cookie = await signIn("hotel-reviewer@example.test");

    const response = await request(app).post(`/api/hotels/${hotel._id}/reviews`)
      .set("Origin", "http://localhost:5173").set("Cookie", cookie)
      .send({
        bookingId: String(booking._id),
        rating: 5,
        serviceRating: 5,
        cleanlinessRating: 5,
        facilitiesRating: 4,
        valueRating: 5,
        title: "A lovely stay",
        comment: "The room was quiet and the staff were very helpful.",
      });

    expect(response.status).toBe(201);
    expect(response.body.review.verified).toBe(true);
    expect(String(response.body.review.hotel)).toBe(String(hotel._id));
  });
});
