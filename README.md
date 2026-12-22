🇳🇵 Nepal Weather & Climate — District-wise Dashboard

A dependency-free web application that provides district-wise live weather information, 7-day forecasts, and long-term climate statistics for all 77 districts of Nepal.

The dashboard combines a locally stored district and climate database with real-time weather data from the Open-Meteo API to provide an interactive visualization of Nepal's weather and climate.

🌦️ Features
1. Interactive District Map
Interactive map featuring all 77 district boundaries of Nepal.
Colour-coded visualization for:
Live temperature
Annual rainfall
Köppen climate zones
Zoom in and out using buttons, mouse wheel, and double-click.
Drag-to-pan map navigation.
Province-wise zoom controls.
Headquarters markers and district label toggles.
Quick district search and navigation.
Animated selected-district marker.
Detailed hover tooltips.
Clickable legend bands for map filtering.
2. Live Weather Information

Live weather data for all 77 districts through a single batched API request.

Weather information includes:

Current temperature
Feels-like temperature
Relative humidity
Wind speed and direction
Precipitation
Cloud cover
Atmospheric pressure
UV index
Weather conditions
7-day weather forecast
3. District-wise Climate Normals (2001–2025)

Climate statistics are available for every district, including:

12 monthly average temperatures.
12 monthly rainfall totals.
Annual mean temperature.
Annual rainfall.
Warmest and coolest months.
Wettest and driest months.
Simplified Köppen climate classification.
Monthly temperature and rainfall charts.
Optional district climate comparison.
4. Today vs Normal

Compare the selected district's current weather against its long-term monthly climate normal.

This feature helps identify temperature anomalies and understand how current conditions differ from historical averages.

5. All-District Directory
Complete directory of all 77 districts.
Search districts by name.
Filter districts by province.
Sort table columns.
Export district data as CSV.
6. Climate Atlas
National monthly climate visualization.
Monthly temperature and rainfall charts.
Provincial climate comparisons.
Overview of Nepal's climate patterns.
7. Database Inspector
Database metadata viewer.
Database schema inspection.
Raw district record viewer.
JSON database download.
Local database access.
8. Additional Features
Live Nepal Time (NPT) clock.
Automatic weather refresh every 15 minutes.
Manual refresh option.
Offline cache fallback using localStorage.
Responsive user interface.
No external JavaScript libraries or frameworks required.
📁 Project Structure
text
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

File Descriptions
File	Purpose
index.html	Main dashboard page
styles.css	Application styling and responsive layout
app.js	UI logic, weather fetching, charts, map, and filtering
data/nepal-districts.json	Complete 77-district database
data/nepal-districts.js	Database as window.NEPAL_CLIMATE_DB
data/nepal-map.js	Simplified SVG district boundaries
scripts/build-database.ps1	Regenerates district and climate database
scripts/build-map.ps1	Regenerates SVG district boundary map
scripts/serve.ps1	Optional local HTTP server
🛠️ Technologies Used
HTML5 – Application structure.
CSS3 – Styling and responsive design.
JavaScript (Vanilla JS) – Application functionality and data processing.
JSON – Local district and climate database.
SVG – Interactive district map.
Open-Meteo API – Live weather and forecast data.
NASA POWER API – Historical climate data.
LocalStorage – Offline weather cache.
PowerShell – Database and map generation scripts.

The application does not require Node.js, Python, or external JavaScript libraries.

🚀 Getting Started
Prerequisites
Google Chrome or Microsoft Edge.
Internet connection for live weather updates.
PowerShell (optional, for database regeneration and local server).
Method 1: Open Directly
Download or clone this repository.
Extract the project files.
Open the project folder.
Double-click index.html.
The dashboard will open in your browser.

Note: The JavaScript database files allow the application to work through file:// without relying on browser JSON fetch permissions.

Method 2: Run Using a Local Server (Recommended)

Open PowerShell in the project directory and execute:

powershell
powershell -ExecutionPolicy Bypass -File scripts\serve.ps1


Then open the following URL in your browser:

text
http://localhost:8080

🌐 Data Sources & Methodology
1. District Information

Source: Open Admin Data — Nepal Administrative Divisions.

Provides:

District names in English and Nepali.
Province information.
District headquarters coordinates.

License: CC-BY-4.0.

2. Climate Data

Source: NASA POWER Climatology API (MERRA-2 reanalysis).

Climate period: 2001–2025.

Methodology:

Monthly mean temperatures are calculated from historical climate data.
PRECTOTCORR precipitation values in mm/day are multiplied by the number of days in each month to estimate monthly rainfall.
Annual rainfall is calculated from monthly rainfall totals.
Simplified Köppen climate classification is derived from monthly climate data.
3. Live Weather Data

Source: Open-Meteo Forecast API.

Provides:

Current weather conditions.
Temperature and apparent temperature.
Humidity.
Wind information.
Precipitation.
Cloud cover.
Atmospheric pressure.
UV index.
Seven-day forecasts.

All 77 district headquarters coordinates are requested through a single batched API call.

4. District Boundary Data

Source: LocalBoundaries / OKNP.

District boundary geometries are simplified using the Douglas–Peucker algorithm and projected into SVG paths for interactive map visualization.

📊 Climate Data Interpretation

The climate statistics represent gridded climate estimates rather than direct measurements from official weather stations.

The dashboard uses district headquarters coordinates to associate each district with its corresponding climate and weather grid cells.

The climate visualization helps users understand:

Temperature variation across Nepal.
Rainfall distribution.
Seasonal climate patterns.
Provincial climate differences.
Simplified climate classifications.
⚠️ Limitations
MERRA-2 climate data has an approximate spatial resolution of 0.5 degrees, which can smooth out Nepal's complex mountainous terrain.
Climate values represent the grid cell containing each district headquarters, not official Department of Hydrology and Meteorology (DHM) station measurements.
Actual weather conditions can vary significantly depending on elevation, slope, and geographical location.
The elev field represents MERRA-2 grid-cell mean elevation, not surveyed station elevation.
Live weather information requires an active internet connection.
Offline mode displays the last cached weather information, if available, while the local climate database remains accessible.
🔄 Regenerating the Database

To regenerate the district and climate database, run:

powershell
powershell -ExecutionPolicy Bypass -File scripts\build-database.ps1


To regenerate the SVG district boundary map, run:

powershell
powershell -ExecutionPolicy Bypass -File scripts\build-map.ps1


Both scripts retrieve their respective upstream data sources and rewrite the generated files inside the data/ directory.

🔐 API Information
Service	Purpose	API Key
Open-Meteo	Live weather and forecasts	Not required
NASA POWER	Historical climate data	Not required
Open Admin Data	Nepal district information	Depends on source access
🎯 Project Objectives
Provide accessible weather information for all 77 districts of Nepal.
Visualize district-level temperature and rainfall distribution.
Compare present weather conditions with historical climate normals.
Explore climate differences between Nepal's provinces.
Provide an interactive geographical representation of Nepal's climate.
Make climate information accessible through a lightweight, dependency-free web application.
🔮 Future Improvements
Integration of official DHM weather station observations.
Historical weather trend visualization.
Elevation-based climate analysis.
Improved mountain-region climate resolution.
Additional climate classification systems.
More advanced district comparison tools.
Downloadable climate reports.
📜 License & Attribution

District information is sourced from Open Admin Data — Nepal Administrative Divisions under the CC-BY-4.0 license.

Climate information is sourced from NASA POWER, weather information from Open-Meteo, and district boundaries from LocalBoundaries / OKNP.

Please refer to the respective data providers for their licensing, attribution, and usage requirements.

🇳🇵 Conclusion

Nepal Weather & Climate — District-wise Dashboard is designed to make weather and climate information accessible, interactive, and easy to understand across all 77 districts of Nepal.

By combining live weather forecasts, historical climate normals, district boundaries, and geographical visualization, the project provides a comprehensive overview of Nepal's diverse weather and climate conditions.

Made with ❤️ for Nepal 🇳🇵
