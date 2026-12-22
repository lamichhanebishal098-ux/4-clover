# Converts Nepal district TopoJSON boundaries into simplified SVG paths.
# Source: LocalBoundaries / OKNP (https://localboundries.oknp.org/download)
# Output: data\nepal-map.js  ->  window.NEPAL_MAP = { viewBox, districts: { [id]: "M..." } }
#
# Usage: powershell -ExecutionPolicy Bypass -File scripts\build-map.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dataDir = Join-Path $root 'data'
$mapUrl = 'https://localboundries.oknp.org/data/district/nepal.topojson'

Write-Host 'Downloading district boundaries...'
$resp = Invoke-WebRequest -Uri $mapUrl -TimeoutSec 60 -UseBasicParsing
$topo = ([System.Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray())) | ConvertFrom-Json

$db = (Get-Content (Join-Path $dataDir 'nepal-districts.json') -Raw -Encoding UTF8) | ConvertFrom-Json

$aliases = @{
    'DHANUSHA'       = 'Dhanusa'
    'KABHREPALANCHOK'= 'Kavrepalanchok'
    'MAKAWANPUR'     = 'Makwanpur'
    'NAWALPARASI_E'  = 'Nawalparasi East'
    'NAWALPARASI_W'  = 'Nawalparasi West'
    'RUKUM_E'        = 'Rukum East'
    'RUKUM_W'        = 'Rukum West'
}

# Decode delta-encoded quantized TopoJSON arcs into [lon, lat] arrays
$sx = [double]$topo.transform.scale[0]
$sy = [double]$topo.transform.scale[1]
$tx = [double]$topo.transform.translate[0]
$ty = [double]$topo.transform.translate[1]

$decodedArcs = @()
foreach ($arc in $topo.arcs) {
    $x = 0.0; $y = 0.0
    $pts = New-Object 'System.Collections.Generic.List[double[]]'
    foreach ($d in $arc) {
        $x += [double]$d[0]; $y += [double]$d[1]
        $pts.Add(@(($tx + $x * $sx), ($ty + $y * $sy)))
    }
    $decodedArcs += ,($pts.ToArray())
}

function Simplify-Ring([double[][]]$points, [double]$tolerance) {
    if ($points.Count -le 3) { return $points }
    $sqTol = $tolerance * $tolerance
    $keep = New-Object bool[] $points.Count
    $keep[0] = $true; $keep[$points.Count - 1] = $true
    $stack = New-Object 'System.Collections.Generic.Stack[int[]]'
    $stack.Push(@(0, ($points.Count - 1)))
    while ($stack.Count -gt 0) {
        $seg = $stack.Pop()
        $first = $seg[0]; $last = $seg[1]
        if ($last -le $first + 1) { continue }
        $ax = $points[$first][0]; $ay = $points[$first][1]
        $bx = $points[$last][0];  $by = $points[$last][1]
        $dx = $bx - $ax; $dy = $by - $ay
        $lenSq = $dx * $dx + $dy * $dy
        $maxSq = -1.0; $maxIdx = -1
        for ($k = $first + 1; $k -lt $last; $k++) {
            $px = $points[$k][0]; $py = $points[$k][1]
            if ($lenSq -eq 0) {
                $ex = $px - $ax; $ey = $py - $ay
            } else {
                $u = (($px - $ax) * $dx + ($py - $ay) * $dy) / $lenSq
                if ($u -lt 0) { $u = 0 } elseif ($u -gt 1) { $u = 1 }
                $ex = $px - ($ax + $u * $dx); $ey = $py - ($ay + $u * $dy)
            }
            $sq = $ex * $ex + $ey * $ey
            if ($sq -gt $maxSq) { $maxSq = $sq; $maxIdx = $k }
        }
        if ($maxSq -gt $sqTol) {
            $keep[$maxIdx] = $true
            $stack.Push(@($first, $maxIdx))
            $stack.Push(@($maxIdx, $last))
        }
    }
    $out = New-Object 'System.Collections.Generic.List[double[]]'
    for ($k = 0; $k -lt $points.Count; $k++) { if ($keep[$k]) { $out.Add($points[$k]) } }
    return ,($out.ToArray())
}

# Project lon/lat to SVG (equirectangular with cosine latitude correction)
$cosLat = [Math]::Cos(28.4 * [Math]::PI / 180.0)
$minX = [double]::PositiveInfinity; $maxX = [double]::NegativeInfinity
$minY = [double]::PositiveInfinity; $maxY = [double]::NegativeInfinity

$rawGeoms = @()
foreach ($g in $topo.objects.districts.geometries) {
    $name = [string]$g.properties.DISTRICT
    if ($aliases.ContainsKey($name)) { $name = $aliases[$name] }
    $match = @($db.districts | Where-Object { $_.name -eq $name })
    if ($match.Count -ne 1) { throw "Cannot map boundary '$($g.properties.DISTRICT)' to a district in the database" }
    $rings = @()
    foreach ($ringArcs in $g.arcs) {
        $coords = New-Object 'System.Collections.Generic.List[double[]]'
        foreach ($idx in $ringArcs) {
            $rev = ($idx -lt 0)
            $arcIdx = if ($rev) { -$idx - 1 } else { $idx }
            $arcPts = $decodedArcs[$arcIdx]
            $arcLen = $arcPts.Count
            for ($k = 0; $k -lt $arcLen; $k++) {
                $p = if ($rev) { $arcPts[$arcLen - 1 - $k] } else { $arcPts[$k] }
                if ($coords.Count -gt 0 -and $coords[$coords.Count-1][0] -eq $p[0] -and $coords[$coords.Count-1][1] -eq $p[1]) { continue }
                $coords.Add($p)
            }
        }
        $simple = Simplify-Ring $coords.ToArray() 0.004
        if ($simple.Count -ge 3) { $rings += ,$simple }
    }
    $rawGeoms += [PSCustomObject]@{ id = $match[0].id; rings = $rings }
}

foreach ($g in $rawGeoms) {
    foreach ($ring in $g.rings) {
        foreach ($p in $ring) {
            $x = $p[0] * $cosLat; $y = $p[1]
            if ($x -lt $minX) { $minX = $x }
            if ($x -gt $maxX) { $maxX = $x }
            if ($y -lt $minY) { $minY = $y }
            if ($y -gt $maxY) { $maxY = $y }
        }
    }
}

$vbW = 800.0; $vbH = 460.0; $pad = 12.0
$scale = [Math]::Min(($vbW - 2 * $pad) / ($maxX - $minX), ($vbH - 2 * $pad) / ($maxY - $minY))
$offX = ($vbW - ($maxX - $minX) * $scale) / 2.0
$offY = ($vbH - ($maxY - $minY) * $scale) / 2.0

$paths = [ordered]@{}
$totalPts = 0
foreach ($g in $rawGeoms) {
    $sb = New-Object System.Text.StringBuilder
    foreach ($ring in $g.rings) {
        $totalPts += $ring.Count
        for ($k = 0; $k -lt $ring.Count; $k++) {
            $x = ($ring[$k][0] * $cosLat - $minX) * $scale + $offX
            $y = ($maxY - $ring[$k][1]) * $scale + $offY
            $cmd = if ($k -eq 0) { 'M' } else { 'L' }
            [void]$sb.Append("$cmd$([Math]::Round($x,1)),$([Math]::Round($y,1))")
        }
        [void]$sb.Append('Z')
    }
    $paths[$g.id] = $sb.ToString()
}

$mapObj = [PSCustomObject]@{
    viewBox  = "0 0 $vbW $vbH"
    source   = 'LocalBoundaries / OKNP district boundaries (simplified)'
    districts = $paths
}
$js = 'window.NEPAL_MAP = ' + ($mapObj | ConvertTo-Json -Depth 6 -Compress) + ";`n"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $dataDir 'nepal-map.js'), $js, $utf8NoBom)
Write-Host ("Done: {0} district paths, {1} points, {2:N0} bytes" -f $paths.Count, $totalPts, $js.Length)
