# Builds data/nepal-history.json and data/nepal-history.js:
#   - NASA POWER / MERRA-2 monthly temperature & precipitation for all 77 districts (2010-2025)
#   - Open-Meteo CAMS air quality (annual & winter PM2.5) for 2023-2025
#   - NASA POWER / MERRA-2 daily rainfall & maximum temperature for every curated disaster/pollution event
# Raw API responses are cached in $env:TEMP\nepal-history-cache so reruns are fast.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dbPath = Join-Path $root 'data\nepal-districts.json'
$eventsPath = Join-Path $root 'data\nepal-events.json'
$cacheDir = Join-Path $env:TEMP 'nepal-history-cache'
New-Item -ItemType Directory -Force -Path $cacheDir | Out-Null

Add-Type -AssemblyName System.Web.Extensions
$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$ser.MaxJsonLength = [int]::MaxValue

function ConvertFrom-JsonFast([string]$text) { return $ser.DeserializeObject($text) }

function Get-UrlJson([string]$url) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($url)
  $key = -join ($sha.ComputeHash($bytes) | ForEach-Object { $_.ToString('x2') })
  $sha.Dispose()
  $cache = Join-Path $cacheDir ($key + '.json')
  if (Test-Path $cache) {
    $cached = [System.IO.File]::ReadAllText($cache, [System.Text.Encoding]::UTF8)
    if ($cached.Length -gt 30) {
      try { return ConvertFrom-JsonFast $cached } catch { }
    }
  }
  $tmp = Join-Path $cacheDir ('dl_' + $key + '.json')
  for ($attempt = 1; $attempt -le 6; $attempt++) {
    & curl.exe -sS -m 300 -o $tmp $url 2>$null
    if ($LASTEXITCODE -eq 0 -and (Test-Path $tmp)) {
      $raw = [System.IO.File]::ReadAllText($tmp, [System.Text.Encoding]::UTF8)
      if ($raw.Length -gt 30) {
        try {
          $obj = ConvertFrom-JsonFast $raw
          [System.IO.File]::WriteAllText($cache, $raw, (New-Object System.Text.UTF8Encoding($false)))
          Remove-Item $tmp -Force -ErrorAction SilentlyContinue
          return $obj
        } catch { }
      }
    }
    Start-Sleep -Seconds (2 * $attempt)
  }
  throw "Failed to fetch: $url"
}

function R1([double]$v) { return [math]::Round($v, 1) }

$db = ConvertFrom-JsonFast ([System.IO.File]::ReadAllText($dbPath, [System.Text.Encoding]::UTF8))
$evDoc = ConvertFrom-JsonFast ([System.IO.File]::ReadAllText($eventsPath, [System.Text.Encoding]::UTF8))
$districts = $db['districts']
$events = $evDoc['events']
$years = 2010..2025
$nYears = $years.Count
$nMonths = $nYears * 12

Write-Host "Building history for $($districts.Count) districts, $nYears years, $($events.Count) events"

# ---------- 1. NASA POWER monthly climate history ----------
$series = @{}
for ($i = 0; $i -lt $districts.Count; $i++) {
  $d = $districts[$i]
  $id = $d['id']
  $url = "https://power.larc.nasa.gov/api/temporal/monthly/point?parameters=T2M,PRECTOTCORR&community=RE&longitude=$($d['lon'])&latitude=$($d['lat'])&start=2010&end=2025&format=JSON"
  $obj = Get-UrlJson $url
  $par = $obj['properties']['parameter']
  $tMap = $par['T2M']
  $pMap = $par['PRECTOTCORR']
  $tArr = New-Object 'object[]' $nMonths
  $pArr = New-Object 'object[]' $nMonths
  for ($yi = 0; $yi -lt $nYears; $yi++) {
    $yr = $years[$yi]
    for ($m = 1; $m -le 12; $m++) {
      $idx = $yi * 12 + ($m - 1)
      $key = "$yr" + ($m.ToString('00'))
      $t = [double]$tMap[$key]
      $p = [double]$pMap[$key]
      $tVal = if ($t -lt -900) { $null } else { R1 $t }
      $pVal = if ($p -lt -900) { $null } else { R1 ($p * [DateTime]::DaysInMonth($yr, $m)) }
      $tArr[$idx] = $tVal
      $pArr[$idx] = $pVal
    }
  }
  $series[$id] = @{ t = @($tArr); p = @($pArr); aq = @{} }
  if (($i + 1) % 10 -eq 0 -or $i -eq $districts.Count - 1) { Write-Host "  NASA POWER: $($i + 1)/$($districts.Count)" }
}

# ---------- 2. Open-Meteo CAMS annual & winter PM2.5 (2023-2025) ----------
$aqYears = @(2023, 2024, 2025)
$chunkSize = 20
foreach ($yr in $aqYears) {
  $startDate = "$yr-01-01"
  $endDate = "$yr-12-31"
  for ($c = 0; $c -lt $districts.Count; $c += $chunkSize) {
    $chunk = $districts[$c..([math]::Min($c + $chunkSize - 1, $districts.Count - 1))]
    $lats = ($chunk | ForEach-Object { $_['lat'] }) -join ','
    $lons = ($chunk | ForEach-Object { $_['lon'] }) -join ','
    $url = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=$lats&longitude=$lons&start_date=$startDate&end_date=$endDate&hourly=pm2_5&timezone=Asia%2FKathmandu"
    $res = Get-UrlJson $url
    if ($res -isnot [System.Collections.IList]) { $res = @($res) }
    for ($k = 0; $k -lt $chunk.Count; $k++) {
      $id = $chunk[$k]['id']
      $times = $res[$k]['hourly']['time']
      $vals = $res[$k]['hourly']['pm2_5']
      $sum = 0.0; $cnt = 0
      $wSum = 0.0; $wCnt = 0
      for ($h = 0; $h -lt $vals.Count; $h++) {
        $v = $vals[$h]
        if ($null -eq $v) { continue }
        $dv = [double]$v
        $sum += $dv; $cnt++
        $mo = [int]($times[$h].Substring(5, 2))
        if ($mo -le 2 -or $mo -eq 12) { $wSum += $dv; $wCnt++ }
      }
      $annual = if ($cnt -gt 100) { R1 ($sum / $cnt) } else { $null }
      $winter = if ($wCnt -gt 100) { R1 ($wSum / $wCnt) } else { $null }
      $series[$id]['aq']["$yr"] = @($annual, $winter)
    }
  }
  Write-Host "  Air quality: $yr done"
}

# ---------- 3. NASA POWER daily weather during each event ----------
$dailySeries = @{}
for ($i = 0; $i -lt $districts.Count; $i++) {
  $d = $districts[$i]
  $url = "https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M_MAX,PRECTOTCORR&community=RE&longitude=$($d['lon'])&latitude=$($d['lat'])&start=20100101&end=20251231&format=JSON"
  $obj = Get-UrlJson $url
  $par = $obj['properties']['parameter']
  $dailySeries[$d['id']] = @{ p = $par['PRECTOTCORR']; tmax = $par['T2M_MAX'] }
  if (($i + 1) % 15 -eq 0 -or $i -eq $districts.Count - 1) { Write-Host "  NASA POWER daily: $($i + 1)/$($districts.Count)" }
}

function Get-NormalMonthP($d, [int]$month) { return [double]$d['climate']['p'][$month - 1] }
foreach ($e in $events) {
  $ids = @($e['districts'] | Select-Object -Unique)
  $sub = @($districts | Where-Object { $ids -contains $_['id'] })
  $sDate = [datetime]::Parse($e['start'])
  $eDate = [datetime]::Parse($e['end'])
  $days = ($eDate - $sDate).Days + 1
  $startMonth = $sDate.Month
  $rain = @(); $tmax = @(); $rainNorm = @()
  $rainTotal = 0.0; $tmaxTotal = 0.0; $normTotal = 0.0; $tCntAll = 0
  for ($k = 0; $k -lt $sub.Count; $k++) {
    $d = $sub[$k]
    $ds = $dailySeries[$d['id']]
    $r = 0.0; $tSum = 0.0; $tCnt = 0
    for ($day = 0; $day -lt $days; $day++) {
      $key = $sDate.AddDays($day).ToString('yyyyMMdd')
      $pv = [double]$ds['p'][$key]
      if ($pv -ge -900) { $r += $pv }
      $tv = [double]$ds['tmax'][$key]
      if ($tv -ge -900) { $tSum += $tv; $tCnt++ }
    }
    $r = R1 $r
    $t = if ($tCnt -gt 0) { R1 ($tSum / $tCnt) } else { $null }
    $np = R1 (Get-NormalMonthP $d $startMonth)
    $rain += $r; $tmax += $t; $rainNorm += $np
    $rainTotal += $r; $normTotal += $np
    if ($null -ne $t) { $tmaxTotal += $t; $tCntAll++ }
  }
  $e['weather'] = @{
    rain = @($rain)
    tmax = @($tmax)
    monthNormal = @($rainNorm)
    rainMean = R1 ($rainTotal / [math]::Max(1, $sub.Count))
    monthNormalMean = R1 ($normTotal / [math]::Max(1, $sub.Count))
    tmaxMean = if ($tCntAll -gt 0) { R1 ($tmaxTotal / $tCntAll) } else { $null }
    pctOfNormal = if ($normTotal -gt 0) { [int][math]::Round(100 * $rainTotal / $normTotal) } else { $null }
    days = $days
  }
  Write-Host "  Event weather: $($e['id']) ($($sub.Count) districts, $($e['weather']['rainMean']) mm, $($e['weather']['pctOfNormal'])% of monthly normal)"
}

# ---------- 4. Write outputs ----------
$out = @{
  meta = @{
    title = 'Nepal historical weather, disasters, pollution & climate change'
    years = @($years)
    aqYears = @($aqYears)
    climateNormalPeriod = '2001-2025'
    generated = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ssK')
    climateSource = 'NASA POWER / MERRA-2 monthly reanalysis (T2M, PRECTOTCORR)'
    pollutionSource = 'Open-Meteo Air Quality API (CAMS global reanalysis, PM2.5); available 2023 onward'
    eventWeatherSource = 'NASA POWER / MERRA-2 daily reanalysis (PRECTOTCORR, T2M_MAX)'
    eventsSource = $evDoc['meta']
  }
  events = $events
  series = $series
}

$json = $ser.Serialize($out)
$jsonPath = Join-Path $root 'data\nepal-history.json'
$jsPath = Join-Path $root 'data\nepal-history.js'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($jsonPath, $json, $utf8NoBom)
[System.IO.File]::WriteAllText($jsPath, 'window.NEPAL_HISTORY = ' + $json + ';' + [Environment]::NewLine, $utf8NoBom)
Write-Host "Wrote $jsonPath ($([math]::Round((Get-Item $jsonPath).Length / 1KB)) KB) and $jsPath"
