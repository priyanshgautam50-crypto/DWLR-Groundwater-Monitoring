# Real-Time Groundwater Resource Evaluation using DWLR Data

**Team Agnibyte** · Smart India Hackathon 2025 · **Problem Statement ID: 25068**

## Features
- Real-time DWLR well hydrograph visualization (historical + 7-day AI trend forecast)
- Three-level risk scoring dashboard: **Safe / Warning / Critical**
- Sudden water-level drop alert banner
- Interactive all-India station map (Leaflet)
- AI-based recharge planner recommendations
- Manual CSV upload support for offline wells (`date,depth_m`)
- Community reporting for pollution & illegal drilling (stored in `localStorage`)

## Tech Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Charts:** Chart.js (CDN)
- **Map:** Leaflet + OpenStreetMap (CDN)
- **Data:** Deterministic synthetic DWLR telemetry included in `script.js`; ready to replace with real CGWB/NWDP CSVs

## How to Run
1. Open this folder in VS Code.
2. Double-click `index.html` (or use VS Code Live Server extension).
3. No build step or server required.

## CSV Format for Upload
```csv
date,depth_m
2024-01-01,8.4
2024-01-02,8.5