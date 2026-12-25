<#
.SYNOPSIS
  Uploads downloaded product images from server/scripts/.tmp-images/
  into the "Meow Mart Product Images" Google Drive folder via bare `gdrive`.

.NOTES
  Runs bare `gdrive` directly in PowerShell so Antigravity's managed OAuth
  authentication applies. Saves progress incrementally to
  server/data/drive_images.json. Does NOT make files public (`share --type anyone`).
#>
param(
  [string]$FolderId = "1p-gQFfeQ_S4hpXwu8IjX-Q48F4BjCsLG",
  [int]$MaxRetries = 5,
  [int]$DelayMs = 400
)

$ErrorActionPreference = "Continue"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Resolve-Path (Join-Path $ScriptDir "..\data")
$ManifestPath = Join-Path $ScriptDir ".tmp-images\_manifest.json"
$MapPath = Join-Path $DataDir "drive_images.json"

if (-not (Test-Path $ManifestPath)) {
  Write-Error "Manifest not found at $ManifestPath. Run: node server/scripts/scrape-products.js --download-images"
  exit 1
}

$manifest = Get-Content $ManifestPath -Raw | ConvertFrom-Json
$driveMap = @{}
if (Test-Path $MapPath) {
  $existing = Get-Content $MapPath -Raw | ConvertFrom-Json
  if ($existing) {
    foreach ($prop in $existing.PSObject.Properties) {
      $driveMap[$prop.Name] = $prop.Value
    }
  }
}

Write-Host "[drive] Folder ID: $FolderId"
Write-Host "[drive] Manifest count: $($manifest.Count) | Already uploaded: $($driveMap.Count)"

$uploadedNow = 0
$skipped = 0
$failed = 0

function Save-DriveMap {
  $ordered = [ordered]@{}
  foreach ($k in ($driveMap.Keys | Sort-Object)) {
    $ordered[$k] = $driveMap[$k]
  }
  $json = ($ordered | ConvertTo-Json -Depth 5)
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($MapPath, $json, $utf8NoBom)
}

for ($i = 0; $i -lt $manifest.Count; $i++) {
  $item = $manifest[$i]
  if ($driveMap.ContainsKey($item.slug) -and $driveMap[$item.slug].driveFileId) {
    $skipped++
    continue
  }
  if (-not (Test-Path $item.filePath)) {
    Write-Warning "  [skip] missing file: $($item.filePath)"
    $failed++
    continue
  }

  $success = $false
  for ($attempt = 1; $attempt -le $MaxRetries; $attempt++) {
    $out = & gdrive mutate upload $item.filePath --parent $FolderId --mime-type $item.contentType --json 2>&1
    $exitCode = $LASTEXITCODE
    $text = ($out | Out-String).Trim()

    if ($exitCode -eq 0) {
      $fileId = $null
      try {
        $parsed = $text | ConvertFrom-Json
        if ($parsed.id) { $fileId = $parsed.id }
      } catch {}
      if (-not $fileId -and $text -match "ID:\s*([A-Za-z0-9_-]{15,})") {
        $fileId = $Matches[1]
      }
      if ($fileId) {
        $driveMap[$item.slug] = [ordered]@{
          driveFileId = $fileId
          filename    = $item.filename
          mimeType    = $item.contentType
          folderId    = $FolderId
          viewUrl     = "https://drive.google.com/file/d/$fileId/view"
          directUrl   = "https://drive.google.com/uc?export=view&id=$fileId"
          uploadedAt  = (Get-Date).ToUniversalTime().ToString("o")
        }
        Save-DriveMap
        $uploadedNow++
        Write-Host "  [$($i + 1)/$($manifest.Count)] uploaded $($item.filename) -> $fileId"
        $success = $true
        break
      }
    }

    if ($text -match "violates the current security policy|permission denied|needs authentication") {
      Write-Error "GDRIVE_POLICY_BLOCK: $text"
      exit 2
    }

    if ($attempt -lt $MaxRetries -and $text -match "RATE_LIMIT_EXCEEDED|rateLimitExceeded|Quota exceeded|503|500|429") {
      $waitSec = [Math]::Min(60, 8 * $attempt)
      Write-Warning "  [retry $attempt/$MaxRetries] $($item.slug): rate limit, sleeping ${waitSec}s..."
      Start-Sleep -Seconds $waitSec
      continue
    }

    Write-Warning "  [fail] ($($i + 1)/$($manifest.Count)) $($item.slug): $text"
    break
  }

  if (-not $success) { $failed++ }
  if ($DelayMs -gt 0) { Start-Sleep -Milliseconds $DelayMs }
}

Write-Host "[drive] Done. uploaded=$uploadedNow skipped=$skipped failed=$failed totalMapped=$($driveMap.Count)"
