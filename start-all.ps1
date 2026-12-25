param(
    [switch]$Restart
)

# TechPulse AI Full-Stack Launcher (Windows PowerShell 5.1+)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$ToolsDir = Join-Path $Root "tools"
$TunnelLog = Join-Path $ToolsDir "cloudflared.log"
$MobileEnv = Join-Path $Root "mobile\.env"

function Get-ListeningPids {
    param([int]$Port)
    Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique
}

function Stop-PortProcesses {
    param([int]$Port, [string]$Label)
    $pids = Get-ListeningPids -Port $Port
    foreach ($procId in $pids) {
        if ($procId -and $procId -gt 0) {
            Write-Host "Stopping existing $Label (PID $procId on port $Port)..." -ForegroundColor Yellow
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        }
    }
}

function Wait-HttpOk {
    param([string]$Url, [int]$TimeoutSeconds = 20)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
            if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 400) {
                return $true
            }
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    return $false
}

function Set-MobileApiUrl {
    param([string]$Url)
    $lines = @()
    if (Test-Path $MobileEnv) {
        $lines = @(Get-Content $MobileEnv | Where-Object { $_ -and ($_ -notmatch "^EXPO_PUBLIC_API_URL=") })
    }
    [string[]]$updated = @("EXPO_PUBLIC_API_URL=$Url") + $lines
    [System.IO.File]::WriteAllLines($MobileEnv, $updated, [System.Text.UTF8Encoding]::new($false))

    $appJsonPath = Join-Path $Root "mobile\app.json"
    if (Test-Path $appJsonPath) {
        $cfg = Get-Content $appJsonPath -Raw | ConvertFrom-Json
        if (-not $cfg.expo.extra) {
            $cfg.expo | Add-Member -NotePropertyName "extra" -NotePropertyValue ([pscustomobject]@{})
        }
        $cfg.expo.extra | Add-Member -NotePropertyName "apiUrl" -NotePropertyValue $Url -Force
        $jsonText = $cfg | ConvertTo-Json -Depth 10
        [System.IO.File]::WriteAllText($appJsonPath, $jsonText, [System.Text.UTF8Encoding]::new($false))
    }
}

if ($Restart) {
    Stop-PortProcesses -Port 8081 -Label "Expo Dev Server"
    Stop-PortProcesses -Port 8000 -Label "FastAPI Backend"
    Stop-PortProcesses -Port 4000 -Label "Video Engine"
    Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
}

# 1. Remotion Video Engine (port 4000)
if (Get-ListeningPids -Port 4000) {
    Write-Host "Video Engine already running on port 4000." -ForegroundColor DarkCyan
} else {
    Write-Host "Starting TechPulse AI Video Engine (port 4000)..." -ForegroundColor Cyan
    Start-Process -FilePath "node" `
        -ArgumentList "src/server.mjs" `
        -WorkingDirectory (Join-Path $Root "video-engine") `
        -WindowStyle Minimized | Out-Null
}

if (Wait-HttpOk -Url "http://127.0.0.1:4000/health" -TimeoutSeconds 15) {
    Write-Host "  Video Engine healthy: http://127.0.0.1:4000/health" -ForegroundColor Green
} else {
    Write-Warning "Video Engine on port 4000 did not respond to /health in time."
}

# 2. FastAPI Backend API (port 8000)
if (Get-ListeningPids -Port 8000) {
    Write-Host "FastAPI Backend already running on port 8000." -ForegroundColor DarkCyan
} else {
    Write-Host "Starting TechPulse AI Backend API (port 8000)..." -ForegroundColor Cyan
    $uvicornExe = Join-Path $Root "backend\venv\Scripts\uvicorn.exe"
    Start-Process -FilePath $uvicornExe `
        -ArgumentList "app.main:app", "--host", "0.0.0.0", "--port", "8000" `
        -WorkingDirectory (Join-Path $Root "backend") `
        -WindowStyle Minimized | Out-Null
}

if (Wait-HttpOk -Url "http://127.0.0.1:8000/api/health" -TimeoutSeconds 20) {
    Write-Host "  Backend API healthy: http://127.0.0.1:8000/api/health" -ForegroundColor Green
} else {
    Write-Warning "Backend API on port 8000 did not respond to /api/health in time."
}

# 3. Public HTTPS Tunnel for Backend (port 8000 via cloudflared)
$cloudflaredExe = Join-Path $ToolsDir "cloudflared.exe"
if (-not (Test-Path $cloudflaredExe)) {
    $cmd = Get-Command "cloudflared" -ErrorAction SilentlyContinue
    if ($cmd) { $cloudflaredExe = $cmd.Source } else { $cloudflaredExe = $null }
}

$tunnelUrl = $null
if ($cloudflaredExe) {
    $existingCf = Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue
    if (-not $existingCf) {
        New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null
        Remove-Item $TunnelLog -ErrorAction SilentlyContinue
        Write-Host "Starting Cloudflare HTTPS tunnel for port 8000..." -ForegroundColor Cyan
        Start-Process -FilePath $cloudflaredExe `
            -ArgumentList "tunnel", "--url", "http://127.0.0.1:8000", "--no-autoupdate", "--logfile", $TunnelLog `
            -WindowStyle Hidden | Out-Null
    } else {
        Write-Host "Cloudflare tunnel already running." -ForegroundColor DarkCyan
    }

    $deadline = (Get-Date).AddSeconds(20)
    while ((Get-Date) -lt $deadline -and -not $tunnelUrl) {
        if (Test-Path $TunnelLog) {
            $raw = Get-Content $TunnelLog -Raw -ErrorAction SilentlyContinue
            $match = [regex]::Match($raw, "https://[a-z0-9-]+\.trycloudflare\.com")
            if ($match.Success) {
                $tunnelUrl = $match.Value
                break
            }
        }
        Start-Sleep -Seconds 1
    }
}

if ($tunnelUrl) {
    if (Wait-HttpOk -Url "$tunnelUrl/api/health" -TimeoutSeconds 20) {
        Write-Host "  Backend HTTPS Tunnel healthy: $tunnelUrl/api/health" -ForegroundColor Green
        Set-MobileApiUrl -Url $tunnelUrl
        Write-Host "  Updated mobile/.env EXPO_PUBLIC_API_URL=$tunnelUrl" -ForegroundColor Green
    } else {
        Write-Warning "Tunnel URL $tunnelUrl created, but /api/health probe timed out."
    }
} else {
    $lanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
        Select-Object -First 1 -ExpandProperty IPAddress)
    if ($lanIp) {
        Write-Warning "cloudflared tunnel unavailable; keeping/using LAN URL http://${lanIp}:8000"
    }
}

# 4. Expo Dev Server with Tunnel (port 8081)
if (Get-ListeningPids -Port 8081) {
    Write-Host "Expo Dev Server already running on port 8081. Use -Restart to relaunch." -ForegroundColor DarkCyan
} else {
    Write-Host "Starting TechPulse AI Expo Dev Server (port 8081, --tunnel --clear)..." -ForegroundColor Green
    Set-Location (Join-Path $Root "mobile")
    npx.cmd expo start --port 8081 --tunnel --clear
}
