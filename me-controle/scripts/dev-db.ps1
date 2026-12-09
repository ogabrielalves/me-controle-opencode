param([ValidateSet("start", "stop", "status", "reset")][string]$Action = "start")

$bin = "C:\Program Files\PostgreSQL\17\bin"
$root = Join-Path (Split-Path $PSScriptRoot -Parent) "..\dev-db"
$root = [System.IO.Path]::GetFullPath($root)
$data = Join-Path $root "data"
$log = Join-Path $root "postgres.log"
$url = "postgresql://postgres@127.0.0.1:5433/mecontrole_dev"

function Test-Up { & "$bin\psql.exe" -h 127.0.0.1 -p 5433 -U postgres -d postgres -tAc "select 1" 2>$null | Out-Null; return ($LASTEXITCODE -eq 0) }

function Start-Db {
  if (Test-Up) { Write-Host "Já está rodando."; return }
  if (-not (Test-Path $data)) {
    New-Item -ItemType Directory -Force $root | Out-Null
    & "$bin\initdb.exe" -D $data -U postgres -A trust -E UTF8 --locale=C | Out-Null
  }
  $a = "-D `"$data`" -o `"-p 5433 -c listen_addresses=127.0.0.1`" -l `"$log`" start"
  Start-Process -WindowStyle Hidden -FilePath "$bin\pg_ctl.exe" -ArgumentList $a
  for ($i = 0; $i -lt 20 -and -not (Test-Up); $i++) { Start-Sleep 1 }
  & "$bin\createdb.exe" -h 127.0.0.1 -p 5433 -U postgres mecontrole_dev 2>$null
  Write-Host "Banco local no ar: $url"
}

function Stop-Db { & "$bin\pg_ctl.exe" -D $data stop -m fast | Out-Null; Write-Host "Parado." }

switch ($Action) {
  "start" { Start-Db }
  "stop" { Stop-Db }
  "status" { if (Test-Up) { Write-Host "rodando em $url" } else { Write-Host "parado" } }
  "reset" {
    Start-Db
    & "$bin\dropdb.exe" -h 127.0.0.1 -p 5433 -U postgres --if-exists mecontrole_dev
    & "$bin\createdb.exe" -h 127.0.0.1 -p 5433 -U postgres mecontrole_dev
    $env:DATABASE_URL = $url
    npx prisma db push --skip-generate
    node scripts/seed-dev.mjs
  }
}
