# HotelEase Viva Guide (SECE Winter Internship 2026-27)

## 10-Minute Presentation Talking Points

1. **Project Overview:** HotelEase ("STAY IN GOOD HANDS") is a multi-role MERN hotel booking and operations platform replacing generic task managers with real hospitality workflows: room discovery, server-priced reservations, front-desk check-in/out, ledger payments, verified stay reviews, and AI concierge RAG.
2. **Modern UI & Client Validation:** React + Vite + Tailwind + Shadcn-style UI components with Agoda-inspired search bar and room detail gallery (1 large + 6 small photos, modal lightbox, sticky tabs, dynamically computed sub-ratings). Forms use React Hook Form + Zod, and Axios enforces a strict API origin allowlist.
3. **Authentication & Session Revocation:** Passwords use bcrypt (12 rounds) and a 12-character complexity policy. JWTs are stored in `HttpOnly`, `Secure`, `SameSite` cookies with an 8-hour timeout and a `sessionVersion` counter so logout or password changes immediately revoke stolen tokens.
4. **RBAC & IDOR Defense:** Middleware enforces `Customer` (Guest), `Staff`, and `Admin` roles. Every `:id` endpoint (`GET/POST /api/bookings/:id`, `/api/invoices/:bookingId`, `/api/reviews`) binds queries to `req.user._id` and `req.user.tenantId`.
5. **Booking Integrity:** Server-side MongoDB transactions serialize concurrent bookings, prevent overlapping date double-bookings, validate `checkOut > checkIn` and `guests <= maxOccupancy`, and compute room totals solely from `Room.nightlyRate`.
6. **AI Concierge & Tenant-Isolated RAG:** Admins upload hotel policy text or `.txt`/`.md` files. Retrieval queries Pinecone with a mandatory `tenantId` metadata filter (with MongoDB Atlas Vector Search / keyword fallback). Outbound AI/Pinecone calls pass `assertAllowedOutboundUrl`, and responses are stripped of HTML/scripts.
7. **Real-Time Socket.io & Winston Audit Logs:** Socket.io authenticates the `HttpOnly` JWT cookie on handshake and broadcasts live booking, check-in, and cancellation feeds to `Admin` and `Staff` rooms. Every login, failed attempt, lockout, admin action, and booking transition is logged by Winston and persisted to `ActivityLog`.
8. **DevSecOps:** Multi-stage non-root Dockerfiles, Docker Compose (with MongoDB replica set), GitHub Actions CI (`lint`, `test`, `build`, `npm audit`, optional Snyk), Render backend (`render.yaml`), and Vercel frontend (`vercel.json`).

## Likely Viva Questions & Answers

**Q1. Why store JWTs in `HttpOnly` cookies instead of `localStorage`?**  
JavaScript cannot read `HttpOnly` cookies, protecting session tokens from XSS theft, while `SameSite` and `originGuard` mitigate CSRF.

**Q2. If JWTs are stateless, how does logout invalidate a copied token?**  
Each `User` has a `sessionVersion` field embedded as `sv` in the JWT. Logout and password changes increment `sessionVersion` in MongoDB and disconnect active Socket.io clients; `authenticate` rejects any token whose `sv` does not match the database.

**Q3. How do you prevent double booking when two guests click Reserve simultaneously?**  
`bookingService.js` wraps booking creation in a MongoDB transaction, atomically increments `room.bookingRevision`, and checks `Booking.exists` for any `Confirmed` or `Checked-In` reservation where `checkIn < requestedCheckOut && checkOut > requestedCheckIn`.

**Q4. How do you stop a user from tampering with the room price in DevTools?**  
Zod `.strict()` rejects unexpected fields like `totalAmount` on `POST /api/bookings`, and the server always reads `Room.nightlyRate` from MongoDB to calculate nights, subtotal, and 12% tax.

**Q5. How is IDOR prevented?**  
For the `Customer` role, `bookingController`, `invoiceController`, and `reviewController` include `customer: req.user._id` alongside `_id: req.params.id` and `tenantId: req.user.tenantId`, returning `404` or `403` for another user's records.

**Q6. How do you defend against NoSQL injection?**  
Three layers: `express-mongo-sanitize` strips `$`-prefixed operators, Zod `.strict()` enforces exact primitive types, and Mongoose schemas use `strict: "throw"`.

**Q7. How is SSRF prevented in the AI and RAG integrations?**  
`backend/utils/outboundAllowlist.js` enforces `https:`, rejects embedded credentials or custom ports, and permits only `api.openai.com`, `generativelanguage.googleapis.com`, and `*.pinecone.io`.

**Q8. How are file uploads secured?**  
Multer restricts uploads to memory storage, 5 MB max, and JPEG/PNG/WebP MIME types; `uploadService.js` then inspects raw magic-byte file signatures before streaming to Cloudinary and verifying the returned `https://res.cloudinary.com/` URL.

**Q9. How does Socket.io authenticate users without exposing tokens in query strings?**  
The Socket.io handshake middleware reads the `hotelease_session` `HttpOnly` cookie from `socket.handshake.headers.cookie`, verifies the JWT signature and `sessionVersion`, and assigns rooms strictly from the verified database user.

**Q10. How do you test security controls automatically?**  
`backend/tests/api.test.js` and `backend/tests/security.workflows.test.js` use Jest + Supertest to test weak passwords, role assignment tampering, origin rejection, NoSQL operators, 5-attempt lockout, logout token revocation, room CRUD RBAC, booking overlap 409 conflicts, server pricing, IDOR, SSRF allowlisting, and upload validation.
