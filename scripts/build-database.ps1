# Builds the local Nepal district weather & climate database.
# Sources:
#   - Administrative boundaries/names: open-admin-data/nepal-administrative-divisions (CC-BY-4.0)
#   - Monthly climate normals (2001-2025): NASA POWER Climatology API (MERRA-2 reanalysis)
#
# Usage: powershell -ExecutionPolicy Bypass -File scripts\build-database.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dataDir = Join-Path $root 'data'
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null

$adminUrl = 'https://raw.githubusercontent.com/open-admin-data/nepal-administrative-divisions/main/data/all-district.json'
Write-Host 'Downloading Nepal administrative district list...'
$adminResp = Invoke-WebRequest -Uri $adminUrl -TimeoutSec 45 -UseBasicParsing
$adminText = [System.Text.Encoding]::UTF8.GetString($adminResp.RawContentStream.ToArray())
$admin = $adminText | ConvertFrom-Json

$months = @('Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec')
$keys   = @('JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC')
$days   = @(31,28,31,30,31,30,31,31,30,31,30,31)

function Get-Koppen([double[]]$t, [double[]]$p) {
    $ap = ($p | Measure-Object -Sum).Sum
    $cold = ($t | Measure-Object -Minimum).Minimum
    $warm = ($t | Measure-Object -Maximum).Maximum
    $dryIdx = [Array]::IndexOf($p, ($p | Measure-Object -Minimum).Minimum)
    $dry = $p[$dryIdx]
    $winterIdx = @(9,10,11,0,1,2)
    $summerIdx = @(3,4,5,6,7,8)
    $summerP = 0.0; foreach ($i in $summerIdx) { $summerP += $p[$i] }
    $winterDry = [double]::PositiveInfinity
    foreach ($i in $winterIdx) { if ($p[$i] -lt $winterDry) { $winterDry = $p[$i] } }

    if ($cold -ge 18) {
        if (($ap - $dry * 12) -lt 60) { return @('Am', 'Tropical monsoon') }
        return @('Aw', 'Tropical savanna')
    }
    if ($cold -gt -3) {
        if ($dry -lt 60 -and $dry -lt ($ap * 0.33) -and ($winterIdx -contains $dryIdx) -and ($summerP -gt (3 * $winterDry))) {
            $code = 'Cw'
        } elseif ($dry -lt 60 -and $dry -lt ($ap * 0.33) -and ($summerIdx -contains $dryIdx)) {
            $code = 'Cs'
        } else {
            $code = 'Cf'
        }
        if ($warm -ge 22) { $code += 'a' } elseif ($warm -lt 10) { $code += 'c' } else { $code += 'b' }
        return @($code, 'Subtropical / temperate monsoon')
    }
    if ($warm -gt 10) {
        if ($dry -lt 60 -and ($winterIdx -contains $dryIdx)) { return @('Dwc', 'Subalpine continental') }
        return @('Dfc', 'Subalpine continental')
    }
    if ($warm -ge 0) { return @('ET', 'Alpine tundra') }
    return @('EF', 'Snow / ice cap')
}

$districts = @()
$i = 0
foreach ($d in $admin) {
    $i++
    $lat = [double]::Parse([string]$d.geo.lat, [System.Globalization.CultureInfo]::InvariantCulture)
    $lon = [double]::Parse([string]$d.geo.lon, [System.Globalization.CultureInfo]::InvariantCulture)
    $url = "https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=T2M,PRECTOTCORR&community=AG&longitude=$lon&latitude=$lat&format=JSON"
    $climate = $null
    for ($attempt = 0; $attempt -lt 3; $attempt++) {
        try { $climate = Invoke-RestMethod -Uri $url -TimeoutSec 30; break }
        catch { if ($attempt -eq 2) { throw }; Start-Sleep -Milliseconds 600 }
    }
    $pr = $climate.properties.parameter
    $t = @(); $p = @()
    for ($m = 0; $m -lt 12; $m++) {
        $t += [Math]::Round([double]$pr.T2M.($keys[$m]), 1)
        # NASA POWER PRECTOTCORR is mm/day; convert to mm/month
        $p += [Math]::Round([double]$pr.PRECTOTCORR.($keys[$m]) * $days[$m], 1)
    }
    $kop = Get-Koppen $t $p
    $meanT = [Math]::Round((($t | Measure-Object -Sum).Sum / 12), 1)
    $totalP = [int][Math]::Round(($p | Measure-Object -Sum).Sum)
    $elev = [int][Math]::Round([double]$climate.geometry.coordinates[2])

    $districts += [PSCustomObject]@{
        id         = [string]$d.id
        name       = [string]$d.name.en
        nameNe     = [string]$d.name.local
        province   = [string]$d.parent.name.en
        provinceNe = [string]$d.parent.name.local
        lat        = $lat
        lon        = $lon
        postal     = if ($d.zip_codes) { [string]$d.zip_codes[0] } else { $null }
        localUnits = if ($d.children_count.local_unit) { [int]$d.children_count.local_unit } else { $null }
        elev       = $elev
        climate    = [PSCustomObject]@{
            t           = $t
            p           = $p
            meanT       = $meanT
            totalP      = $totalP
            warmest     = $months[[Array]::IndexOf($t, ($t | Measure-Object -Maximum).Maximum)]
            coolest     = $months[[Array]::IndexOf($t, ($t | Measure-Object -Minimum).Minimum)]
            wettest     = $months[[Array]::IndexOf($p, ($p | Measure-Object -Maximum).Maximum)]
            driest      = $months[[Array]::IndexOf($p, ($p | Measure-Object -Minimum).Minimum)]
            koppen      = $kop[0]
            koppenLabel = $kop[1]
            period      = '2001-2025'
        }
    }
    Write-Host ("[{0,2}/77] {1,-20} {2,5} m  {3,5} C  {4,5} mm/yr" -f $i, $d.name.en, $elev, $meanT, $totalP)
}

$provinces = @()
foreach ($p in ($admin | Select-Object -Property @{n='name';e={$_.parent.name.en}}, @{n='nameNe';e={$_.parent.name.local}}, @{n='id';e={$_.parent.id}} | Sort-Object id -Unique)) {
    $provinces += [PSCustomObject]@{
        id     = $p.id
        name   = $p.name
        nameNe = $p.nameNe
        count  = @($admin | Where-Object { $_.parent.name.en -eq $p.name }).Count
    }
}

$db = [PSCustomObject]@{
    meta = [PSCustomObject]@{
        title           = 'Nepal District Weather & Climate Database'
        version         = '1.0'
        generated       = (Get-Date).ToString('yyyy-MM-dd')
        districts       = $districts.Count
        provinces       = $provinces.Count
        climatePeriod   = '2001-2025 (25-year monthly climatology)'
        climateSource   = 'NASA POWER Climatology API (MERRA-2 reanalysis)'
        climateUnits    = [PSCustomObject]@{ temperature = 'deg C (monthly mean, 2 m air temperature)'; precipitation = 'mm/month' }
        adminSource     = 'open-admin-data/nepal-administrative-divisions (CC-BY-4.0)'
        coordinates     = 'District administrative centre (headquarters)'
        elevationNote   = 'MERRA-2 grid-cell mean elevation (~0.5 deg); may differ from local station elevation'
        liveWeatherSource = 'Open-Meteo Forecast API (current conditions + 7-day forecast)'
    }
    provinces = $provinces
    districts = $districts
}

$json = $db | ConvertTo-Json -Depth 10
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $dataDir 'nepal-districts.json'), $json, $utf8NoBom)
[System.IO.File]::WriteAllText((Join-Path $dataDir 'nepal-districts.js'), "window.NEPAL_CLIMATE_DB = $json;`n", $utf8NoBom)
Write-Host 'Done: data\nepal-districts.json and data\nepal-districts.js written.'
