# 🚀 HotelEase — Start Here

## Quick Start (Copy & Paste)

### Option 1: Automatic Script (Easiest)

**PowerShell:**
```powershell
.\RUN_PROJECT.ps1
```

**Command Prompt:**
```cmd
RUN_PROJECT.bat
```

Then follow the on-screen instructions.

---

### Option 2: Manual Commands (Step by Step)

**Step 1: Kill old processes**
```powershell
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
```

**Step 2: Go to project directory**
```powershell
cd "c:\Users\Thamira\OneDrive\Desktop\hotel management"
```

**Step 3: Install dependencies**
```powershell
npm install
```

**Step 4: Start MongoDB**
```powershell
docker compose up -d mongodb
Start-Sleep -Seconds 3
```

**Step 5: Seed database (first time only)**
```powershell
npm run seed:admin --workspace backend
npm run seed:demo
```

---

## ⚡ Start the App (3 Separate Windows)

### Window 1: Backend API
```powershell
cd backend
npm run dev
```
✓ Listens on `http://localhost:4000/api`

### Window 2: Frontend React
```powershell
cd frontend
npm run dev
```
✓ Opens on `http://localhost:5173`

### Window 3: MongoDB (Already Started)
```powershell
docker compose ps
```
✓ Verify MongoDB is running

---

## 🌐 Open in Browser

1. **Frontend:** http://localhost:5173
2. **Hotel Detail Page:** http://localhost:5173/hotels
3. **Backend API:** http://localhost:4000/api/health

---

## 🧪 Testing & Validation

```powershell
# Run all tests
npm test

# Run linting
npm run lint

# Build for production
npm run build

# Check security vulnerabilities
npm audit --omit=dev
```

---

## 📋 Available Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start frontend + backend dev servers |
| `npm test` | Run Jest test suite (15 tests) |
| `npm run lint` | Run ESLint (backend + frontend) |
| `npm run build` | Build Vite production bundle |
| `npm audit --omit=dev` | Check production vulnerabilities |
| `npm run seed:admin --workspace backend` | Create admin user |
| `npm run seed:demo` | Seed 10+ hotels, 30+ rooms, 100+ reviews |
| `docker compose up -d mongodb` | Start MongoDB container |
| `docker compose ps` | Check MongoDB status |
| `docker compose down` | Stop MongoDB |

---

## 🔥 Troubleshooting

### "Port 4000 already in use"
```powershell
# Kill all Node processes
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

# Try again
cd backend
npm run dev
```

### "MongoDB connection refused"
```powershell
# Ensure MongoDB is running
docker compose up -d mongodb
Start-Sleep -Seconds 3
docker compose ps
```

### "Database is empty"
```powershell
# Seed the database
npm run seed:admin --workspace backend
npm run seed:demo
```

### "Frontend won't load"
```powershell
# Kill frontend process and restart
Get-Process node | Stop-Process -Force
Start-Sleep -Seconds 2

cd frontend
npm run dev
```

---

## 📁 Project Structure

```
hotel management/
├── backend/
│   ├── app.js                 # Express server
│   ├── routes/
│   │   ├── hotelRoutes.js    # Hotel APIs
│   │   └── wishlistRoutes.js # Wishlist APIs
│   ├── controllers/
│   │   └── hotelController.js # Handlers
│   ├── models/
│   │   ├── Hotel.js
│   │   ├── HotelReview.js
│   │   └── Wishlist.js
│   ├── package.json
│   └── npm run dev            # Starts on :4000
├── frontend/
│   ├── js/
│   │   ├── pages/
│   │   │   └── HotelDetailPage.jsx  # Main page
│   │   └── App.jsx            # Routes
│   ├── css/
│   │   └── details.css        # Styling
│   ├── package.json
│   └── npm run dev            # Starts on :5173
├── docker-compose.yml         # MongoDB config
├── package.json               # Root monorepo
└── .env                       # Environment vars
```

---

## 🎯 Hotel Detail Page Features

✓ **Professional Layout** (8 sections)
- Navbar with branding
- Search strip (destination, dates, guests)
- Breadcrumb navigation
- Photo gallery with lightbox
- Sticky tabs
- Hotel header + highlights
- Review scores + guest quotes
- Room cards
- AI recommendations
- Facilities grid
- Reviews with filters
- Location map
- Policies section
- Floating Concierge chat

✓ **Backend APIs**
- `/api/hotels/search` — Search hotels
- `/api/hotels/suggest` — Autocomplete
- `/api/hotels/:id` — Get hotel detail
- `/api/hotels/:id/reviews` — List reviews
- `/api/hotels/:id/rooms` — Check availability
- `/api/wishlist` — Save hotels

✓ **Security**
- Zod validation (client + server)
- NoSQL injection defense
- JWT authentication
- Role-based access control
- Ownership checks (no IDOR)
- Rate limiting
- Audit logging

---

## ✅ Verification Checklist

After starting the app:

- [ ] Frontend loads at `http://localhost:5173`
- [ ] Backend API responds at `http://localhost:4000/api`
- [ ] Can navigate to a hotel detail page
- [ ] Photo gallery loads
- [ ] Tabs are clickable
- [ ] Review filters work
- [ ] Can save to wishlist (after login)
- [ ] Concierge chat opens
- [ ] Tests pass: `npm test`
- [ ] Linting clean: `npm run lint`

---

## 📞 Quick Reference

```powershell
# Everything in one script
.\RUN_PROJECT.ps1

# Then open 2 more PowerShell windows:
# Window 1:
cd backend; npm run dev

# Window 2:
cd frontend; npm run dev

# Then visit: http://localhost:5173
```

---

## 🎓 Project Status

| Component | Status |
|-----------|--------|
| Frontend (Hotel Detail Page) | ✅ Complete |
| Backend APIs (9 endpoints) | ✅ Complete |
| Database Models (3 models) | ✅ Complete |
| Security (WAPT controls) | ✅ Complete |
| Tests (15 tests) | ✅ Passing |
| Linting (ESLint) | ✅ Clean |
| Build (Production) | ✅ Working |
| Documentation | ✅ Complete |

---

**Ready to go! 🚀**

Run `.\RUN_PROJECT.ps1` or follow the manual steps above.

