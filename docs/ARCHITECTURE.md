# HotelEase Architecture

## System Diagram

```mermaid
flowchart LR
  Guest["Guest / Staff / Admin Browser"]
  Vercel["Vercel React + Vite + Tailwind + Axios"]
  Render["Render Express API + Socket.io"]
  Mongo[("MongoDB Atlas (Strict Schemas + ACID Tx)")]
  Cloudinary["Cloudinary (HTTPS Image Storage)"]
  AI["Gemini / OpenAI (Backend Proxy)"]
  Pinecone["Pinecone Vector DB (Tenant Filter)"]
  Winston["Winston + ActivityLog Audit"]

  Guest --> Vercel
  Vercel -->|"HTTPS JSON + HttpOnly Cookie"| Render
  Vercel <-->|"JWT Cookie Auth Socket.io"| Render
  Render --> Mongo
  Render --> Cloudinary
  Render --> AI
  Render --> Pinecone
  Render --> Winston
  Winston --> Mongo
```

## Request & Security Flow

1. **Client Validation & Transport:** React Hook Form + Zod validate user inputs client-side. Axios (`frontend/js/api.js`) enforces an explicit domain/HTTPS allowlist before sending `HttpOnly` cookie credentials.
2. **Express Security Pipeline:** Requests pass through Helmet, HTTPS enforcement in production, strict CORS allowlisting, `originGuard`, `1mb` JSON limit, `express-mongo-sanitize`, cookie parsing, and tiered `express-rate-limit` rules.
3. **Authentication & RBAC:** Protected routes verify the `hotelease_session` JWT, confirm `sessionVersion` against MongoDB (`User`), and enforce database-backed roles (`Customer`, `Staff`, `Admin`).
4. **Business Rules & ACID Bookings:** `createBooking` locks the room via `bookingRevision`, rejects overlapping `Confirmed`/`Checked-In` dates, enforces `maxOccupancy` and `checkOut > checkIn`, and calculates subtotal, 12% tax, and total strictly on the server inside a MongoDB transaction.
5. **Real-time & Audit:** `auditService` records events in both MongoDB `ActivityLog` and Winston JSON logs. Socket.io emits authenticated `booking:created`, `booking:updated`, and `notification:new` events to authorized user and role rooms.
6. **AI Concierge & RAG:** Admin-uploaded policy documents are chunked and stored with `tenantId` in Pinecone (or MongoDB Atlas Vector Search / local keyword fallback). `aiService` queries Gemini/OpenAI only through an SSRF-allowlisted backend proxy and strips markup/control sequences before returning plain text.
