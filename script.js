// ---------- Synthetic realistic DWLR stations across India ----------
const STATIONS = [
  { id: "GJ-01", name: "Rajkot, Gujarat",        lat: 22.30, lon: 70.80, base: 8.2,  trend: 1.2, amp: 2.0 },
  { id: "PB-01", name: "Ludhiana, Punjab",       lat: 30.90, lon: 75.85, base: 14.5, trend: 1.8, amp: 2.6 },
  { id: "HR-01", name: "Karnal, Haryana",        lat: 29.69, lon: 76.99, base: 12.4, trend: 1.5, amp: 2.3 },
  { id: "RJ-01", name: "Jaipur, Rajasthan",      lat: 26.91, lon: 75.79, base: 18.6, trend: 2.1, amp: 1.9 },
  { id: "MH-01", name: "Nashik, Maharashtra",    lat: 19.99, lon: 73.79, base: 9.1,  trend: 0.8, amp: 3.0 },
  { id: "KA-01", name: "Bengaluru Rural, KA",    lat: 13.00, lon: 77.60, base: 15.2, trend: 1.6, amp: 2.5 },
  { id: "TN-01", name: "Coimbatore, Tamil Nadu", lat: 11.00, lon: 76.96, base: 11.0, trend: 1.0, amp: 2.0 },
  { id: "UP-01", name: "Meerut, Uttar Pradesh",  lat: 28.98, lon: 77.71, base: 10.3, trend: 1.3, amp: 2.2 },
  { id: "WB-01", name: "Bardhaman, West Bengal", lat: 23.24, lon: 87.86, base: 6.1,  trend: 0.4, amp: 2.0 },
  { id: "MP-01", name: "Bhopal, Madhya Pradesh", lat: 23.26, lon: 77.41, base: 7.2,  trend: 0.6, amp: 2.4 },
  { id: "OD-01", name: "Bhubaneswar, Odisha",    lat: 20.30, lon: 85.82, base: 5.8,  trend: 0.5, amp: 1.8 },
  { id: "TL-01", name: "Warangal, Telangana",    lat: 17.97, lon: 79.59, base: 13.8, trend: 1.7, amp: 2.1 }
];

// Deterministic pseudo-random so demo looks consistent every reload
function seededRand(seed) {
  let x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function generateSeries(meta, days = 730) {
  const out = [];
  const end = new Date();
  const start = new Date(end.getTime() - (days - 1) * 86400000);
  const seedBase = meta.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);

  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
    const years = i / 365;
    const seasonal = meta.amp * Math.cos((2 * Math.PI * (doy - 180)) / 365);
    const noise = (seededRand(seedBase + i * 0.37) - 0.5) * 0.5;
    const depth = Math.max(0.5, meta.base + meta.trend * years + seasonal + noise);
    out.push({
      date: d.toISOString().slice(0, 10),
      depth: +depth.toFixed(3)
    });
  }
  return out;
}

// Linear regression + harmonic trend forecast for next 7 days
function forecast7Days(series) {
  const recent = series.slice(-60);
  const n = recent.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  recent.forEach((p, i) => {
    sumX += i;
    sumY += p.depth;
    sumXY += i * p.depth;
    sumXX += i * i;
  });
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  const out = [];
  const lastDate = new Date(recent[recent.length - 1].date);
  for (let k = 1; k <= 7; k++) {
    const d = new Date(lastDate.getTime() + k * 86400000);
    const pred = Math.max(0.5, intercept + slope * (n - 1 + k));
    out.push({ date: d.toISOString().slice(0, 10), depth: +pred.toFixed(3), forecast: true });
  }
  return out;
}

function computeRisk(depth, trend30) {
  if (depth >= 15 || trend30 >= 0.6) return "CRITICAL";
  if (depth >= 8 || trend30 >= 0.25) return "WARNING";
  return "SAFE";
}

const RISK_EMOJI = { SAFE: "🟢", WARNING: "🟡", CRITICAL: "🔴" };
const RISK_COLOR = { SAFE: "#22c55e", WARNING: "#f59e0b", CRITICAL: "#ef4444" };

// ---------- Build station dataset ----------
const stationData = STATIONS.map((meta) => {
  const series = generateSeries(meta);
  const latest = series[series.length - 1].depth;
  const d30 = series[series.length - 30].depth;
  const trend30 = +(latest - d30).toFixed(3);
  const d7 = series[series.length - 7].depth;
  const trend7 = +(latest - d7).toFixed(3);
  const risk = computeRisk(latest, trend30);
  const forecast = forecast7Days(series);
  return { ...meta, series, latest, trend30, trend7, risk, forecast };
});

let currentStationId = stationData[0].id;
let hydroChart = null;
let map = null;
let mapMarkers = {};

// ---------- DOM setup ----------
const selectEl = document.getElementById("stationSelect");
stationData.forEach((s) => {
  const opt = document.createElement("option");
  opt.value = s.id;
  opt.textContent = `${s.name} (${s.id})`;
  selectEl.appendChild(opt);
});

function getSelected() {
  return stationData.find((s) => s.id === currentStationId) || stationData[0];
}

function renderDashboard() {
  const s = getSelected();

  // KPI cards
  document.getElementById("kpiDepth").textContent = `${s.latest.toFixed(2)} m`;
  document.getElementById("kpiTrend").textContent = `${s.trend30 >= 0 ? "+" : ""}${s.trend30.toFixed(2)} m`;

  const rechargeStatus = s.trend30 < -0.05 ? "Recharging ↑" : s.trend30 > 0.2 ? "Depleting ↓" : "Stable →";
  document.getElementById("kpiRecharge").textContent = rechargeStatus;
  document.getElementById("kpiRechargeSub").textContent = "vs. 30 days ago";

  const riskCard = document.getElementById("riskCard");
  riskCard.className = `card kpi risk-card ${s.risk.toLowerCase()}`;
  document.getElementById("kpiRisk").textContent = `${RISK_EMOJI[s.risk]} ${s.risk}`;

  // Alert banner for sudden drops
  const banner = document.getElementById("alertBanner");
  if (s.trend30 >= 0.5 || s.trend7 >= 0.25) {
    banner.classList.remove("hidden");
    document.getElementById("alertText").textContent =
      `${s.name} dropped ${s.trend30.toFixed(2)} m in 30 days (${s.trend7.toFixed(2)} m in last 7 days).`;
  } else {
    banner.classList.add("hidden");
  }

  // Chart
  document.getElementById("chartTitle").textContent = `${s.name} — Hydrograph & 7-Day Forecast`;
  const labels = [...s.series.slice(-90).map((p) => p.date), ...s.forecast.map((p) => p.date)];
  const observed = [...s.series.slice(-90).map((p) => p.depth), ...s.forecast.map(() => null)];
  const forecastLine = [...s.series.slice(-90).map(() => null), ...s.forecast.map((p) => p.depth)];

  const ctx = document.getElementById("hydroChart").getContext("2d");
  if (hydroChart) hydroChart.destroy();
  hydroChart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Observed DWLR depth (m bgl)",
          data: observed,
          borderColor: "#38bdf8",
          backgroundColor: "rgba(56,189,248,0.12)",
          fill: true,
          tension: 0.25,
          pointRadius: 0,
          spanGaps: false
        },
        {
          label: "7-day AI forecast",
          data: forecastLine,
          borderColor: "#f97316",
          borderDash: [6, 4],
          tension: 0.2,
          pointRadius: 2,
          spanGaps: false
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { labels: { color: "#e8f0fb" } }
      },
      scales: {
        x: { ticks: { color: "#8fa5c2", maxTicksLimit: 10 }, grid: { color: "rgba(143,165,194,0.1)" } },
        y: {
          reverse: true, // deeper water = further down
          ticks: { color: "#8fa5c2" },
          title: { display: true, text: "Depth below ground (m)", color: "#8fa5c2" },
          grid: { color: "rgba(143,165,194,0.1)" }
        }
      }
    }
  });

  renderRechargePlanner(s);
  updateMapSelection();
}

// ---------- AI Recharge Planner ----------
function renderRechargePlanner(s) {
  const container = document.getElementById("rechargePlanner");
  const recs = [];

  if (s.risk === "CRITICAL") {
    recs.push("🚨 Priority 1: Immediate abstraction cap + mandatory recharge shaft with filtration pit.");
    recs.push("🏗️ Recommended: Deep recharge borewell (100–150 m) with desilting chamber.");
    recs.push("🌾 Agriculture advisory: Shift to low-water crops (millet/pulses) for 2 seasons.");
  } else if (s.risk === "WARNING") {
    recs.push("⚠️ Priority 2: Construct check dam / percolation tank within 1–2 km watershed.");
    recs.push("🏠 Rooftop rainwater harvesting with recharge pit (minimum 100 m² catchment).");
    recs.push("📊 Monitor 30-day trend; if drop > 0.4 m/mo, escalate to critical.");
  } else {
    recs.push("✅ Aquifer currently stable. Maintain monitoring and prevent new deep borewells.");
    recs.push("🌱 Recommend farm ponds / contour bunding to preserve monsoon recharge.");
  }

  const estRecharge = Math.max(15, Math.round(120 - s.latest * 3));
  container.innerHTML = `
    <p class="hint" style="margin-bottom:10px;">
      Estimated recharge potential: <strong>${estRecharge} mm/season</strong> based on current depth (${s.latest.toFixed(1)} m) and 30-day trend (${s.trend30 >= 0 ? "+" : ""}${s.trend30.toFixed(2)} m).
    </p>
    <ul>${recs.map((r) => `<li>${r}</li>`).join("")}</ul>
  `;
}

// ---------- Leaflet Map ----------
function initMap() {
  map = L.map("map").setView([22.5, 79], 5);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors",
    maxZoom: 18
  }).addTo(map);

  stationData.forEach((s) => {
    const marker = L.circleMarker([s.lat, s.lon], {
      radius: 9,
      color: "#ffffff",
      weight: 1.5,
      fillColor: RISK_COLOR[s.risk],
      fillOpacity: 0.9
    }).addTo(map);

    marker.bindTooltip(
      `<strong>${s.name}</strong><br/>Depth: ${s.latest.toFixed(2)} m<br/>Risk: ${s.risk}`,
      { direction: "top" }
    );

    marker.on("click", () => {
      currentStationId = s.id;
      selectEl.value = s.id;
      renderDashboard();
    });

    mapMarkers[s.id] = marker;
  });
}

function updateMapSelection() {
  if (!map) return;
  const s = getSelected();
  Object.values(mapMarkers).forEach((m) => m.setStyle({ weight: 1.5, radius: 9 }));
  if (mapMarkers[s.id]) {
    mapMarkers[s.id].setStyle({ weight: 3, radius: 12, color: "#ffffff" });
    map.flyTo([s.lat, s.lon], 6, { duration: 0.6 });
  }
}

// ---------- CSV Upload for offline wells ----------
document.getElementById("csvUpload").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (evt) => {
    const text = evt.target.result.trim();
    const lines = text.split(/\r?\n/).filter(Boolean);
    const parsed = [];
    lines.slice(1).forEach((line) => {
      const parts = line.split(",");
      if (parts.length < 2) return;
      const date = parts[0].trim();
      const depth = parseFloat(parts[1]);
      if (!isNaN(depth) && date) parsed.push({ date, depth });
    });

    if (parsed.length < 15) {
      document.getElementById("csvStatus").textContent =
        "⚠️ Need at least 15 rows with columns: date,depth_m";
      return;
    }

    const latest = parsed[parsed.length - 1].depth;
    const prev30 = parsed[Math.max(0, parsed.length - 30)].depth;
    const trend30 = +(latest - prev30).toFixed(3);
    const risk = computeRisk(latest, trend30);
    const id = "CSV-" + (stationData.filter((s) => s.id.startsWith("CSV-")).length + 1);
    const newStation = {
      id,
      name: file.name.replace(/\.[^.]+$/, "") + " (Uploaded CSV)",
      lat: 21.15,
      lon: 79.09,
      latest,
      trend30,
      trend7: +(latest - parsed[Math.max(0, parsed.length - 7)].depth).toFixed(3),
      risk,
      series: parsed,
      forecast: forecast7Days(parsed)
    };

    stationData.push(newStation);
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = `${newStation.name} (${id})`;
    selectEl.appendChild(opt);
    selectEl.value = id;
    currentStationId = id;
    document.getElementById("csvStatus").textContent = `✅ Loaded ${parsed.length} rows from ${file.name}`;

    const marker = L.circleMarker([newStation.lat, newStation.lon], {
      radius: 10,
      color: "#ffffff",
      fillColor: RISK_COLOR[risk],
      fillOpacity: 0.9
    }).addTo(map);
    marker.bindTooltip(`<strong>${newStation.name}</strong><br/>Depth: ${latest.toFixed(2)} m`);
    mapMarkers[id] = marker;

    renderDashboard();
  };
  reader.readAsText(file);
});

// ---------- Community Reporting (localStorage) ----------
const REPORT_KEY = "agnibyte_groundwater_reports";

function loadReports() {
  try {
    return JSON.parse(localStorage.getItem(REPORT_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveReports(list) {
  localStorage.setItem(REPORT_KEY, JSON.stringify(list));
}

function renderReports() {
  const list = loadReports();
  const ul = document.getElementById("reportList");
  ul.innerHTML = "";
  if (!list.length) {
    ul.innerHTML = `<li>No community reports yet. Submit one above to test.</li>`;
    return;
  }
  list.slice().reverse().forEach((r) => {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${r.type}</strong> — ${r.location} <span style="opacity:.7">(${r.time})</span>${r.note ? `<br/><span>${r.note}</span>` : ""}`;
    ul.appendChild(li);
  });
}

document.getElementById("reportForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const type = document.getElementById("reportType").value;
  const location = document.getElementById("reportLocation").value.trim();
  const note = document.getElementById("reportNote").value.trim();
  if (!location) return;

  const list = loadReports();
  list.push({ type, location, note, time: new Date().toLocaleString() });
  saveReports(list);
  e.target.reset();
  renderReports();
});

// ---------- Event listeners & boot ----------
selectEl.addEventListener("change", (e) => {
  currentStationId = e.target.value;
  renderDashboard();
});

window.addEventListener("DOMContentLoaded", () => {
  initMap();
  renderDashboard();
  renderReports();
});