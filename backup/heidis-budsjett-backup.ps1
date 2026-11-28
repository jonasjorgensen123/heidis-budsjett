# Nattlig backup av Heidis budsjett til skrivebordet.
# Leser alle data fra Firebase med en egen backup-konto som bare har lesetilgang,
# og lagrer en JSON-fil som kan gjenopprettes i appen (Innstillinger > Gjenopprett fra backup-fil).
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfg = Get-Content -Raw -Encoding UTF8 (Join-Path $here 'config.json') | ConvertFrom-Json
$folder = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Heidis budsjett backup'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$log = Join-Path $folder 'backup-logg.txt'
function Log($t) { Add-Content -Path $log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $t) -Encoding UTF8 }

function Convert-FsValue($v) {
  $n = $v.PSObject.Properties.Name
  if ($n -contains 'stringValue') { return $v.stringValue }
  if ($n -contains 'integerValue') { return [int64]$v.integerValue }
  if ($n -contains 'doubleValue') { return [double]$v.doubleValue }
  if ($n -contains 'booleanValue') { return [bool]$v.booleanValue }
  if ($n -contains 'nullValue') { return $null }
  if ($n -contains 'timestampValue') { return $v.timestampValue }
  if ($n -contains 'mapValue') {
    $h = [ordered]@{}
    if ($v.mapValue.fields) { foreach ($p in $v.mapValue.fields.PSObject.Properties) { $h[$p.Name] = Convert-FsValue $p.Value } }
    return $h
  }
  if ($n -contains 'arrayValue') {
    $a = New-Object System.Collections.ArrayList
    if ($v.arrayValue.values) { foreach ($x in $v.arrayValue.values) { [void]$a.Add((Convert-FsValue $x)) } }
    return ,$a.ToArray()
  }
  return $null
}
function Convert-FsDoc($d) { Convert-FsValue ([pscustomobject]@{ mapValue = [pscustomobject]@{ fields = $d.fields } }) }

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $login = Invoke-RestMethod -Method Post -ContentType 'application/json' `
    -Uri ("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + $cfg.apiKey) `
    -Body (@{ email = $cfg.epost; password = $cfg.passord; returnSecureToken = $true } | ConvertTo-Json)
  $h = @{ Authorization = 'Bearer ' + $login.idToken }
  $base = "https://firestore.googleapis.com/v1/projects/$($cfg.projectId)/databases/(default)/documents/brukere/$($cfg.heidiUid)"
  $res = Invoke-RestMethod -Headers $h -Uri "$base/aar?pageSize=300"
  $aar = [ordered]@{}
  $antall = 0
  foreach ($d in $res.documents) {
    $id = $d.name.Split('/')[-1]
    $aar[$id] = Convert-FsDoc $d
    $antall += @($aar[$id].transaksjoner).Count
  }
  if ($aar.Count -eq 0) { throw 'Fant ingen data. Sjekk heidiUid i config.json.' }
  $oppsett = $null
  try { $oppsett = Convert-FsDoc (Invoke-RestMethod -Headers $h -Uri "$base/meta/oppsett") } catch { }
  $backup = [ordered]@{ format = 'heidis-budsjett'; versjon = 1; eksportert = (Get-Date).ToString('o'); oppsett = $oppsett; aar = $aar }
  $file = Join-Path $folder ('heidis-budsjett-backup-' + (Get-Date -Format 'yyyy-MM-dd') + '.json')
  [IO.File]::WriteAllText($file, ($backup | ConvertTo-Json -Depth 30 -Compress), (New-Object Text.UTF8Encoding $false))
  # Behold de 90 nyeste backupene
  Get-ChildItem $folder -Filter 'heidis-budsjett-backup-*.json' | Sort-Object Name -Descending | Select-Object -Skip 90 | Remove-Item
  Log ("OK: " + $aar.Count + " aar, " + $antall + " posteringer -> " + (Split-Path -Leaf $file))
} catch {
  Log ("FEIL: " + $_.Exception.Message)
  exit 1
}
