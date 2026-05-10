# Runs a local HTTP server so the site is not opened as file:// (avoids Chromium file-origin warnings).
Set-Location -LiteralPath $PSScriptRoot

# Dedicated port for this project — 8080 is often used by other dev servers/apps.
$port = 9173
$url = "http://localhost:$port/"
Write-Host "Serving at $url"
Write-Host "Press Ctrl+C to stop."
Write-Host ""

$python = Get-Command python -ErrorAction SilentlyContinue
$pyLauncher = Get-Command py -ErrorAction SilentlyContinue

if ($python) {
    Start-Process $url | Out-Null
    & $python.Source -m http.server $port
    exit $LASTEXITCODE
}

if ($pyLauncher) {
    Start-Process $url | Out-Null
    & $pyLauncher.Source -m http.server $port
    exit $LASTEXITCODE
}

Write-Host "Python not found. Options:"
Write-Host "  1. Install Python from https://www.python.org/downloads/"
Write-Host "  2. Run: npx --yes serve -l $port"
exit 1
