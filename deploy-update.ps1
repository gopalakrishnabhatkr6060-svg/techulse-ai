param(
    [string]$Message = "TechPulse AI auto-update",
    [string]$Branch = "preview",
    [switch]$BuildApk
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "1/3 Running backend tests..." -ForegroundColor Cyan
Set-Location (Join-Path $Root "backend")
& .\venv\Scripts\python.exe -m unittest discover -s tests -v
if ($LASTEXITCODE -ne 0) { throw "Backend tests failed." }

Write-Host "2/3 Running mobile TypeScript check..." -ForegroundColor Cyan
Set-Location (Join-Path $Root "mobile")
npx.cmd tsc --noEmit
if ($LASTEXITCODE -ne 0) { throw "Mobile TypeScript check failed." }

if ($BuildApk) {
    Write-Host "3/3 Triggering EAS Android APK build..." -ForegroundColor Green
    npx.cmd eas-cli@latest build --platform android --profile $Branch
} else {
    Write-Host "3/3 Publishing Expo OTA update (no APK reinstall needed)..." -ForegroundColor Green
    npx.cmd eas-cli@latest update --branch $Branch --environment $Branch --message $Message --non-interactive
}
