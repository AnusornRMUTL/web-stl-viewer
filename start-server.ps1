# PowerShell script to start a simple HTTP server and open the browser (runs from script folder)
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
Push-Location $scriptDir
# Start server in a new PowerShell window and keep it open
Start-Process -FilePath powershell -ArgumentList '-NoExit','-Command','python -m http.server 8000'
Start-Sleep -Seconds 1
Start-Process 'http://localhost:8000/'
Pop-Location
