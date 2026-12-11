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
let Booking;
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

  async function createUser(email, role = "Customer") {
    const bcrypt = await import("bcryptjs");
    return User.create({
      email,
      name: role === "Admin" ? "Hotel Administrator" : "Test Guest",
      passwordHash: await bcrypt.hash("StrongPassword123!", 10),
      role,
      tenantId: "test-hotel",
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
});
