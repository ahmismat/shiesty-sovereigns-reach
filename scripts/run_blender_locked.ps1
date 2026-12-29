param(
    [Parameter(Mandatory=$true, Position=0)]
    [string]$ScriptPath,
    [int]$TimeoutSeconds = 360
)

$ErrorActionPreference = "Stop"
$BlenderExe = "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
$LockDir = "C:\Users\ahmis\.gemini\antigravity\brain\c44c44f8-ae52-44d7-8ed8-7df8afa2064b\scratch\blender_gpu.lock"
$PidFile = Join-Path $LockDir "pid.txt"
$StaleSeconds = 240

$ParentDir = Split-Path -Parent $LockDir
if (-not (Test-Path $ParentDir)) {
    New-Item -ItemType Directory -Force -Path $ParentDir | Out-Null
}

$sw = [System.Diagnostics.Stopwatch]::StartNew()
$acquired = $false
while (-not $acquired) {
    try {
        [System.IO.Directory]::CreateDirectory($LockDir) | Out-Null
        # Ensure we actually created a fresh directory atomically using a create-new marker file
        $fs = [System.IO.File]::Open($PidFile, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
        $bytes = [System.Text.Encoding]::UTF8.GetBytes("$PID`n$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())`n$ScriptPath`n")
        $fs.Write($bytes, 0, $bytes.Length)
        $fs.Close()
        $acquired = $true
    } catch {
        if (Test-Path $LockDir) {
            try {
                $age = ((Get-Date) - (Get-Item $LockDir).LastWriteTime).TotalSeconds
                if ($age -gt $StaleSeconds) {
                    Remove-Item -Path $LockDir -Recurse -Force -ErrorAction SilentlyContinue
                    continue
                }
            } catch {}
        }
        if ($sw.Elapsed.TotalSeconds -ge $TimeoutSeconds) {
            throw "Timed out waiting $TimeoutSeconds s for Blender GPU lock at $LockDir"
        }
        Start-Sleep -Milliseconds 500
    }
}

try {
    & $BlenderExe --background --python $ScriptPath
    exit $LASTEXITCODE
} finally {
    if ($acquired -and (Test-Path $LockDir)) {
        Remove-Item -Path $LockDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}
