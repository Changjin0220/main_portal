@echo off
setlocal
cd /d "%~dp0"

echo Starting main_portal...
echo.
echo If Windows asks about network access, allow it for this local server.
echo Press Ctrl+C in this window to stop the server.
echo.

set "PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not exist "%PY%" (
  where py >nul 2>nul && (set "PY=py -3") || (set "PY=python")
)

start "" "http://localhost:8080"
%PY% server.py
pause
