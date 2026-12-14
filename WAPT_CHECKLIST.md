# SECE WAPT Checklist — HotelEase

| Section | Control / Requirement | Status | Evidence File Path |
|---|---|---|---|
| **A** | Bcrypt >= 10 rounds (12 rounds) for all passwords | Yes | `backend/services/authService.js`, `backend/controllers/staffController.js`, `backend/scripts/seed-admin.js` |
| **A** | Strong password policy (12+ chars, upper, lower, digit, symbol) | Yes | `backend/utils/validators.js`, `frontend/js/schemas.js` |
| **A** | JWT stored in `HttpOnly`, `Secure`, `SameSite` cookies | Yes | `backend/controllers/authController.js`, `backend/config.js` |
| **A** | Session timeout enforced (8-hour JWT & cookie expiry + Socket.io timer) | Yes | `backend/services/authService.js`, `backend/controllers/authController.js`, `backend/services/webSocketHub.js` |
| **A** | Logout invalidates active & copied sessions via `sessionVersion` | Yes | `backend/controllers/authController.js`, `backend/middleware/auth.js`, `backend/models/User.js` |
| **A** | Account lockout after repeated failed logins (5 attempts -> 15 min) | Yes | `backend/services/authService.js`, `backend/models/User.js` |
| **A** | No hardcoded default accounts (seed requires `.env` credentials) | Yes | `backend/scripts/seed-admin.js`, `.env.example` |
| **A** | Role-Based Access Control (RBAC) middleware (`Customer`, `Staff`, `Admin`) | Yes | `backend/middleware/auth.js`, `backend/routes/adminRoutes.js`, `backend/routes/staffRoutes.js`, `backend/routes/roomRoutes.js` |
| **B.1** | Ownership check on every `:id` route (no IDOR on bookings, invoices, reviews) | Yes | `backend/controllers/bookingController.js`, `backend/controllers/invoiceController.js`, `backend/controllers/reviewController.js` |
| **B.2** | HTTPS enforced in production (`426` reject on cleartext) | Yes | `backend/app.js`, `render.yaml`, `vercel.json`, `frontend/js/api.js` |
| **B.2** | No hardcoded secrets; `.env` in `.gitignore`; complete `.env.example` | Yes | `.gitignore`, `.env.example`, `backend/config.js` |
| **B.3** | NoSQL injection defense (`express-mongo-sanitize` + strict Mongoose schemas) | Yes | `backend/app.js`, `backend/models/*.js` |
| **B.5** | Helmet security headers, strict CORS allowlist (Vercel URL), origin guard | Yes | `backend/app.js`, `backend/middleware/originGuard.js`, `frontend/nginx.conf`, `vercel.json` |
| **B.5** | Stack traces hidden in production API responses and UI ErrorBoundary | Yes | `backend/middleware/errorHandler.js`, `frontend/js/components/ErrorBoundary.jsx` |
| **B.6** | `npm audit` executed locally and in GitHub Actions CI | Yes | `package.json`, `.github/workflows/ci.yml`, `TEST_REPORT.md` |
| **B.9** | Winston + MongoDB audit logs for login, failed login, admin actions, bookings | Yes | `backend/utils/logger.js`, `backend/services/auditService.js`, `backend/models/ActivityLog.js`, `backend/controllers/adminController.js` |
| **B.10** | Outbound URL allowlist (SSRF defense for OpenAI, Gemini, Pinecone, Cloudinary, Axios) | Yes | `backend/utils/outboundAllowlist.js`, `backend/services/aiService.js`, `backend/services/knowledgeService.js`, `frontend/js/api.js` |
| **C** | Zod validation on both client (React Hook Form) and server (Express) | Yes | `frontend/js/schemas.js`, `backend/middleware/validate.js`, `backend/routes/*.js` |
| **C** | File upload validation: JPEG/PNG/WebP MIME + magic-byte signature, max 5 MB | Yes | `backend/routes/uploadRoutes.js`, `backend/services/uploadService.js` |
| **C** | Cloudinary HTTPS URL validated and stored in MongoDB | Yes | `backend/services/uploadService.js`, `backend/routes/roomRoutes.js` |
| **D** | Authentication enforced on all private endpoints & Socket.io handshake | Yes | `backend/middleware/auth.js`, `backend/services/webSocketHub.js`, `backend/routes/*.js` |
| **D** | `express-rate-limit` with stricter limits on login, register, and AI routes | Yes | `backend/app.js`, `backend/routes/aiRoutes.js`, `backend/routes/adminRoutes.js` |
| **D** | All third-party API keys (AI, Pinecone, Cloudinary, JWT) kept on backend only | Yes | `backend/config.js`, `.env.example` |
| **E** | Multi-stage Dockerfiles with non-root user (`node` / `nginx-unprivileged`) | Yes | `backend/Dockerfile`, `frontend/Dockerfile` |
| **E** | Docker Compose stack for frontend + backend + MongoDB replica set | Yes | `docker-compose.yml` |
| **F** | Tenant-isolated vector search (Pinecone namespace/filter + MongoDB fallback) | Yes | `backend/services/knowledgeService.js`, `database/vector-index.json` |
| **F** | No exposed config files or unauthenticated admin routes | Yes | `backend/routes/adminRoutes.js`, `backend/routes/staffRoutes.js`, `.dockerignore`, `frontend/nginx.conf` |

> Note: Production cloud infrastructure controls (MongoDB Atlas network rules, TLS certificates, GitHub branch protection toggle, and provider secrets) are configured in the deployer's cloud dashboards.
