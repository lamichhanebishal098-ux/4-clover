
#  Nepal Weather & Climate Dashboard

A simple and interactive website that shows live weather, 7-day forecasts, and climate information for all **77 districts of Nepal**.

The project uses live weather data from Open-Meteo and historical climate data from NASA POWER.

##  Features

- Interactive map of all 77 districts of Nepal.
- View live temperature of each district.
- Check humidity, wind speed, rainfall, pressure, and UV index.
- Get a 7-day weather forecast.
- View monthly and yearly rainfall information.
- Check average temperature and climate conditions.
- Compare today's weather with normal climate values.
- View climate information province-wise.
- Search and filter districts.
- Sort and download district data as CSV.
- View district information in a database inspector.
- Live Nepal Time (NPT) clock.
- Automatic weather updates every 15 minutes.
- Offline support using saved weather data.

## Technologies Used

- HTML
- CSS
- JavaScript
- JSON
- SVG Map
- Open-Meteo API
- NASA POWER API
- PowerShell

**Note:** This project does not require Node.js, Python, or external JavaScript libraries.

## Project Structure

```text
nepal-weather-climate/
│
├── index.html
├── styles.css
├── app.js
│
├── data/
│   ├── nepal-districts.json
│   ├── nepal-districts.js
│   └── nepal-map.js
│
├── scripts/
│   ├── build-database.ps1
│   ├── build-map.ps1
│   └── serve.ps1
│
└── README.md
```

##  How to Run

### Method 1: Directly Open

1. Download or clone this project.
2. Open the project folder.
3. Double-click `index.html`.
4. The website will open in your browser.

### Method 2: Using PowerShell

Open PowerShell in the project folder and run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\serve.ps1
```

Now open this link in your browser:

```text
http://localhost:8080
```

## Data Sources

This project uses the following data sources:

| Source | Purpose |
|---|---|
| Open Admin Data | District names, provinces, and headquarters |
| Open-Meteo API | Current weather and 7-day forecasts |
| NASA POWER | Historical climate data (2001–2025) |
| LocalBoundaries / OKNP | District boundary map |

## Climate Information

The dashboard provides:

- Monthly average temperature.
- Monthly rainfall.
- Annual average temperature.
- Annual rainfall.
- Warmest and coolest months.
- Wettest and driest months.
- Köppen climate classification.
- District and provincial climate comparisons.

## Limitations

- Climate values are estimates from satellite and reanalysis data.
- They are not direct measurements from official weather stations.
- Mountain areas may have significant local weather differences.
- Internet is required for live weather updates.
- Offline mode uses previously saved weather data.

## Update Database

To regenerate the district and climate database, run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-database.ps1
```

To regenerate the district map, run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-map.ps1
powershell -ExecutionPolicy Bypass -File scripts\build-history.ps1
```

## Project Goal

The main goal of this project is to make weather and climate information easily available for all 77 districts of Nepal.

It helps users understand current weather, rainfall patterns, temperature changes, and climate differences across Nepal.

## Made for Nepal

**Nepal Weather & Climate — District-wise Dashboard**
