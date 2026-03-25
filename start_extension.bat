@echo off
REM =============================================================
REM  RDPS_KAAD — Build Extension (Windows)
REM  Run from: RDPS_KAAD\  (double-click or run from cmd)
REM =============================================================
echo [RDPS_KAAD] Building Chrome Extension...
echo.

cd /d "%~dp0extension"

REM Install dependencies if needed
if not exist node_modules (
    echo [RDPS_KAAD] Installing dependencies...
    call npm install
    echo.
)

REM Build the extension
echo [RDPS_KAAD] Compiling TypeScript to IIFE bundles...
call npm run build

if %ERRORLEVEL% neq 0 (
    echo.
    echo [RDPS_KAAD] Build FAILED. Check errors above.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   RDPS_KAAD Extension Built Successfully!
echo ============================================================
echo.
echo   Output:  extension\dist\
echo     - content_script.js  (3D robot + threat detection)
echo     - background.js      (service worker + API bridge)
echo     - popup.js           (popup dashboard)
echo.
echo   To load in Chrome:
echo     1. Open chrome://extensions/
echo     2. Enable "Developer mode" (top right toggle)
echo     3. Click "Load unpacked"
echo     4. Navigate to: %~dp0extension
echo     5. Click "Select Folder"
echo.
echo   Make sure the backend is running:
echo     start_backend.bat
echo ============================================================
pause
