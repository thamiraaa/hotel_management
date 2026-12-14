import { beforeAll, describe, expect, test } from "@jest/globals";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/hotelease_test";
process.env.JWT_SECRET = "test-only-secret-that-is-at-least-thirty-two-characters";
process.env.FRONTEND_ORIGINS = "http://localhost:5173";

let request;
let app;

beforeAll(async () => {
  ({ default: request } = await import("supertest"));
  const { createApp } = await import("../app.js");
  app = createApp();
});

describe("HotelEase API boundaries", () => {
  test("API root returns service identity and security headers", async () => {
    const response = await request(app).get("/api");
    expect(response.status).toBe(200);
    expect(response.body.name).toBe("HotelEase API");
    expect(response.headers["x-content-type-options"]).toBeTruthy();
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });

  test("unknown API routes return a JSON 404", async () => {
    const response = await request(app).get("/api/not-a-route");
    expect(response.status).toBe(404);
    expect(response.body.error).toMatch(/Route not found/);
  });

  test("protected booking routes reject unauthenticated requests", async () => {
    const response = await request(app).get("/api/bookings");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Authentication required");
  });

  test("protected payment list rejects unauthenticated requests", async () => {
    const response = await request(app).get("/api/payments");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Authentication required");
  });

  test("protected housekeeping routes reject unauthenticated requests", async () => {
    const response = await request(app).get("/api/housekeeping");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Authentication required");
  });

  test("contact form validates required fields", async () => {
    const response = await request(app)
      .post("/api/contact")
      .set("Origin", "http://localhost:5173")
      .send({ name: "A", email: "bad", subject: "", message: "" });
    expect(response.status).toBe(400);
  });

  test("registration rejects weak passwords before database access", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .set("Origin", "http://localhost:5173")
      .send({ name: "Test Guest", email: "guest@example.test", password: "weak" });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/password/i);
  });

  test("public registration cannot assign privileged roles", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .set("Origin", "http://localhost:5173")
      .send({
        name: "Test Guest",
        email: "guest@example.test",
        password: "StrongPassword123!",
        role: "Admin",
      });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/unrecognized|role/i);
  });

  test("write requests from unknown browser origins are rejected", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Origin", "https://not-our-site.example");
    expect(response.status).toBe(403);
  });

  test("room search rejects unsupported guest counts", async () => {
    const response = await request(app).get("/api/rooms?guests=99");
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/guests/i);
  });

  test("hotel endpoints validate identifiers, filters, and wishlist authentication", async () => {
    const invalidHotelId = await request(app).get("/api/hotels/not-an-id");
    const invalidSuggestion = await request(app).get("/api/hotels/suggest");
    const invalidReviewFilter = await request(app).get("/api/hotels/0123456789abcdef01234567/reviews?page=0");
    const privateWishlist = await request(app).get("/api/wishlist");

    expect(invalidHotelId.status).toBe(400);
    expect(invalidSuggestion.status).toBe(400);
    expect(invalidReviewFilter.status).toBe(400);
    expect(privateWishlist.status).toBe(401);
  });

  test("NoSQL operator keys are rejected before reaching query filters", async () => {
    const response = await request(app).get("/api/rooms?status%5B%24ne%5D=Maintenance");
    expect(response.status).toBe(400);
  });

  test("logout requires a valid session before attempting revocation", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Origin", "http://localhost:5173");
    expect(response.status).toBe(401);
  });
});
