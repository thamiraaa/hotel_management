import { beforeAll, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { randomBytes } from "node:crypto";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/hotelease_test";
process.env.JWT_SECRET = "test-only-secret-that-is-at-least-thirty-two-characters";
process.env.FRONTEND_ORIGINS = "http://localhost:5173";
process.env.TENANT_ID = "hotelease";

function oid() {
  return randomBytes(12).toString("hex");
}

function matchesFilter(doc, filter = {}) {
  for (const [key, cond] of Object.entries(filter)) {
    if (key === "$or") {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const val = doc[key];
    const strVal = val instanceof Date ? val.getTime() : String(val ?? "");
    if (cond && typeof cond === "object" && !(cond instanceof Date) && !Array.isArray(cond)) {
      if ("$in" in cond) {
        if (!cond.$in.map(String).includes(String(val))) return false;
      }
      if ("$nin" in cond) {
        if (cond.$nin.map(String).includes(String(val))) return false;
      }
      if ("$ne" in cond) {
        if (String(val) === String(cond.$ne)) return false;
      }
      if ("$gte" in cond) {
        const cmp = cond.$gte instanceof Date ? cond.$gte.getTime() : cond.$gte;
        if (!(Number(val instanceof Date ? val.getTime() : val) >= cmp)) return false;
      }
      if ("$lt" in cond) {
        const cmp = cond.$lt instanceof Date ? cond.$lt.getTime() : cond.$lt;
        if (!(Number(val instanceof Date ? val.getTime() : val) < cmp)) return false;
      }
      if ("$gt" in cond) {
        const cmp = cond.$gt instanceof Date ? cond.$gt.getTime() : cond.$gt;
        if (!(Number(val instanceof Date ? val.getTime() : val) > cmp)) return false;
      }
      if ("$regex" in cond) {
        const re = new RegExp(cond.$regex, cond.$options || "");
        const target = Array.isArray(val) ? val.join(" ") : String(val ?? "");
        if (!re.test(target)) return false;
      }
    } else {
      const target = cond instanceof Date ? cond.getTime() : String(cond ?? "");
      if (strVal !== target) return false;
    }
  }
  return true;
}

const store = {
  users: [],
  rooms: [],
  bookings: [],
  invoices: [],
  reviews: [],
  notifications: [],
  activityLogs: [],
  knowledgeChunks: [],
  staffProfiles: [],
  payments: [],
};

function makeQuery(resultFn) {
  const q = {
    _populate: [],
    _sort: null,
    _limit: null,
    select() { return q; },
    populate(path) { q._populate.push(path); return q; },
    sort(spec) { q._sort = spec; return q; },
    limit(n) { q._limit = n; return q; },
    session() { return q; },
    lean() { return q; },
    then(resolve, reject) {
      try {
        let res = resultFn();
        if (Array.isArray(res)) {
          if (q._sort && "createdAt" in q._sort) {
            res = [...res].sort((a, b) => q._sort.createdAt * ((a.createdAt || 0) - (b.createdAt || 0)));
          }
          if (q._limit) res = res.slice(0, q._limit);
        }
        return Promise.resolve(res).then(resolve, reject);
      } catch (err) {
        return Promise.reject(err).then(resolve, reject);
      }
    },
  };
  return q;
}

function makeModel(collectionName) {
  const list = () => store[collectionName];
  const attachSave = (doc) => {
    doc.id = String(doc._id);
    doc.save = async () => doc;
    doc.deleteOne = async () => {
      const idx = list().findIndex((item) => String(item._id) === String(doc._id));
      if (idx >= 0) list().splice(idx, 1);
    };
    doc.populate = async (path) => {
      const copy = { ...doc };
      if (path === "room" && copy.room) {
        const r = store.rooms.find((rm) => String(rm._id) === String(copy.room));
        if (r) copy.room = { _id: r._id, roomNumber: r.roomNumber, category: r.category, nightlyRate: r.nightlyRate };
      }
      return copy;
    };
    return doc;
  };
  return {
    find(filter = {}) {
      return makeQuery(() => list().filter((d) => matchesFilter(d, filter)).map((d) => ({ ...d })));
    },
    findOne(filter = {}) {
      return makeQuery(() => {
        const found = list().find((d) => matchesFilter(d, filter));
        return found ? attachSave(found) : null;
      });
    },
    findById(id) {
      return makeQuery(() => {
        const found = list().find((d) => String(d._id) === String(id));
        return found ? attachSave(found) : null;
      });
    },
    exists(filter = {}) {
      return makeQuery(() => {
        const found = list().find((d) => matchesFilter(d, filter));
        return found ? { _id: found._id } : null;
      });
    },
    countDocuments(filter = {}) {
      return Promise.resolve(list().filter((d) => matchesFilter(d, filter)).length);
    },
    distinct(field, filter = {}) {
      const vals = list().filter((d) => matchesFilter(d, filter)).map((d) => d[field]);
      return Promise.resolve([...new Set(vals.map(String))]);
    },
    async create(input) {
      const items = Array.isArray(input) ? input : [input];
      const created = items.map((item) => {
        const doc = attachSave({
          _id: oid(),
          tenantId: "hotelease",
          status: collectionName === "bookings" ? "Confirmed" : collectionName === "rooms" ? "Available" : undefined,
          amountPaid: 0,
          isActive: true,
          sessionVersion: 0,
          failedLoginAttempts: 0,
          lockedUntil: null,
          amenities: [],
          imageUrls: [],
          createdAt: new Date(),
          ...item,
        });
        list().push(doc);
        return doc;
      });
      return Array.isArray(input) ? created : created[0];
    },
    async insertMany(items) {
      return this.create(items);
    },
    findOneAndUpdate(filter, update, options = {}) {
      return makeQuery(() => {
        const found = list().find((d) => matchesFilter(d, filter));
        if (!found) return null;
        if (update.$set) Object.assign(found, update.$set);
        if (update.$inc) {
          for (const [k, v] of Object.entries(update.$inc)) {
            found[k] = (found[k] || 0) + v;
          }
        }
        if (!update.$set && !update.$inc) Object.assign(found, update);
        return options.new ? attachSave(found) : found;
      });
    },
    async updateOne(filter, update) {
      const found = list().find((d) => matchesFilter(d, filter));
      if (!found) return { modifiedCount: 0 };
      if (update.$set) Object.assign(found, update.$set);
      if (update.$inc) {
        for (const [k, v] of Object.entries(update.$inc)) {
          found[k] = (found[k] || 0) + v;
        }
      }
      return { modifiedCount: 1 };
    },
    async deleteMany(filter = {}) {
      const before = list().length;
      store[collectionName] = list().filter((d) => !matchesFilter(d, filter));
      return { deletedCount: before - store[collectionName].length };
    },
    aggregate() {
      return Promise.resolve([]);
    },
  };
}

class MockSchema {
  static Types = { ObjectId: String, Mixed: Object };
  index() {}
  set() {}
}

jest.unstable_mockModule("mongoose", () => ({
  default: {
    Schema: MockSchema,
    model: () => makeModel("payments"),
    startSession: async () => ({
      async withTransaction(fn) { return fn(); },
      async endSession() {},
    }),
  },
}));

jest.unstable_mockModule("../models/User.js", () => ({ User: makeModel("users") }));
jest.unstable_mockModule("../models/Room.js", () => ({ Room: makeModel("rooms") }));
jest.unstable_mockModule("../models/Booking.js", () => ({ Booking: makeModel("bookings") }));
jest.unstable_mockModule("../models/Invoice.js", () => ({ Invoice: makeModel("invoices") }));
jest.unstable_mockModule("../models/Review.js", () => ({ Review: makeModel("reviews") }));
jest.unstable_mockModule("../models/Notification.js", () => ({ Notification: makeModel("notifications") }));
jest.unstable_mockModule("../models/ActivityLog.js", () => ({ ActivityLog: makeModel("activityLogs") }));
jest.unstable_mockModule("../models/KnowledgeChunk.js", () => ({ KnowledgeChunk: makeModel("knowledgeChunks") }));
jest.unstable_mockModule("../models/StaffProfile.js", () => ({ StaffProfile: makeModel("staffProfiles") }));
jest.unstable_mockModule("../models/Payment.js", () => ({ Payment: makeModel("payments") }));

let request;
let app;
let bcrypt;

beforeAll(async () => {
  bcrypt = (await import("bcryptjs")).default;
  ({ default: request } = await import("supertest"));
  const { createApp } = await import("../app.js");
  app = createApp();
});

beforeEach(() => {
  for (const key of Object.keys(store)) store[key].length = 0;
});

async function seedAccount(email, role = "Customer", name = "Test User") {
  const user = await makeModel("users").create({
    email: email.toLowerCase(),
    name,
    role,
    tenantId: "hotelease",
    passwordHash: await bcrypt.hash("StrongPassword123!", 10),
    isActive: true,
    sessionVersion: 0,
    failedLoginAttempts: 0,
    lockedUntil: null,
  });
  return user;
}

async function loginAndGetCookie(email, password = "StrongPassword123!") {
  const res = await request(app)
    .post("/api/auth/login")
    .set("Origin", "http://localhost:5173")
    .send({ email, password });
  return { res, cookie: res.headers["set-cookie"]?.[0] };
}

describe("HotelEase security & workflow suite (Auth, CRUD, Conflict, RBAC, IDOR)", () => {
  test("Auth: register sets HttpOnly cookie, 5 failed logins lock account, logout revokes JWT", async () => {
    const reg = await request(app)
      .post("/api/auth/register")
      .set("Origin", "http://localhost:5173")
      .send({ name: "Alice Guest", email: "alice@hotelease.test", phone: "555-0100", password: "StrongPassword123!" });
    expect(reg.status).toBe(201);
    expect(reg.body.user.role).toBe("Customer");
    const regCookie = reg.headers["set-cookie"][0];
    expect(regCookie).toMatch(/HttpOnly/i);
    expect(regCookie).toMatch(/SameSite=Lax/i);

    for (let i = 0; i < 5; i += 1) {
      const bad = await loginAndGetCookie("alice@hotelease.test", "WrongPassword999!");
      expect(bad.res.status).toBe(401);
    }
    const locked = await loginAndGetCookie("alice@hotelease.test", "StrongPassword123!");
    expect(locked.res.status).toBe(401);
    expect(store.activityLogs.some((log) => log.action === "auth.login-failed")).toBe(true);

    const meBeforeLogout = await request(app).get("/api/auth/me").set("Cookie", regCookie);
    expect(meBeforeLogout.status).toBe(200);

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", regCookie);
    expect(logoutRes.status).toBe(204);

    const replayAfterLogout = await request(app).get("/api/auth/me").set("Cookie", regCookie);
    expect(replayAfterLogout.status).toBe(401);
  });

  test("Rooms CRUD & RBAC: Admin creates/updates/deletes rooms, Customer is forbidden", async () => {
    await seedAccount("admin@hotelease.test", "Admin", "Admin User");
    await seedAccount("staff@hotelease.test", "Staff", "Staff User");
    await seedAccount("guest@hotelease.test", "Customer", "Guest User");

    const { cookie: adminCookie } = await loginAndGetCookie("admin@hotelease.test");
    const { cookie: staffCookie } = await loginAndGetCookie("staff@hotelease.test");
    const { cookie: guestCookie } = await loginAndGetCookie("guest@hotelease.test");

    const forbiddenCreate = await request(app)
      .post("/api/rooms")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", guestCookie)
      .send({ roomNumber: "101", category: "King", nightlyRate: 150, maxOccupancy: 2 });
    expect(forbiddenCreate.status).toBe(403);

    const created = await request(app)
      .post("/api/rooms")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", adminCookie)
      .send({
        roomNumber: "201",
        category: "Aurelia Suite",
        nightlyRate: 250,
        maxOccupancy: 3,
        imageUrl: "/images/suite-hero.svg",
      });
    expect(created.status).toBe(201);
    const roomId = created.body.room._id;

    const getSingle = await request(app).get(`/api/rooms/${roomId}`);
    expect(getSingle.status).toBe(200);
    expect(getSingle.body.room.roomNumber).toBe("201");

    const staffUpdate = await request(app)
      .patch(`/api/rooms/${roomId}`)
      .set("Origin", "http://localhost:5173")
      .set("Cookie", staffCookie)
      .send({ nightlyRate: 275 });
    expect(staffUpdate.status).toBe(200);
    expect(staffUpdate.body.room.nightlyRate).toBe(275);

    const staffDeleteForbidden = await request(app)
      .delete(`/api/rooms/${roomId}`)
      .set("Origin", "http://localhost:5173")
      .set("Cookie", staffCookie);
    expect(staffDeleteForbidden.status).toBe(403);

    const adminDelete = await request(app)
      .delete(`/api/rooms/${roomId}`)
      .set("Origin", "http://localhost:5173")
      .set("Cookie", adminCookie);
    expect(adminDelete.status).toBe(204);
  });

  test("Booking business rules: server-calculated pricing, max guests, date range, and overlap conflict", async () => {
    await seedAccount("guest1@hotelease.test", "Customer", "Guest One");
    await seedAccount("guest2@hotelease.test", "Customer", "Guest Two");
    const room = await makeModel("rooms").create({
      roomNumber: "301",
      category: "Horizon Deluxe",
      nightlyRate: 200,
      maxOccupancy: 2,
      status: "Available",
    });

    const { cookie: g1Cookie } = await loginAndGetCookie("guest1@hotelease.test");
    const { cookie: g2Cookie } = await loginAndGetCookie("guest2@hotelease.test");

    const checkIn = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const checkOut = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

    const badDates = await request(app)
      .post("/api/bookings")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", g1Cookie)
      .send({ roomId: room._id, checkIn: checkOut, checkOut: checkIn, guests: 1 });
    expect(badDates.status).toBe(400);

    const tooManyGuests = await request(app)
      .post("/api/bookings")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", g1Cookie)
      .send({ roomId: room._id, checkIn, checkOut, guests: 5 });
    expect(tooManyGuests.status).toBe(400);

    const priceTamperRejected = await request(app)
      .post("/api/bookings")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", g1Cookie)
      .send({ roomId: room._id, checkIn, checkOut, guests: 2, totalAmount: 1 });
    expect(priceTamperRejected.status).toBe(400);

    const created = await request(app)
      .post("/api/bookings")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", g1Cookie)
      .send({ roomId: room._id, checkIn, checkOut, guests: 2 });
    expect(created.status).toBe(201);
    expect(created.body.booking.subtotal).toBe(600);
    expect(created.body.booking.taxAmount).toBe(72);
    expect(created.body.booking.totalAmount).toBe(672);

    const overlap = await request(app)
      .post("/api/bookings")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", g2Cookie)
      .send({ roomId: room._id, checkIn, checkOut, guests: 1 });
    expect(overlap.status).toBe(409);
  });

  test("IDOR & RBAC: Customer B cannot read/cancel/review Customer A booking or invoice; Staff blocked from admin audit logs", async () => {
    await seedAccount("owner@hotelease.test", "Customer", "Owner");
    await seedAccount("attacker@hotelease.test", "Customer", "Attacker");
    await seedAccount("staff@hotelease.test", "Staff", "Front Desk");
    const room = await makeModel("rooms").create({
      roomNumber: "401",
      category: "Garden King",
      nightlyRate: 180,
      maxOccupancy: 2,
      status: "Available",
    });

    const { cookie: ownerCookie } = await loginAndGetCookie("owner@hotelease.test");
    const { cookie: attackerCookie } = await loginAndGetCookie("attacker@hotelease.test");
    const { cookie: staffCookie } = await loginAndGetCookie("staff@hotelease.test");

    const checkIn = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const checkOut = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
    const created = await request(app)
      .post("/api/bookings")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", ownerCookie)
      .send({ roomId: room._id, checkIn, checkOut, guests: 1 });
    expect(created.status).toBe(201);
    const bookingId = created.body.booking._id;

    const idorRead = await request(app).get(`/api/bookings/${bookingId}`).set("Cookie", attackerCookie);
    expect(idorRead.status).toBe(404);

    const idorInvoice = await request(app).get(`/api/invoices/${bookingId}`).set("Cookie", attackerCookie);
    expect(idorInvoice.status).toBe(404);

    const idorCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Origin", "http://localhost:5173")
      .set("Cookie", attackerCookie)
      .send({});
    expect(idorCancel.status).toBe(404);

    const idorReview = await request(app)
      .post("/api/reviews")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", attackerCookie)
      .send({
        bookingId,
        rating: 5,
        serviceRating: 5,
        cleanlinessRating: 5,
        facilitiesRating: 5,
        valueRating: 5,
        title: "Unauthorized",
        comment: "Should fail because booking belongs to someone else",
      });
    expect(idorReview.status).toBe(403);

    const staffAuditForbidden = await request(app).get("/api/admin/audit-logs").set("Cookie", staffCookie);
    expect(staffAuditForbidden.status).toBe(403);
  });

  test("SSRF allowlist, AI output sanitization, and upload validation", async () => {
    const { assertAllowedOutboundUrl } = await import("../utils/outboundAllowlist.js");
    const { sanitizeAiOutput } = await import("../services/aiService.js");

    expect(() => assertAllowedOutboundUrl("http://169.254.169.254/latest/meta-data", ["api.openai.com"])).toThrow();
    expect(() => assertAllowedOutboundUrl("https://evil.example.com/v1/chat", ["api.openai.com"])).toThrow();
    expect(assertAllowedOutboundUrl("https://my-index.svc.pinecone.io", [], { allowSubdomainSuffixes: [".pinecone.io"] }))
      .toBe("https://my-index.svc.pinecone.io/");

    expect(sanitizeAiOutput("<script>alert(1)</script>Hello <b>guest</b> javascript:void(0)"))
      .toBe("alert(1)Hello guest void(0)");

    await seedAccount("staff2@hotelease.test", "Staff", "Staff");
    const { cookie: staffCookie } = await loginAndGetCookie("staff2@hotelease.test");
    const badUpload = await request(app)
      .post("/api/uploads/room-image")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", staffCookie)
      .attach("image", Buffer.from("not-an-image"), { filename: "payload.txt", contentType: "text/plain" });
    expect(badUpload.status).toBe(400);
  });
});
