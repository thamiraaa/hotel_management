@echo off
REM ================================================================
REM HOTELEASE - PROJECT STARTUP SCRIPT (Windows Batch)
REM ================================================================

setlocal enabledelayedexpansion

echo.
echo ================================================================
echo     HotelEase Project Startup
echo ================================================================
echo.

REM Kill any existing Node processes
echo [1/5] Stopping any existing Node processes...
taskkill /F /IM node.exe 2>nul
timeout /t 2 /nobreak >nul
echo.

REM Navigate to project
echo [2/5] Navigating to project directory...
cd /d "c:\Users\Thamira\OneDrive\Desktop\hotel management"
echo Current location: %cd%
echo.

REM Install dependencies
echo [3/5] Installing npm dependencies...
call npm install
echo.

REM Start MongoDB
echo [4/5] Starting MongoDB...
docker compose up -d mongodb
timeout /t 3 /nobreak >nul
echo MongoDB started on port 27017
echo.

REM Display instructions
echo [5/5] Ready to go!
echo.
echo ================================================================
echo NEXT STEPS - Open NEW Command Prompt windows for:
echo ================================================================
echo.
echo WINDOW 1 - Backend API:
echo   cd backend
echo   npm run dev
echo   (Listens on http://localhost:4000/api)
echo.
echo WINDOW 2 - Frontend React:
echo   cd frontend
echo   npm run dev
echo   (Opens on http://localhost:5173)
echo.
echo ================================================================
echo.
echo Then open browser: http://localhost:5173
echo Navigate to any hotel to see Hotel Detail Page!
echo.
echo Useful Commands:
echo   npm test          - Run tests
echo   npm run lint      - Run linter
echo   npm run build     - Build for production
echo.
pause
