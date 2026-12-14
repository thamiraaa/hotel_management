# HotelEase Test Execution Report

**Run date:** 2026-12-08  
**Environment:** Windows, Python 3.14.6

## Automated tests

Command:

```text
python -m pytest -q
```

Result: **9 passed**.

Coverage includes:

- SQLite schema initialization, demo seeding, authentication, and integrity checks.
- Duplicate/overlapping reservation rejection.
- Atomic payment-to-invoice balance updates and payment refunds.
- Reservation check-in/check-out and room-status transitions.
- Guest registration and login/profile linkage.
- Catalog CRUD and staff-login provisioning.
- Invoice PDF and booking CSV generation.
- Consistent SQLite backup creation and integrity verification.

Pytest emitted one deprecation warning from the installed third-party `anyio` pytest plugin (`CallSpec2` alias). It did not affect test results.

## Additional verification

- `python -m compileall -q hotelease main.py tests` — passed.
- Pylance Python syntax checks on the application entry point, UI, database schema, services, configuration, and tests — no syntax errors.
- Application database `hotelease_data/hotelease.db` — `PRAGMA integrity_check` returned `ok`; demo data contains 5 users, 8 guests, 5 staff records, 14 rooms, 5 room categories, 20 bookings, 17 payments, 19 invoices, 5 reviews, and 4 notifications.
- Desktop smoke run rendered the administrator and guest workspaces. Captured login, administrator dashboard, guest dashboard, and room inventory screenshots are in `screenshots/`.

## Security notes

- Passwords are stored as salted bcrypt hashes; the application does not store raw passwords.
- Database operations use parameterized SQL, foreign keys, and transactional booking/payment updates.
- Seeded demo credentials are intentionally documented for local demonstration and must be changed before using real guest data.
- Payment records are hotel ledger entries; this project does not connect to a payment processor or handle card data.

## Full-stack web migration verification

**Run date:** 2026-12-09

- `npm test` — 7 API-boundary tests passed.
- `npm run lint` — backend and frontend passed.
- `npm run build` — Vite production build passed for all seven HTML entry points.
- `npm audit --omit=dev` — 0 production vulnerabilities. Plain `npm audit` reports moderate advisories in the Jest glob/minimatch test-tool dependency tree.
- Vite smoke check — root, login, register, rooms, booking, customer dashboard, admin dashboard, and React entry module returned HTTP 200.
- `python -m pytest -q` — original 9 desktop regression tests passed.

Docker was unavailable in the validation environment, so MongoDB transaction workflows, replica-set startup, container builds, and live third-party integrations were not exercised end-to-end. Use a disposable MongoDB replica set or Atlas before deployment.

## Final validation — 2026-12-11

- `npm test` — 9 passed, 4 MongoDB integration tests skipped because `MONGODB_TEST_URI` was not configured.
- `npm run lint` — backend and frontend passed.
- `npm run build` — Vite production build passed.
- `npm audit --omit=dev` — 0 vulnerabilities.
- `npm audit` — 18 moderate advisories remain in the Jest development-tool dependency tree (glob/minimatch). No production dependency advisory was reported.
- `python -m pytest -q` — 9 passed, with one third-party anyio deprecation warning.
- Docker/Compose and live Atlas/Cloudinary/AI integrations remain deployer credentials-dependent and were not exercised in this environment.
