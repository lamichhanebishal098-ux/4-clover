# Nepal Weather & Climate — District-wise Dashboard

A dependency-free website that reads a **local database of all 77 districts of Nepal** and combines it with **live present weather** from Open-Meteo to display current conditions, 7-day forecasts, and long-term climate normals district by district.

## Features

- **Interactive district map** with 77 real district boundaries and bright colour scales for live temperature, annual rainfall, or Köppen climate zone. Includes zoom (buttons, scroll wheel, double-click), drag-to-pan, province zoom chips, HQ dots & district label toggles, a quick district jump, animated selected-district marker, rich hover tooltips, and clickable legend bands that filter the map.
- **Present weather for all 77 districts** in one batched live request: temperature, feels-like, humidity, wind speed & direction, precipitation, cloud cover, pressure, UV index, weather condition, and 7-day forecast.
- **Climate normals (2001–2025)** per district: 12 monthly mean temperatures, 12 monthly rainfall totals, annual mean temperature, annual rainfall, warmest/coolest and wettest/driest months, simplified Köppen classification, and a monthly temperature-vs-rainfall chart with optional district comparison.
- **"Today vs normal"** anomaly for the selected district against its current-month climate normal.
- **All-district directory** with search, province filter, column sorting, and CSV export.
- **Climate Atlas** with national monthly climate chart and provincial comparisons.
- **Database inspector** with metadata, schema, raw record viewer, and JSON download.
- **Live NPT clock**, 15-minute auto-refresh, manual refresh, and offline cache fallback (localStorage).

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | Main page |
| `styles.css` | Responsive styles |
| `app.js` | UI, live weather fetch, charts, map, filtering |
| `data/nepal-districts.json` | The 77-district database (JSON) |
| `data/nepal-districts.js` | Same database as `window.NEPAL_CLIMATE_DB` so the site works from `file://` |
| `data/nepal-map.js` | Simplified SVG district boundaries (`window.NEPAL_MAP`) |
| `scripts/build-database.ps1` | Regenerates the district & climate database |
| `scripts/build-map.ps1` | Regenerates the SVG district boundary map |
| `scripts/serve.ps1` | Optional local HTTP server (PowerShell, no Node/Python needed) |

## Run it

**Simplest:** double-click `index.html` to open it in Chrome / Edge.

**Or serve locally** (recommended if your browser restricts `file://` fetches):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\serve.ps1
```

Then open `http://localhost:8080`.

## Data sources & methodology

- **District list, names (English + Nepali), provinces and headquarters coordinates:** [Open Admin Data — Nepal Administrative Divisions](https://github.com/open-admin-data/nepal-administrative-divisions) (CC-BY-4.0).
- **Climate normals (2001–2025):** [NASA POWER Climatology API](https://power.larc.nasa.gov/) (MERRA-2 reanalysis). `PRECTOTCORR` (mm/day) is multiplied by days per month to produce mm/month; simplified Köppen classification is derived from the monthly series.
- **Present weather & 7-day forecast:** [Open-Meteo Forecast API](https://open-meteo.com/) (no API key required). All 77 headquarters coordinates are requested in a single batched call.
- **District boundaries:** [LocalBoundaries / OKNP](https://localboundries.oknp.org/download), simplified with Douglas–Peucker and projected to SVG paths.

### Limitations

- Gridded reanalysis climate (~0.5° for MERRA-2) smooths Nepal's steep mountain terrain. Values represent the grid cell containing each district headquarters, not official Department of Hydrology and Meteorology (DHM) station measurements; actual conditions vary strongly with elevation and aspect.
- `elev` in the database is the MERRA-2 grid-cell mean elevation, not a surveyed station elevation.
- Live weather uses Open-Meteo's model grid nearest to each headquarters coordinate; an internet connection is required for live updates. Without it, the last cached conditions (if any) and the full local climate database remain available.

## Regenerating the database

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-database.ps1
powershell -ExecutionPolicy Bypass -File scripts\build-map.ps1
```

Both scripts fetch their upstream sources and rewrite the files in `data/`.
