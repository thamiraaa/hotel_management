# HotelEase — "STAY IN GOOD HANDS"

HotelEase is a full-stack hotel booking and operations platform built with the MERN stack, DevSecOps hardening (SECE WAPT Checklist), real-time Socket.io feeds, and RAG-powered AI concierge assistance.

> The legacy Python/SQLite desktop application remains preserved under `hotelease/` with its regression tests in `tests/`.

## Documentation

- [WAPT Security Checklist](WAPT_CHECKLIST.md)
- [System Architecture & Mermaid Diagram](docs/ARCHITECTURE.md)
- [Viva Preparation Guide](docs/VIVA.md)
- [Internship Day 1–16 Status](DAY_STATUS.md)
- [Test Execution Report](TEST_REPORT.md)

## Tech Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS v4, Shadcn-style UI primitives (`frontend/js/components/ui/`), React Router v7, Axios (domain/HTTPS allowlist), React Hook Form + Zod, Socket.io Client, Lucide icons.
- **Backend:** Node.js 20+, Express, MongoDB Atlas / Mongoose (strict schemas + transactions), JWT in `HttpOnly` cookies, bcrypt (12 rounds), Socket.io (JWT-authenticated), Winston structured audit logging, Multer + Cloudinary, Zod validation, Helmet, CORS, `express-mongo-sanitize`, `express-rate-limit`.
- **AI & RAG:** Gemini / OpenAI backend proxy (`backend/services/aiService.js`), Pinecone vector index with tenant filter (`backend/services/knowledgeService.js`), MongoDB Atlas `$vectorSearch` & local keyword fallback.
- **Testing & DevOps:** Jest + Supertest, ESLint, multi-stage Dockerfiles (non-root), Docker Compose, GitHub Actions CI, Render (`render.yaml`), and Vercel (`vercel.json`).

## Local Setup

Install Node.js 20+ and Docker Desktop (for local MongoDB replica set):

```powershell
Copy-Item .env.example .env
docker compose up -d mongodb
npm install
npm run seed:admin --workspace backend
npm run seed:demo
npm run seed:hotels
npm run dev
```

- Frontend dev server: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`
- Set a strong 32+ character `JWT_SECRET` and a non-placeholder `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` before running `seed:admin`.

### Docker Compose Full Stack

```powershell
docker compose up --build
```

- Frontend (Nginx unprivileged): `http://localhost:8080`
- Backend API: `http://localhost:4000`
- MongoDB (single-node replica set `rs0` for ACID booking transactions): `localhost:27017`

## Environment Variables (`.env.example`)

| Variable | Purpose |
|---|---|
| `NODE_ENV`, `PORT` | Runtime mode (`development` / `production`) and API port (`4000`) |
| `MONGODB_URI`, `DNS_SERVERS` | MongoDB Atlas or local replica set URI; optional DNS override |
| `TENANT_ID` | Tenant isolation identifier (`hotelease`) |
| `JWT_SECRET` | Signing secret for session JWTs (min 32 chars) |
| `FRONTEND_ORIGINS` | Comma-separated CORS & Socket.io allowlist (`http://localhost:5173` or Vercel URL) |
| `COOKIE_SECURE`, `COOKIE_SAME_SITE`, `COOKIE_DOMAIN` | Cookie security flags (`true` / `none` in cross-origin HTTPS production) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial administrator seed credentials |
| `HOTEL_DESTINATION`, `HOTEL_ADDRESS` | Hotel property branding & location metadata |
| `VITE_API_BASE_URL`, `VITE_API_ALLOWED_ORIGINS` | Frontend build-time API origin & Axios domain allowlist |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | Gemini or OpenAI chat proxy configuration (backend only) |
| `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL`, `EMBEDDING_API_KEY`, `VECTOR_DIMENSIONS` | Embedding generator settings |
| `PINECONE_API_KEY`, `PINECONE_INDEX_HOST`, `PINECONE_NAMESPACE` | Pinecone tenant-isolated vector index configuration |
| `MONGODB_VECTOR_INDEX` | Fallback Atlas Vector Search index name |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Room photo storage credentials |

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Express API (`:4000`) and Vite React app (`:5173`) concurrently |
| `npm run build` | Build Vite production bundle into `frontend/dist/` |
| `npm test` | Run Jest + Supertest suites in `backend/tests/` |
| `npm run lint` | Run ESLint across both `backend` and `frontend` workspaces |
| `npm run seed:admin --workspace backend` | Create initial Admin from `.env` (refuses overwrite) |
| `npm run seed:demo` | Seed 6 demo rooms, gallery SVGs, demo guest, reviews, and policy docs |
| `npm run seed:hotels` | Idempotently seed 10 hotel examples, 30 rooms, and 120 clearly labelled sample reviews |
| `npm audit --omit=dev` | Audit production dependencies |

## GitHub Branch Protection Notes

Configure on `main` in **GitHub Repository Settings -> Branches**:
1. Require a pull request before merging (minimum 1 reviewer approval).
2. Require status checks to pass before merging (`verify` job in `.github/workflows/ci.yml`).
3. Require branches to be up to date before merging.
4. Enforce rules for administrators (`Do not allow bypassing the above settings`).

## API Endpoints

| Area | Methods & Paths | Access |
|---|---|---|
| Health | `GET /api/health`, `GET /api` | Public |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/password` | Public (`register`/`login`), Authenticated (`logout`/`me`/`password`) |
| Rooms | `GET /api/rooms`, `GET /api/rooms/:id` | Public |
| Hotels | `GET /api/hotels/search?q=`, `GET /api/hotels/suggest?q=`, `GET /api/hotels/:id`, `GET /api/hotels/:id/rooms`, `GET /api/hotels/:id/reviews` | Public |
| Hotel stays | `POST /api/hotels/:id/reviews`, `POST /api/hotels/:id/reviews/:reviewId/helpful` | Customer session; review requires a checked-out booking |
| Wishlist | `GET /api/wishlist`, `POST /api/wishlist/:hotelId`, `DELETE /api/wishlist/:hotelId` | Authenticated, tenant and user scoped |
| Rooms Admin/Staff | `POST /api/rooms`, `PATCH /api/rooms/:id`, `DELETE /api/rooms/:id` | Staff/Admin (`POST`/`PATCH`), Admin (`DELETE`) |
| Bookings | `GET /api/bookings`, `GET /api/bookings/:id`, `POST /api/bookings`, `POST /api/bookings/:id/cancel` | Authenticated (IDOR-scoped for Guests) |
| Stay Status | `PATCH /api/bookings/:id/status` | Staff / Admin |
| Reviews | `GET /api/reviews`, `POST /api/reviews`, `PATCH /api/reviews/:id/response` | Public (`GET`), Customer (`POST` after checkout), Staff/Admin (`PATCH`) |
| Payments & Invoices | `POST /api/payments`, `POST /api/payments/:id/refund`, `GET /api/invoices/:bookingId` | Staff/Admin (`POST`), Admin (`refund`), Owner/Staff/Admin (`invoice`) |
| Operations & Admin | `GET /api/operations/dashboard`, `GET /api/admin/dashboard`, `GET /api/admin/audit-logs`, `GET/POST/PATCH /api/admin/staff`, `GET/PATCH /api/admin/customers|/users/:id/active` | Staff/Admin (`operations`), Admin (`admin/*`) |
| AI Concierge & RAG | `POST /api/ai`, `GET/POST/DELETE /api/admin/knowledge`, `POST /api/admin/knowledge/upload` | Authenticated (`POST /api/ai`), Admin (`knowledge`) |
| Uploads | `POST /api/uploads/room-image` | Staff / Admin |
| Notifications & Reports | `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `GET /api/reports/bookings.csv` | Authenticated (tenant & owner scoped) |

## Folder Structure

```text
backend/
  app.js, config.js, database.js, Dockerfile
  controllers/   HTTP request handlers
  middleware/    auth (JWT + RBAC), originGuard, validate (Zod), errorHandler
  models/        Strict Mongoose schemas with tenantId, including Hotel, HotelReview, and Wishlist
  routes/        Express routers with Zod validation & rate limits
  scripts/       seed-admin.js, seed-demo.js, seed-hotels.js
  services/      authService, bookingService, aiService, knowledgeService (Pinecone/Atlas), uploadService, webSocketHub (Socket.io), auditService (Winston + MongoDB)
  tests/         api.test.js, security.workflows.test.js, security.integration.test.js
  utils/         logger.js (Winston), outboundAllowlist.js (SSRF), validators.js, errors.js
frontend/
  index.html, *.html, Dockerfile, nginx.conf, vite.config.js
  css/           tailwind.css, style.css, details.css
  public/images/ Original architectural room SVG gallery assets
  js/
    api.js       Axios client with domain/HTTPS allowlist
    schemas.js   Client-side Zod schemas
    useHotelSocket.js  Socket.io client hook
    components/  ErrorBoundary, StaySearchForm, HotelMap, ChangePasswordForm, ui/* (Shadcn-style)
    pages/       HotelsPage, HotelDetailPage, RoomsPage, RoomDetailsPage, BookingPage, CustomerDashboard, AdminDashboard, ConciergePage, LoginPage, RegisterPage
docs/
  ARCHITECTURE.md, VIVA.md
```
