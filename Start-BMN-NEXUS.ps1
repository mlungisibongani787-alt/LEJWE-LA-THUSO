Set-Location $PSScriptRoot
$python = Get-Command py -ErrorAction SilentlyContinue
if ($python) {
  Start-Process "http://localhost:8000"
  py -m http.server 8000
} else {
  $python = Get-Command python -ErrorAction SilentlyContinue
  if (-not $python) { Write-Host "Python 3 is required. Install Python and run this launcher again."; Read-Host "Press Enter"; exit 1 }
  Start-Process "http://localhost:8000"
  python -m http.server 8000
}
