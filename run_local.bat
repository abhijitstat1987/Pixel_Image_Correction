@echo off
:: ============================================================
:: Pixel Image Correction — Local Dev Launcher
:: Starts backend (FastAPI/uvicorn on :8001) and
:: frontend (Vite/pnpm on :5173) in separate windows.
::
:: IMPORTANT:
::   - Uses venv\Scripts\python.exe  (avoids miniconda3 conflict)
::   - SET PYTHONPATH=               (clears machine-level miniconda3 path)
::   - Port 8001                     (8000 occupied by another process)
::   - --reload-dir app              (prevents reload loop from venv changes)
:: ============================================================

SET ROOT=%~dp0
SET BACKEND=%ROOT%backend
SET FRONTEND=%ROOT%Image Correction Application

echo.
echo  Starting Pixel Image Correction (local dev)
echo  Backend  : http://localhost:8001
echo  Frontend : http://localhost:5173
echo  API Docs : http://localhost:8001/docs
echo.

:: ---- Backend -----------------------------------------------
start "Pixel Backend (port 8001)" cmd /k "SET PYTHONPATH= && cd /d "%BACKEND%" && venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload --reload-dir app"

:: Give backend a moment to bind before frontend starts
timeout /t 3 /nobreak >nul

:: ---- Frontend ----------------------------------------------
start "Pixel Frontend (port 5173)" cmd /k "cd /d "%FRONTEND%" && pnpm dev"

echo  Both servers started in separate windows.
echo  Press any key to exit this launcher window.
pause >nul
