# ================================================================
# HOTELEASE - PROJECT STARTUP SCRIPT
# ================================================================
# This script starts the entire HotelEase project with all services
# ================================================================

Write-Host "================================================" -ForegroundColor Cyan
Write-Host "    HotelEase Project Startup" -ForegroundColor Green
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""

# ================================================================
# STEP 1: Kill any existing Node processes
# ================================================================
Write-Host "[1/7] Stopping any existing Node processes..." -ForegroundColor Yellow
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Write-Host "✓ Done" -ForegroundColor Green
Write-Host ""

# ================================================================
# STEP 2: Navigate to project root
# ================================================================
Write-Host "[2/7] Navigating to project directory..." -ForegroundColor Yellow
$projectPath = "c:\Users\Thamira\OneDrive\Desktop\hotel management"
Set-Location $projectPath
Write-Host "✓ Location: $projectPath" -ForegroundColor Green
Write-Host ""

# ================================================================
# STEP 3: Install dependencies
# ================================================================
Write-Host "[3/7] Installing npm dependencies..." -ForegroundColor Yellow
npm install
Write-Host "✓ Dependencies installed" -ForegroundColor Green
Write-Host ""

# ================================================================
# STEP 4: Seed the database (optional - only if needed)
# ================================================================
Write-Host "[4/7] Database setup..." -ForegroundColor Yellow
Write-Host "Run these commands if first time:" -ForegroundColor Cyan
Write-Host "  npm run seed:admin --workspace backend" -ForegroundColor Gray
Write-Host "  npm run seed:demo" -ForegroundColor Gray
Write-Host ""

# ================================================================
# STEP 5: Start MongoDB
# ================================================================
Write-Host "[5/7] Starting MongoDB..." -ForegroundColor Yellow
docker compose up -d mongodb
Start-Sleep -Seconds 3
Write-Host "✓ MongoDB started on port 27017" -ForegroundColor Green
Write-Host ""

# ================================================================
# STEP 6: Display startup instructions
# ================================================================
Write-Host "[6/7] Services ready! Open NEW PowerShell windows for:" -ForegroundColor Yellow
Write-Host ""
Write-Host "  WINDOW 1 - Backend API:" -ForegroundColor Cyan
Write-Host "    cd backend" -ForegroundColor Gray
Write-Host "    npm run dev" -ForegroundColor Gray
Write-Host "    → Listens on http://localhost:4000/api" -ForegroundColor Green
Write-Host ""
Write-Host "  WINDOW 2 - Frontend React:" -ForegroundColor Cyan
Write-Host "    cd frontend" -ForegroundColor Gray
Write-Host "    npm run dev" -ForegroundColor Gray
Write-Host "    → Opens on http://localhost:5173" -ForegroundColor Green
Write-Host ""

# ================================================================
# STEP 7: Final instructions
# ================================================================
Write-Host "[7/7] Ready to go!" -ForegroundColor Yellow
Write-Host ""
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "NEXT STEPS:" -ForegroundColor Green
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "1. Open TWO new PowerShell windows" -ForegroundColor White
Write-Host "2. In Window 1: cd backend; npm run dev" -ForegroundColor Gray
Write-Host "3. In Window 2: cd frontend; npm run dev" -ForegroundColor Gray
Write-Host "4. Open browser: http://localhost:5173" -ForegroundColor Gray
Write-Host "5. Navigate to any hotel to see Hotel Detail Page" -ForegroundColor Gray
Write-Host ""
Write-Host "API Endpoints:" -ForegroundColor Cyan
Write-Host "  - Backend: http://localhost:4000/api" -ForegroundColor Gray
Write-Host "  - Docs: See backend/routes/" -ForegroundColor Gray
Write-Host ""
Write-Host "Useful Commands:" -ForegroundColor Cyan
Write-Host "  npm test          # Run tests" -ForegroundColor Gray
Write-Host "  npm run lint      # Run linter" -ForegroundColor Gray
Write-Host "  npm run build     # Build for production" -ForegroundColor Gray
Write-Host ""
Write-Host "================================================" -ForegroundColor Green
Write-Host ""
