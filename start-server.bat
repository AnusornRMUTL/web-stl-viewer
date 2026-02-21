@echo off
REM Run this from any location — script will use its own folder as web root.
pushd %~dp0
REM Start a new Command window running the Python simple HTTP server
start "STL Server" cmd /k "python -m http.server 8000"
REM Small delay so server has time to start
timeout /t 1 >nul
REM Open default browser to the server root
start "" "http://localhost:8000/"
popd
exit /b 0
