$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  node scripts/setup.mjs
  if($LASTEXITCODE){throw 'Gagal menyiapkan .env'}
  docker --context kiri compose up -d --build --wait --wait-timeout 180
  if($LASTEXITCODE){throw 'Cek docker --context kiri compose logs'}
  Invoke-RestMethod 'http://127.0.0.1:54800/api/health'
} finally {Pop-Location}