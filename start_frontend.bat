@echo off
REM =============================================================
REM  RPDS – Start Frontend (Windows)
REM  Run from: rpds\
REM =============================================================
echo [RPDS] Installing frontend dependencies...
cd frontend
call npm install

echo.
echo [RPDS] Starting Next.js dev server on http://localhost:3000
call npm run dev
