# Roda o bot apontando para o banco LOCAL (mecontrole_dev) com um token de bot de TESTE.
# O .env de produção não é alterado: variáveis já definidas no ambiente vencem o load_dotenv().
# Pré-requisitos:
#   1) banco local no ar:  powershell -File ..\me-controle\scripts\dev-db.ps1 start
#   2) token de um bot de teste (criado no @BotFather) na variável TELEGRAM_TOKEN_DEV
#      (ex.: salvo no Cofre do LARES). NUNCA use o token de produção: o bot roda com polling
#      e duas instâncias com o mesmo token brigam pelas mensagens (erro 409).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$localUrl = "postgresql://postgres@127.0.0.1:5433/mecontrole_dev"
$devToken = $env:TELEGRAM_TOKEN_DEV
if (-not $devToken) { Write-Error "Defina TELEGRAM_TOKEN_DEV com o token de um bot de teste (@BotFather)."; exit 1 }

# Recusa o token de produção
$prodToken = (Get-Content .env | Where-Object { $_ -match '^TELEGRAM_TOKEN=' } | Select-Object -First 1) -replace '^TELEGRAM_TOKEN=', ''
if ($prodToken -and $devToken.Trim() -eq $prodToken.Trim()) { Write-Error "TELEGRAM_TOKEN_DEV é igual ao token de produção. Crie um bot de teste."; exit 1 }

# Recusa se o banco local não responde
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5433 -U postgres -d mecontrole_dev -tAc "select 1" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Error "Banco local fora do ar. Rode: powershell -File ..\me-controle\scripts\dev-db.ps1 start"; exit 1 }

$env:DATABASE_URL = $localUrl
$env:TELEGRAM_TOKEN = $devToken
Write-Host "Bot de TESTE -> banco local $localUrl"
& "$PSScriptRoot\venv\Scripts\python.exe" bot.py
