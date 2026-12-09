# Re-apply the dsh-milvus-cn-improve sources to an installed plugin directory.
#
# Superseded the old version that copied from a stale `patched/` snapshot: that
# snapshot held the pre-localization client.js, so running it silently rolled the
# Chinese UI back to English and skipped the three host-localized modules.
# The repository is now the single source of truth.
[CmdletBinding()]
param(
  [string]$Source,
  [string]$PluginDir
)

$ErrorActionPreference = 'Stop'

# Defaults resolve here: $PSScriptRoot is empty while param() binds in PowerShell 5.1.
if (-not $Source) { $Source = Join-Path (Split-Path -Parent $PSScriptRoot) 'dsh-milvus-cn-improve' }
if (-not $PluginDir) { $PluginDir = Join-Path $env:USERPROFILE '.dsh\profiles\desktop\node_modules\@zilliz\dsh-milvus' }

# Every file this branch actually modifies. Everything else stays upstream.
$Files = @(
  'session-binding.mjs',
  'index.mjs',
  'embedding-models.mjs',
  'embedding-provider.mjs',
  'client.js',
  'connection-check.mjs',
  'connection-status.mjs',
  'embedding-check.mjs'
)

if (-not (Test-Path (Join-Path $Source 'session-binding.mjs'))) {
  throw "Source repository missing: $Source"
}
if (-not (Test-Path (Join-Path $PluginDir 'session-binding.mjs'))) {
  throw "Not an installed dsh-milvus directory: $PluginDir"
}

Write-Host "source    : $Source"
Write-Host "plugin dir: $PluginDir`n"

foreach ($file in $Files) {
  $from = Join-Path $Source $file
  $to = Join-Path $PluginDir $file
  if (-not (Test-Path $from)) { throw "Missing in source: $from" }
  if (-not (Test-Path $to)) { throw "Missing in plugin dir: $to" }

  # First run only: keep the pristine upstream copy for rollback.
  if (-not (Test-Path "$to.orig")) { Copy-Item $to "$to.orig" }

  Copy-Item $from $to -Force
  node --check $to
  if ($LASTEXITCODE -ne 0) { throw "Syntax error after deploying $file" }

  $same = (Get-FileHash $from -Algorithm SHA256).Hash -eq (Get-FileHash $to -Algorithm SHA256).Hash
  Write-Host ("  {0,-26} {1}" -f $file, $(if ($same) { 'ok' } else { 'HASH MISMATCH' }))
  if (-not $same) { throw "Copy verification failed for $file" }
}

# Guard against the exact regression the old script caused.
$client = [System.IO.File]::ReadAllText((Join-Path $PluginDir 'client.js'), [System.Text.Encoding]::UTF8)
if ($client -notmatch "'连接'|'集合'|'高级设置'") { throw 'client.js lost its Chinese UI strings' }
$status = [System.IO.File]::ReadAllText((Join-Path $PluginDir 'connection-status.mjs'), [System.Text.Encoding]::UTF8)
if ($status -notmatch '找到|已检查') { throw 'connection-status.mjs lost its Chinese messages' }
Write-Host "`n  Chinese UI + host messages verified present"

# Behavioural checks against the freshly deployed files, when the verifiers are
# available (they live beside this script in the working copy, not in the repo).
$verifyRoot = Split-Path -Parent $PSScriptRoot
$bindingVerifier = Join-Path $verifyRoot 'verify\verify-binding.mjs'
$embeddingVerifier = Join-Path $verifyRoot 'verify\verify-embedding.mjs'
if ((Test-Path $bindingVerifier) -and (Test-Path $embeddingVerifier)) {
  node $bindingVerifier (Join-Path $PluginDir 'session-binding.mjs')
  if ($LASTEXITCODE -ne 0) { throw 'binding verification failed' }
  node $embeddingVerifier $PluginDir
  if ($LASTEXITCODE -ne 0) { throw 'embedding verification failed' }
  Write-Host '  behavioural verification passed'
} else {
  Write-Host '  verifiers not found next to this script; skipped behavioural checks'
}

Write-Host "`nDone. Restart the DSH desktop app for host modules to reload." -ForegroundColor Green
