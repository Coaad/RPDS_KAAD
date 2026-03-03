@echo off
REM =============================================================
REM  RPDS – Start Backend (Windows, Python 3.13 compatible)
REM  Run from: rpds\  (double-click or run from cmd)
REM =============================================================
cd /d "%~dp0backend"

echo [RPDS] Installing backend dependencies (Python 3.13 compatible)...
python -m pip install --upgrade pip --quiet

REM Core deps (numpy 2.x / sklearn 1.6 for Python 3.13)
python -m pip install -r requirements.txt

REM PyTorch CPU-only (Python 3.13 needs 2.6+, special index URL)
echo [RPDS] Installing PyTorch (CPU)...
python -m pip install torch --index-url https://download.pytorch.org/whl/cpu --quiet

echo.
echo [RPDS] Creating required directories...
if not exist models mkdir models
if not exist logs mkdir logs

echo.
echo [RPDS] Starting KAAD Core API on http://localhost:8000
echo [RPDS] Swagger docs at  http://localhost:8000/docs
echo [RPDS] Press Ctrl+C to stop.
echo.
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
