@echo off
setlocal
cd /d "%~dp0"
set PORT=9173

echo Serving THIS project at http://localhost:%PORT%  (avoid 8080 if another app uses it)
echo Press Ctrl+C to stop.
echo.

where python >nul 2>&1 && (
  start "" "http://localhost:%PORT%/"
  python -m http.server %PORT%
  goto :eof
)

where py >nul 2>&1 && (
  start "" "http://localhost:%PORT%/"
  py -m http.server %PORT%
  goto :eof
)

echo Python was not found. Install Python from https://www.python.org/downloads/
echo or run from PowerShell:  npx --yes serve -l %PORT%
pause
