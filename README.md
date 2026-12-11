# HotelEase

HotelEase is a full-stack hotel booking and operations application. The active web app is a React/Vite frontend with an Express API and MongoDB/Mongoose data layer. The original Python/SQLite desktop application remains in `hotelease/` as a preserved legacy implementation.

## Stack

- React, React Router, Vite, and responsive CSS.
- Node.js 20+, Express, Zod request validation, and Mongoose.
- MongoDB Atlas (recommended) or a local single-node replica set.
- Bcrypt password hashing, signed JWTs in `HttpOnly` cookies, database-backed roles, Helmet, CORS allowlisting, rate limits, and audit logs.
- Authenticated WebSockets for operational updates.
- Optional Cloudinary image storage, OpenAI/Gemini assistance, and MongoDB Atlas Vector Search.

## Start locally

Install Node.js 20 or later and Docker Desktop. In PowerShell, from the project directory:

```powershell
Copy-Item .env.example .env
docker compose up -d mongodb
npm install
npm run seed:admin --workspace backend
npm run seed:demo
npm run dev
```

Set a private `JWT_SECRET` and a strong `ADMIN_PASSWORD` in `.env` before seeding. The development app is served at `http://localhost:5173`; the API is at `http://localhost:4000/api`. Keep `.env` private and never commit it.
If Node's default DNS resolver cannot resolve an Atlas `mongodb+srv` URI, set `DNS_SERVERS=1.1.1.1,1.0.0.1` in `.env`. This directs DNS lookups made by the backend to Cloudflare; omit it when your default resolver works.

To run the application containers instead:

```powershell
docker compose up --build
```

The application depends on MongoDB transactions for conflict-safe bookings and ledger updates. The provided local MongoDB container starts as a one-member replica set; MongoDB Atlas supports the same transaction behavior.

## First administrator

The seed command creates one administrator using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`. It refuses to overwrite an existing account. Customer registration is public; staff/admin registration is not. Change the seed credentials before using real data.

## Optional integrations

The core hotel flows do not require external AI or file-storage accounts.

- Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to enable staff/admin room-image uploads. Uploads are limited to JPEG, PNG, or WebP images up to 5 MB.
- Set `AI_PROVIDER` to `openai` or `gemini`, plus `AI_API_KEY` and `AI_MODEL`, to enable the guest concierge. Requests are authenticated and rate-limited; AI output is rendered as text, not HTML.
- To enable retrieval-augmented answers, also set the embedding provider/model/key and create the Atlas Vector Search index from [database/vector-index.json](database/vector-index.json). The retrieval filter uses the authenticated user's `TENANT_ID`; set `VECTOR_DIMENSIONS` and the Atlas index dimensions to the embedding model's actual vector size. Hotel operational records are single-tenant per deployment, so use a separate MongoDB database for each hotel. Do not ingest private guest records or payment data.
- For a frontend hosted separately from the API, set `VITE_API_BASE_URL` at build time to the API origin and configure `FRONTEND_ORIGINS` to the exact frontend origin. Use HTTPS in production; cookie domain/same-site settings must match your deployment topology.

No payment processor is connected. Payment entries are hotel ledger records only; never collect or store card details in this app.

## Verification

```powershell
npm test
npm run lint
npm run build
npm audit --omit=dev
```

`npm test` includes API-boundary tests that do not require MongoDB. Full booking/payment integration tests should run against a disposable MongoDB replica set before release.
The production dependency audit excludes development-only test tooling; run plain `npm audit` to inspect development dependencies as well.

The original desktop tests remain available with a working Python environment:

```powershell
python -m pytest -q
```

## Structure

```text
frontend/
  index.html, login.html, register.html, rooms.html, booking.html
  customer-dashboard.html, admin-dashboard.html
  css/style.css
  js/                         React app, pages, API client, WebSocket hook
  assets/images/              Static image assets
  assets/icons/               Static icon assets
backend/
  app.js                      Express API and authenticated native WebSocket server
  config.js, database.js
  models/                     MongoDB/Mongoose collection schemas
  routes/                     REST route definitions and validation
  controllers/                HTTP handlers
  services/                   Auth, bookings, AI, uploads, audit, RAG
  middleware/                 Auth, RBAC, origin checks, validation, errors
  utils/
database/
  schema.sql                  Note about MongoDB schema ownership
  vector-index.json           Atlas Vector Search index configuration
tests/
  Python desktop regression tests
```

## Checklist / release status

| Screenshot topic | HotelEase implementation |
|---|---|
| React UI, state, forms, routing | React Router pages; controlled availability search; server-side Zod validation |
| Frontend safety and request routing | React text rendering; same-origin API client in development; exact CORS/origin allowlist |
| Express/API security | Helmet, bounded JSON/upload size, rate limits, centralized errors, safe HTTP methods |
| MongoDB/NoSQL | Strict Mongoose schemas, input allowlists, indexed records, replica-set transactions |
| Uploads | Memory-only Multer upload limits and Cloudinary image storage (credentials required) |
| Auth/RBAC | Bcrypt hashing, issuer-checked JWT in HttpOnly cookie, DB-backed Admin/Staff/Customer roles |
| AI and RAG | Optional OpenAI/Gemini calls, rate limits, Atlas vector retrieval filtered by the authenticated tenant |
| Sockets and logging | Cookie-authenticated WebSockets with user/role rooms; Winston logs and database audit records |
| Tests/security checks | API boundary tests, original Python regression tests, ESLint, production build, npm audit in CI |
| Docker/cloud/CI | Non-root API container, Nginx frontend, local Mongo replica-set Compose setup, Vercel/Render config, GitHub Actions |

Cloud accounts, Atlas vector-index creation, production DNS/TLS, provider credentials, branch-protection rules, and a real payment gateway must be configured by the deployer; they cannot be provisioned by source code alone.

The legacy desktop application and its SQLite data are not automatically imported into MongoDB. Export/transform and verify any production data separately before retiring the desktop app.
