/* ===== Nepal Weather & Climate — App ===== */
(function () {
  'use strict';

  const DB = window.NEPAL_CLIMATE_DB;
  const MAP = window.NEPAL_MAP;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const CACHE_KEY = 'nepal-weather-live-v1';
  const REFRESH_MS = 15 * 60 * 1000;

  const state = {
    live: new Map(),
    lastUpdated: null,
    isCached: false,
    loading: false,
    selectedId: 'NP0327',
    tab: 'dashboard',
    province: 'all',
    mapMode: 'temp',
    legendBand: null,
    showHQ: true,
    showLabels: false,
    zoom: { k: 1, cx: 400, cy: 230 },
    dirSearch: '',
    dirProvince: 'all',
    dirSort: 'name',
    dirOrder: 'asc',
    compareId: ''
  };

  const $ = (sel) => document.querySelector(sel);
  const byId = (id) => DB.districts.find((d) => d.id === id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, d = 1) => (n === null || n === undefined || Number.isNaN(n) ? '—' : Number(n).toFixed(d));
  const r1 = (n) => Math.round(n * 10) / 10;

  /* ---------- Weather codes (WMO) ---------- */
  function weatherInfo(code, isDay = 1) {
    const c = Number(code);
    let label, kind;
    if (c === 0) { label = 'Clear sky'; kind = isDay ? 'sun' : 'moon'; }
    else if (c === 1) { label = 'Mainly clear'; kind = isDay ? 'partly' : 'partly-night'; }
    else if (c === 2) { label = 'Partly cloudy'; kind = isDay ? 'partly' : 'partly-night'; }
    else if (c === 3) { label = 'Overcast'; kind = 'cloud'; }
    else if (c === 45 || c === 48) { label = 'Fog'; kind = 'fog'; }
    else if (c >= 51 && c <= 57) { label = c >= 55 ? 'Dense drizzle' : 'Drizzle'; kind = 'drizzle'; }
    else if (c >= 61 && c <= 67) { label = c >= 65 ? 'Heavy rain' : 'Rain'; kind = 'rain'; }
    else if (c >= 71 && c <= 77) { label = c >= 75 ? 'Heavy snow' : 'Snow'; kind = 'snow'; }
    else if (c >= 80 && c <= 82) { label = 'Rain showers'; kind = 'rain'; }
    else if (c >= 85 && c <= 86) { label = 'Snow showers'; kind = 'snow'; }
    else if (c >= 95) { label = 'Thunderstorm'; kind = 'storm'; }
    else { label = 'Unknown'; kind = 'cloud'; }
    return { label, kind, icon: iconSVG(kind) };
  }

  function iconSVG(kind) {
    const sun = '<circle cx="32" cy="32" r="12" fill="#fbbf24"/><g stroke="#f59e0b" stroke-width="3" stroke-linecap="round"><path d="M32 8v7M32 49v7M8 32h7M49 32h7M15 15l5 5M44 44l5 5M49 15l-5 5M20 44l-5 5"/></g>';
    const moon = '<path d="M42 14a19 19 0 1 0 8 34 16 16 0 0 1-8-34Z" fill="#e2e8f0" stroke="#cbd5e1" stroke-width="1.5"/>';
    const cloud = '<path d="M18 46h29a10 10 0 0 0 1-19.9A15 15 0 0 0 19 29a9 9 0 0 0-1 17Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>';
    const darkCloud = '<path d="M18 46h29a10 10 0 0 0 1-19.9A15 15 0 0 0 19 29a9 9 0 0 0-1 17Z" fill="#94a3b8" stroke="#64748b" stroke-width="2"/>';
    const smallSun = '<circle cx="24" cy="24" r="9" fill="#fbbf24"/><g stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round"><path d="M24 8v4M24 36v4M8 24h4M36 24h4M12.7 12.7l2.8 2.8M32.5 32.5l2.8 2.8M35.3 12.7l-2.8 2.8M15.5 32.5l-2.8 2.8"/></g>';
    const rays = '<g stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round"><path d="M32 5v5M32 50v5M5 32h5M54 32h5M13 13l3.5 3.5M47.5 47.5L51 51M51 13l-3.5 3.5M16.5 47.5L13 51"/></g>';
    const drop = '<g fill="#38bdf8"><path d="M22 48c0 0-6-7.3-6-11a6 6 0 0 1 12 0c0 3.7-6 11-6 11Z"/><path d="M34 54c0 0-6-7.3-6-11a6 6 0 0 1 12 0c0 3.7-6 11-6 11Z"/><path d="M46 48c0 0-6-7.3-6-11a6 6 0 0 1 12 0c0 3.7-6 11-6 11Z"/></g>';
    const flake = '<g stroke="#7dd3fc" stroke-width="2.4" stroke-linecap="round"><path d="M20 48v8M16 52h8M17.2 49.2l5.6 5.6M22.8 49.2l-5.6 5.6"/><path d="M34 50v8M30 54h8M31.2 51.2l5.6 5.6M36.8 51.2l-5.6 5.6"/><path d="M46 48v8M42 52h8M43.2 49.2l5.6 5.6M48.8 49.2l-5.6 5.6"/></g>';
    let body = '';
    switch (kind) {
      case 'sun': body = rays + '<circle cx="32" cy="32" r="12" fill="#fbbf24"/>'; break;
      case 'moon': body = '<circle cx="32" cy="32" r="22" fill="#1e293b"/>' + moon + '<circle cx="48" cy="16" r="2" fill="#fde68a"/>'; break;
      case 'partly': body = smallSun + cloud; break;
      case 'partly-night': body = '<circle cx="26" cy="25" r="10" fill="#e2e8f0"/>' + cloud; break;
      case 'cloud': body = darkCloud; break;
      case 'fog': body = cloud + '<g stroke="#94a3b8" stroke-width="2.5" stroke-linecap="round"><path d="M16 52h32M21 57h24"/></g>'; break;
      case 'drizzle': body = cloud + '<g stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"><path d="M23 50v4M33 50v5M43 50v4"/></g>'; break;
      case 'rain': body = darkCloud + drop; break;
      case 'snow': body = cloud + flake; break;
      case 'storm': body = darkCloud + '<path d="M34 44l-7 11h6l-3 9 11-13h-6l3-7Z" fill="#facc15"/>'; break;
      default: body = cloud;
    }
    return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${body}</svg>`;
  }

  /* ---------- Colours ---------- */
  function lerp(a, b, t) { return a + (b - a) * t; }
  function interpolateColor(stops, value) {
    if (value <= stops[0][0]) return stops[0][1];
    for (let i = 1; i < stops.length; i++) {
      if (value <= stops[i][0]) {
        const [v0, c0] = stops[i - 1], [v1, c1] = stops[i];
        const t = (value - v0) / (v1 - v0);
        const channel = (hex, k) => parseInt(hex.slice(k + 1, k + 3), 16);
        const rgb = [0, 2, 4].map((k) => Math.round(lerp(channel(c0, k), channel(c1, k), t)).toString(16).padStart(2, '0'));
        return '#' + rgb.join('');
      }
    }
    return stops[stops.length - 1][1];
  }
  const TEMP_STOPS = [[-10, '#3b82f6'], [0, '#06b6d4'], [8, '#10b981'], [16, '#84cc16'], [22, '#facc15'], [28, '#fb923c'], [35, '#f43f5e'], [42, '#d946ef']];
  const RAIN_STOPS = [[400, '#fde047'], [800, '#a3e635'], [1200, '#34d399'], [1600, '#22d3ee'], [2200, '#3b82f6'], [3000, '#8b5cf6']];
  const TEMP_BANDS = [
    { label: '< 0°', min: -99, max: 0, color: '#2563eb' },
    { label: '0–8°', min: 0, max: 8, color: '#06b6d4' },
    { label: '8–16°', min: 8, max: 16, color: '#10b981' },
    { label: '16–22°', min: 16, max: 22, color: '#a3e635' },
    { label: '22–28°', min: 22, max: 28, color: '#fbbf24' },
    { label: '28–35°', min: 28, max: 35, color: '#fb7185' },
    { label: '35°+', min: 35, max: 99, color: '#e11d48' }
  ];
  const RAIN_BANDS = [
    { label: '< 800', min: 0, max: 800, color: '#fde047' },
    { label: '800–1,200', min: 800, max: 1200, color: '#a3e635' },
    { label: '1,200–1,600', min: 1200, max: 1600, color: '#34d399' },
    { label: '1,600–2,200', min: 1600, max: 2200, color: '#22d3ee' },
    { label: '2,200–3,000', min: 2200, max: 3000, color: '#3b82f6' },
    { label: '3,000+', min: 3000, max: 99999, color: '#8b5cf6' }
  ];
  const KOPPEN_BANDS = [
    { label: 'A · Tropical', code: 'A', color: '#f43f5e' },
    { label: 'C · Subtropical / temperate', code: 'C', color: '#f59e0b' },
    { label: 'D · Subalpine', code: 'D', color: '#a855f7' },
    { label: 'E · Alpine tundra', code: 'E', color: '#0ea5e9' }
  ];
  const tempColor = (t) => (t === null || t === undefined ? '#cbd5e1' : interpolateColor(TEMP_STOPS, t));
  const rainColor = (p) => interpolateColor(RAIN_STOPS, p);
  function koppenColor(code) {
    const k = (code || '')[0];
    return k === 'A' ? '#f43f5e' : k === 'C' ? '#f59e0b' : k === 'D' ? '#a855f7' : k === 'E' ? '#0ea5e9' : '#94a3b8';
  }
  function compass(deg) {
    const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return dirs[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
  }
  function nptParts() {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date());
    const o = {};
    parts.forEach((p) => { o[p.type] = p.value; });
    return o;
  }
  function nptTimeStr(date = new Date()) {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  }
  function nptDateStr(date = new Date()) {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  }

  /* ---------- Live data ---------- */
  function buildForecastURL() {
    const params = new URLSearchParams();
    DB.districts.forEach((d) => { params.append('latitude', d.lat); params.append('longitude', d.lon); });
    params.set('current', 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,uv_index,is_day');
    params.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum');
    params.set('forecast_days', '7');
    params.set('timezone', 'Asia/Kathmandu');
    return 'https://api.open-meteo.com/v1/forecast?' + params.toString();
  }

  async function fetchLive(showSpinner = true) {
    if (state.loading) return;
    state.loading = true;
    const btn = $('#refresh-btn');
    if (showSpinner) btn.classList.add('spinning');
    btn.disabled = true;

    try {
      const resp = await fetch(buildForecastURL());
      if (!resp.ok) throw new Error(`Open-Meteo returned HTTP ${resp.status}`);
      const json = await resp.json();
      const arr = Array.isArray(json) ? json : [json];
      if (arr.length !== DB.districts.length) throw new Error('Unexpected number of weather results');
      const next = new Map();
      DB.districts.forEach((d, i) => { next.set(d.id, arr[i]); });
      state.live = next;
      state.lastUpdated = new Date();
      state.isCached = false;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: state.lastUpdated.toISOString(), data: arr })); } catch (e) { /* storage disabled */ }
      hideAlert();
    } catch (err) {
      if (state.live.size > 0) {
        state.isCached = true;
        showAlert(`Could not refresh live weather (${err.message}). Showing last available conditions.`);
      } else {
        showAlert(`Live weather is unavailable (${err.message}). Climate normals from the local database are still shown.`);
      }
    } finally {
      state.loading = false;
      btn.classList.remove('spinning');
      btn.disabled = false;
      renderStatus();
      renderAll();
    }
  }

  function loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return false;
      const obj = JSON.parse(raw);
      if (!Array.isArray(obj.data) || obj.data.length !== DB.districts.length) return false;
      const next = new Map();
      DB.districts.forEach((d, i) => next.set(d.id, obj.data[i]));
      state.live = next;
      state.lastUpdated = new Date(obj.at);
      state.isCached = true;
      return true;
    } catch (e) { return false; }
  }

  function renderStatus() {
    const el = $('#live-status');
    el.className = 'status-pill';
    if (state.loading) {
      el.classList.add('status-loading');
      el.innerHTML = '<span class="dot"></span> Updating…';
    } else if (state.live.size && !state.isCached) {
      el.classList.add('status-live');
      el.innerHTML = `<span class="dot"></span> Live · ${nptTimeStr(state.lastUpdated)} NPT`;
    } else if (state.live.size) {
      el.classList.add('status-cached');
      el.innerHTML = `<span class="dot"></span> Cached · ${nptTimeStr(state.lastUpdated)} NPT`;
    } else {
      el.classList.add('status-error');
      el.innerHTML = '<span class="dot"></span> Offline';
    }
  }

  function showAlert(msg) { const a = $('#alert-banner'); a.textContent = msg; a.classList.remove('hidden'); }
  function hideAlert() { $('#alert-banner').classList.add('hidden'); }

  /* ---------- Render orchestration ---------- */
  function renderAll() {
    renderStatus();
    renderKpis();
    renderMap();
    renderProvinceLive();
    renderDetail();
    renderDirectory();
    renderAtlas();
    renderDatabase();
  }

  function currentOf(id) {
    const w = state.live.get(id);
    return w && w.current ? w.current : null;
  }

  function renderKpis() {
    const withLive = DB.districts.map((d) => ({ d, c: currentOf(d.id) })).filter((x) => x.c);
    if (!withLive.length) {
      $('#kpi-mean').textContent = '—';
      $('#kpi-hot').textContent = '—'; $('#kpi-hot-sub').textContent = 'Waiting for live data';
      $('#kpi-cold').textContent = '—'; $('#kpi-cold-sub').textContent = 'Waiting for live data';
      $('#kpi-rain').textContent = '—'; $('#kpi-rain-sub').textContent = 'Waiting for live data';
      return;
    }
    const temps = withLive.map((x) => x.c.temperature_2m);
    const hot = withLive.reduce((a, b) => (b.c.temperature_2m > a.c.temperature_2m ? b : a));
    const cold = withLive.reduce((a, b) => (b.c.temperature_2m < a.c.temperature_2m ? b : a));
    const rainy = withLive.filter((x) => x.c.precipitation > 0);
    const wettest = withLive.reduce((a, b) => (b.c.precipitation > a.c.precipitation ? b : a));

    $('#kpi-mean').textContent = `${fmt(temps.reduce((a, b) => a + b, 0) / temps.length)} °C`;
    $('#kpi-hot').textContent = `${fmt(hot.c.temperature_2m)} °C`;
    $('#kpi-hot-sub').textContent = hot.d.name + ' · ' + hot.d.province;
    $('#kpi-cold').textContent = `${fmt(cold.c.temperature_2m)} °C`;
    $('#kpi-cold-sub').textContent = cold.d.name + ' · ' + cold.d.province;
    $('#kpi-rain').textContent = rainy.length ? `${rainy.length} / ${DB.districts.length}` : '0 districts';
    $('#kpi-rain-sub').textContent = rainy.length
      ? `Highest: ${wettest.d.name} (${fmt(wettest.c.precipitation)} mm)`
      : 'No active precipitation reported';
  }

  /* ---------- Map ---------- */
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function applyZoom() {
    const z = state.zoom;
    const tx = 400 - z.k * z.cx;
    const ty = 230 - z.k * z.cy;
    $('#map-viewport').setAttribute('transform', `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${z.k.toFixed(3)})`);
    $('#zoom-in').disabled = z.k >= 6;
    $('#zoom-out').disabled = z.k <= 1;
  }

  function zoomAt(newK, sx = 400, sy = 230) {
    const z = state.zoom;
    newK = clamp(newK, 1, 6);
    const cx = sx - (sx - z.cx) * (z.k / newK);
    const cy = sy - (sy - z.cy) * (z.k / newK);
    z.k = newK;
    z.cx = clamp(cx, 40, 760);
    z.cy = clamp(cy, 30, 430);
    applyZoom();
    if (state.showLabels) renderMapLabels();
  }

  function clientToSvg(e) {
    const svg = $('#nepal-map');
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 400, y: 230 };
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  function fitBox(x1, y1, x2, y2, maxK = 5) {
    const pad = 18;
    const w = Math.max(50, x2 - x1 + pad * 2);
    const h = Math.max(40, y2 - y1 + pad * 2);
    state.zoom.k = clamp(Math.min(800 / w, 460 / h), 1, maxK);
    state.zoom.cx = clamp((x1 + x2) / 2, 40, 760);
    state.zoom.cy = clamp((y1 + y2) / 2, 30, 430);
    applyZoom();
    if (state.showLabels) renderMapLabels();
  }

  function focusOnDistrict(id, maxK = 3.2) {
    const p = $('#map-paths').querySelector(`path[data-id="${id}"]`);
    if (!p) return;
    try {
      const b = p.getBBox();
      fitBox(b.x, b.y, b.x + b.width, b.y + b.height, maxK);
    } catch (e) { /* not laid out */ }
  }

  function mapTemp(d) {
    const c = currentOf(d.id);
    if (c) return c.temperature_2m;
    const p = nptParts();
    return d.climate.t[Math.max(0, Math.min(11, parseInt(p.month, 10) - 1))];
  }

  function mapValue(d) {
    if (state.mapMode === 'temp') return mapTemp(d);
    if (state.mapMode === 'rain') return d.climate.totalP;
    return d.climate.koppen;
  }

  function bandMatches(d) {
    if (!state.legendBand) return true;
    const [mode, idx] = state.legendBand.split(':');
    if (mode !== state.mapMode) return true;
    const v = mapValue(d);
    if (mode === 'koppen') return v && v[0] === idx;
    if (v === null) return idx === '0';
    const bands = mode === 'temp' ? TEMP_BANDS : RAIN_BANDS;
    const b = bands[Number(idx)];
    return b && v >= b.min && v < b.max;
  }

  function pathCenter(p) {
    try {
      const b = p.getBBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    } catch (e) { return null; }
  }

  function initMap() {
    const group = $('#map-paths');
    group.innerHTML = DB.districts.map((d) => {
      const path = MAP.districts[d.id];
      if (!path) return '';
      return `<path data-id="${d.id}" d="${path}" tabindex="0" role="button" aria-label="${esc(d.name)} district"></path>`;
    }).join('');

    $('#map-jump').innerHTML = '<option value="">Jump to district…</option>' +
      DB.districts.slice().sort((a, b) => a.name.localeCompare(b.name))
        .map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join('');
    $('#map-jump').addEventListener('change', (e) => {
      if (!e.target.value) return;
      selectDistrict(e.target.value, true);
      e.target.value = '';
    });

    const mapDrag = { active: false, moved: false, x: 0, y: 0, cx: 0, cy: 0, scale: 1 };
    const stage = $('#map-stage');
    const tip = $('#map-tooltip');

    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.zoom-controls') || e.button !== 0) return;
      const ctm = $('#nepal-map').getScreenCTM();
      mapDrag.active = true;
      mapDrag.moved = false;
      mapDrag.x = e.clientX; mapDrag.y = e.clientY;
      mapDrag.cx = state.zoom.cx; mapDrag.cy = state.zoom.cy;
      mapDrag.scale = ctm ? ctm.a : 1;
      stage.classList.add('dragging');
      tip.classList.add('hidden');
    });
    window.addEventListener('pointermove', (e) => {
      if (!mapDrag.active) return;
      const dx = e.clientX - mapDrag.x, dy = e.clientY - mapDrag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) {
        mapDrag.moved = true;
        state.zoom.cx = clamp(mapDrag.cx - dx / (mapDrag.scale * state.zoom.k), 40, 760);
        state.zoom.cy = clamp(mapDrag.cy - dy / (mapDrag.scale * state.zoom.k), 30, 430);
        applyZoom();
      }
    });
    window.addEventListener('pointerup', () => {
      if (!mapDrag.active) return;
      mapDrag.active = false;
      stage.classList.remove('dragging');
      setTimeout(() => { mapDrag.moved = false; }, 0);
    });

    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      const pt = clientToSvg(e);
      zoomAt(state.zoom.k * (e.deltaY < 0 ? 1.22 : 0.82), pt.x, pt.y);
    }, { passive: false });

    stage.addEventListener('dblclick', (e) => {
      const pt = clientToSvg(e);
      zoomAt(state.zoom.k * 1.7, pt.x, pt.y);
    });

    $('#zoom-in').addEventListener('click', () => zoomAt(state.zoom.k * 1.5));
    $('#zoom-out').addEventListener('click', () => zoomAt(state.zoom.k / 1.5));
    $('#zoom-reset').addEventListener('click', () => {
      state.zoom = { k: 1, cx: 400, cy: 230 };
      state.province = 'all';
      state.legendBand = null;
      $('#province-chips').querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x.dataset.prov === 'all'));
      applyZoom();
      renderMap();
    });

    $('#map-hq-toggle').addEventListener('click', (e) => {
      state.showHQ = !state.showHQ;
      e.currentTarget.setAttribute('aria-pressed', String(state.showHQ));
      renderMap();
    });
    $('#map-label-toggle').addEventListener('click', (e) => {
      state.showLabels = !state.showLabels;
      e.currentTarget.setAttribute('aria-pressed', String(state.showLabels));
      if (state.showLabels && state.zoom.k < 2) focusOnDistrict(state.selectedId, 2.4);
      renderMap();
    });

    group.addEventListener('click', (e) => {
      if (mapDrag.moved) return;
      const p = e.target.closest('path[data-id]');
      if (p) selectDistrict(p.dataset.id);
    });
    group.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const p = e.target.closest('path[data-id]');
        if (p) { e.preventDefault(); selectDistrict(p.dataset.id); }
      }
    });

    group.addEventListener('mousemove', (e) => {
      if (mapDrag.active) return;
      const p = e.target.closest('path[data-id]');
      if (!p) { tip.classList.add('hidden'); return; }
      const d = byId(p.dataset.id), c = currentOf(d.id);
      const wi = c ? weatherInfo(c.weather_code, c.is_day) : null;
      tip.innerHTML = `<strong>${esc(d.name)} <span style="font-weight:400">${esc(d.nameNe)}</span></strong>
        <span>${esc(d.province)} · ${esc(d.climate.koppen)} · Normal ${fmt(d.climate.meanT)} °C / ${d.climate.totalP} mm</span>
        ${c ? `<span class="tip-big">${c ? `<span class="tip-icon">${wi.icon}</span>` : ''}${fmt(c.temperature_2m)} °C · ${esc(wi.label)}</span>
          <span>Humidity ${Math.round(c.relative_humidity_2m)}% · Wind ${fmt(c.wind_speed_10m)} km/h</span>` : '<span style="color:#93c5fd">Fetching live conditions…</span>'}`;
      const rect = stage.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      tip.style.left = clamp(px, 115, rect.width - 115) + 'px';
      if (py < 115) {
        tip.style.top = (py + 14) + 'px';
        tip.style.transform = 'translate(-50%, 0)';
      } else {
        tip.style.top = py + 'px';
        tip.style.transform = 'translate(-50%, -115%)';
      }
      tip.classList.remove('hidden');
    });
    group.addEventListener('mouseleave', () => tip.classList.add('hidden'));

    // Province chips (click also zooms to that province)
    const chips = [{ name: 'All provinces' }, ...DB.provinces];
    $('#province-chips').innerHTML = chips.map((p) =>
      `<button type="button" class="chip ${p.name === state.province ? 'active' : ''}" data-prov="${esc(p.name)}">${esc(p.name)}</button>`
    ).join('');
    $('#province-chips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      state.province = b.dataset.prov;
      $('#province-chips').querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b));
      if (state.province === 'all') {
        state.zoom = { k: 1, cx: 400, cy: 230 };
        applyZoom();
      } else {
        const ds = DB.districts.filter((d) => d.province === state.province);
        let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
        ds.forEach((d) => {
          const p = group.querySelector(`path[data-id="${d.id}"]`);
          const c = p && pathCenter(p);
          if (!c) return;
          x1 = Math.min(x1, c.x); x2 = Math.max(x2, c.x);
          y1 = Math.min(y1, c.y); y2 = Math.max(y2, c.y);
        });
        if (Number.isFinite(x1)) fitBox(x1 - 16, y1 - 16, x2 + 16, y2 + 16, 3.6);
      }
      renderMap();
    });

    $('#map-mode').addEventListener('click', (e) => {
      const b = e.target.closest('.seg');
      if (!b) return;
      state.mapMode = b.dataset.mode;
      state.legendBand = null;
      $('#map-mode').querySelectorAll('.seg').forEach((x) => x.classList.toggle('active', x === b));
      renderMap();
    });

    $('#map-legend').addEventListener('click', (e) => {
      const b = e.target.closest('[data-band]');
      if (!b) return;
      state.legendBand = state.legendBand === b.dataset.band ? null : b.dataset.band;
      renderMap();
    });
    applyZoom();
  }

  function renderMapLabels() {
    const layer = $('#map-labels');
    if (!state.showLabels) { layer.innerHTML = ''; return; }
    layer.innerHTML = DB.districts.map((d) => {
      if (state.province !== 'all' && d.province !== state.province) return '';
      if (state.legendBand && !bandMatches(d)) return '';
      const p = $('#map-paths').querySelector(`path[data-id="${d.id}"]`);
      const c = p && pathCenter(p);
      if (!c) return '';
      return `<text x="${c.x.toFixed(1)}" y="${c.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${esc(d.name.replace(' East', ' E').replace(' West', ' W'))}</text>`;
    }).join('');
  }

  function renderMap() {
    const g = $('#map-paths');
    if (!g.children.length) return;
    DB.districts.forEach((d) => {
      const p = g.querySelector(`path[data-id="${d.id}"]`);
      if (!p) return;
      let fill;
      if (state.mapMode === 'temp') fill = tempColor(mapTemp(d));
      else if (state.mapMode === 'rain') fill = rainColor(d.climate.totalP);
      else fill = koppenColor(d.climate.koppen);
      p.setAttribute('fill', fill);
      p.classList.toggle('selected', d.id === state.selectedId);
      p.classList.toggle('dimmed', state.province !== 'all' && d.province !== state.province);
      p.classList.toggle('band-dim', !bandMatches(d));
    });

    // HQ dots + animated selected marker
    const hq = $('#map-hq');
    hq.innerHTML = '';
    const sel = byId(state.selectedId);
    if (state.showHQ) {
      const dots = [];
      DB.districts.forEach((d) => {
        if (state.province !== 'all' && d.province !== state.province) return;
        if (!bandMatches(d)) return;
        const p = g.querySelector(`path[data-id="${d.id}"]`);
        const c = p && pathCenter(p);
        if (!c) return;
        dots.push(`<circle class="hq-dot" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${state.zoom.k > 2 ? 1.1 : 1.5}" />`);
      });
      hq.innerHTML = dots.join('');
    }
    if (sel) {
      const p = g.querySelector(`path[data-id="${sel.id}"]`);
      const c = p && pathCenter(p);
      if (c) {
        hq.innerHTML += `<circle class="hq-pulse" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4"/>
          <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.4" fill="#f43f5e" stroke="#fff" stroke-width="1.6"/>`;
      }
    }
    renderMapLabels();
    renderLegend();
  }

  function renderLegend() {
    const leg = $('#map-legend');
    const isBand = state.mapMode === 'temp' || state.mapMode === 'rain';
    const bands = state.mapMode === 'temp' ? TEMP_BANDS : state.mapMode === 'rain' ? RAIN_BANDS : KOPPEN_BANDS;
    const title = state.mapMode === 'temp'
      ? (state.live.size ? 'Current temperature (°C)' : 'Monthly normal temperature (°C) · live unavailable')
      : state.mapMode === 'rain' ? 'Annual normal rainfall (mm/year, 2001–2025)'
      : 'Simplified Köppen climate zone';
    const activeHint = state.legendBand ? '<span class="legend-hint">Click highlighted band to clear</span>' : '<span class="legend-hint">Click a colour to filter</span>';

    if (isBand) {
      leg.innerHTML = `<div class="legend-title"><span>${title}</span>${activeHint}</div>
        <div class="legend-bar">` + bands.map((b, i) => {
          const key = `${state.mapMode}:${i}`;
          return `<button type="button" class="legend-band ${state.legendBand === key ? 'active' : ''}" data-band="${key}"
            style="background:${b.color}" title="${b.label}" aria-label="Highlight ${b.label}"></button>`;
        }).join('') + '</div>' +
        '<div class="legend-scale">' + [bands[0].label, ...bands.slice(1, -1).map((b) => b.label), bands[bands.length - 1].label].map((l) => `<span>${l}</span>`).join('') + '</div>';
    } else {
      leg.innerHTML = `<div class="legend-title"><span>${title}</span>${activeHint}</div>
        <div class="legend-items">` + bands.map((b) => {
          const key = `koppen:${b.code}`;
          return `<button type="button" class="legend-item ${state.legendBand === key ? 'active' : ''}" data-band="${key}">
            <i class="legend-swatch" style="background:${b.color}"></i>${esc(b.label)}</button>`;
        }).join('') + '</div>';
    }
  }

  function selectDistrict(id, focusMap = false) {
    if (!byId(id)) return;
    state.selectedId = id;
    if (focusMap) focusOnDistrict(id, 3);
    renderMap();
    renderDetail();
    renderDatabase();
    if (state.tab !== 'dashboard') switchTab('dashboard');
    if (!focusMap) $('#detail-panel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderProvinceLive() {
    const el = $('#province-live-grid');
    el.innerHTML = DB.provinces.map((prov) => {
      const ds = DB.districts.filter((d) => d.province === prov.name);
      const cs = ds.map((d) => currentOf(d.id)).filter(Boolean);
      const avgT = cs.length ? cs.reduce((a, c) => a + c.temperature_2m, 0) / cs.length : null;
      const rain = cs.length ? cs.reduce((a, c) => a + c.precipitation, 0) : null;
      return `<div class="prov-live">
        <div class="prov-live-name">${esc(prov.name)}</div>
        <div class="prov-live-ne" lang="ne">${esc(prov.nameNe)} · ${ds.length} districts</div>
        <div class="prov-live-temp" style="color:${tempColor(avgT)}">${fmt(avgT)} °C</div>
        <div class="prov-live-sub">${rain === null ? 'Live data pending' : rain > 0 ? `${fmt(rain)} mm precipitation now` : 'Dry right now'}</div>
      </div>`;
    }).join('');
  }

  /* ---------- District detail ---------- */
  function renderDetail() {
    const d = byId(state.selectedId);
    if (!d) return;
    const c = currentOf(d.id);
    const wi = c ? weatherInfo(c.weather_code, c.is_day) : null;
    const p = nptParts();
    const monthIdx = Math.max(0, Math.min(11, parseInt(p.month, 10) - 1));
    const normal = d.climate.t[monthIdx];
    const anomaly = c ? r1(c.temperature_2m - normal) : null;

    let html = `<div class="card detail-hero">
      <div class="hero-top">
        <div>
          <div class="hero-name">${esc(d.name)}</div>
          <div class="hero-name-ne" lang="ne">${esc(d.nameNe)} जिल्ला</div>
          <div class="hero-tags">
            <span class="tag red">${esc(d.province)}</span>
            <span class="tag">${esc(d.climate.koppen)} · ${esc(d.climate.koppenLabel)}</span>
            <span class="tag">${d.id}</span>
          </div>
        </div>
      </div>
      <div class="hero-weather">
        ${wi ? `<div class="hero-icon">${wi.icon}</div>` : ''}
        <div>
          <div class="hero-temp">${c ? fmt(c.temperature_2m) : '—'}<span style="font-size:1.4rem;font-weight:500">°C</span></div>
          <div class="hero-cond">${wi ? esc(wi.label) : 'Fetching current conditions…'}</div>
          ${c ? `<div class="hero-feels">Feels like ${fmt(c.apparent_temperature)} °C · ${esc(d.lat.toFixed(3))}°N, ${esc(d.lon.toFixed(3))}°E</div>` : ''}
        </div>
        ${c ? `<div class="hero-anomaly">
          <span>${MONTHS[monthIdx]} normal: ${fmt(normal)} °C</span>
          <strong style="color:${anomaly > 0 ? '#fca5a5' : anomaly < 0 ? '#93c5fd' : '#fff'}">${anomaly > 0 ? '+' : ''}${fmt(anomaly)} °C vs normal</strong>
        </div>` : ''}
      </div>
      ${c ? `<div class="metric-grid">
        <div class="metric"><div class="metric-label">Humidity</div><div class="metric-value">${Math.round(c.relative_humidity_2m)}%</div></div>
        <div class="metric"><div class="metric-label">Wind</div><div class="metric-value">${fmt(c.wind_speed_10m)} <span style="font-size:.74rem;font-weight:600">km/h</span></div><div class="metric-sub">${compass(c.wind_direction_10m)} ${Math.round(c.wind_direction_10m)}°</div></div>
        <div class="metric"><div class="metric-label">Precipitation</div><div class="metric-value">${fmt(c.precipitation)} <span style="font-size:.74rem;font-weight:600">mm</span></div></div>
        <div class="metric"><div class="metric-label">Cloud cover</div><div class="metric-value">${Math.round(c.cloud_cover)}%</div></div>
        <div class="metric"><div class="metric-label">Pressure (MSL)</div><div class="metric-value">${Math.round(c.pressure_msl)} <span style="font-size:.74rem;font-weight:600">hPa</span></div></div>
        <div class="metric"><div class="metric-label">UV index</div><div class="metric-value">${fmt(c.uv_index)}</div></div>
      </div>
      <p class="obs-line">Observed ${esc(c.time.replace('T', ' '))} NPT · Source: Open-Meteo · Grid elevation ${d.elev} m (MERRA-2, approximate)</p>` : ''}
    </div>`;

    // 7-day forecast
    const liveEntry = state.live.get(d.id);
    if (liveEntry && liveEntry.daily && liveEntry.daily.time) {
      const fc = liveEntry.daily;
      html += `<div class="card">
        <div class="card-head"><div><h2>7-day forecast — ${esc(d.name)}</h2><p class="card-desc">District headquarters, Nepal Time</p></div></div>
        <div class="forecast-row">` + fc.time.map((day, i) => {
          const dt = new Date(day + 'T12:00:00Z');
          const lbl = i === 0 ? 'Today' : new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(dt);
          const fi = weatherInfo(fc.weather_code[i], 1);
          const pop = fc.precipitation_probability_max ? fc.precipitation_probability_max[i] : null;
          return `<div class="forecast-day">
            <div class="forecast-name">${lbl}</div>
            <div class="forecast-icon">${fi.icon}</div>
            <div class="forecast-hi">${fmt(fc.temperature_2m_max[i], 0)}°</div>
            <div class="forecast-lo">${fmt(fc.temperature_2m_min[i], 0)}°</div>
            <div class="forecast-rain">${pop !== null ? '💧 ' + Math.round(pop) + '%' : ''}</div>
          </div>`;
        }).join('') + '</div></div>';
    }

    // Climate normals card
    const opts = DB.districts.map((x) => `<option value="${x.id}" ${x.id === state.compareId ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
    const series = [{ name: d.name, t: d.climate.t, p: d.climate.p, color: '#c81e3a' }];
    let legendExtra = '';
    if (state.compareId && state.compareId !== d.id) {
      const cd = byId(state.compareId);
      if (cd) {
        series.push({ name: cd.name, t: cd.climate.t, p: null, color: '#1d4ed8' });
        legendExtra = `<span class="chart-key"><i class="line" style="background:#1d4ed8"></i>${esc(cd.name)} temperature</span>`;
      }
    }

    html += `<div class="card">
      <div class="card-head"><div><h2>Climate normals — ${esc(d.name)}</h2><p class="card-desc">Monthly average temperature &amp; rainfall, ${esc(d.climate.period)}</p></div></div>
      <div class="compare-controls">
        <label for="compare-select">Compare temperature with:</label>
        <select id="compare-select" class="input select"><option value="">No comparison</option>${opts}</select>
      </div>
      <div class="chart-wrap">${climateChartHTML(series)}</div>
      <div class="chart-legend">
        <span class="chart-key"><i style="background:#38bdf8"></i>Monthly rainfall (mm)</span>
        <span class="chart-key"><i class="line" style="background:#c81e3a"></i>${esc(d.name)} temperature (°C)</span>
        ${legendExtra}
      </div>
      <div class="climate-stats">
        <div class="stat-box"><div class="stat-label">Annual mean temp</div><div class="stat-val">${fmt(d.climate.meanT)} °C</div><div class="stat-sub">Warmest: ${d.climate.warmest} · Coolest: ${d.climate.coolest}</div></div>
        <div class="stat-box"><div class="stat-label">Annual rainfall</div><div class="stat-val">${d.climate.totalP.toLocaleString()} mm</div><div class="stat-sub">Wettest: ${d.climate.wettest} · Driest: ${d.climate.driest}</div></div>
        <div class="stat-box"><div class="stat-label">Climate zone</div><div class="stat-val">${esc(d.climate.koppen)}</div><div class="stat-sub">${esc(d.climate.koppenLabel)}</div></div>
        <div class="stat-box"><div class="stat-label">Admin details</div><div class="stat-val">${d.postal || '—'}</div><div class="stat-sub">Postal · ${d.localUnits || '—'} local units</div></div>
      </div>
      <p class="note-box">Climate normals are 25-year gridded reanalysis values (NASA POWER / MERRA-2, ~0.5°) sampled at district headquarters. Mountain terrain creates large local variations; these are regional estimates, not official DHM station records.</p>
    </div>`;

    $('#detail-panel').innerHTML = html;
    const cmp = $('#compare-select');
    if (cmp) cmp.addEventListener('change', () => { state.compareId = cmp.value; renderDetail(); });
  }

  /* ---------- Climate chart (SVG) ---------- */
  function climateChartHTML(series) {
    const W = 640, H = 250;
    const pad = { l: 42, r: 44, t: 18, b: 32 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const allT = series.flatMap((s) => s.t);
    const allP = series.flatMap((s) => s.p || []);
    let minT = Math.floor(Math.min(...allT) / 5) * 5 - 2;
    let maxT = Math.ceil(Math.max(...allT) / 5) * 5 + 2;
    if (minT > 0) minT = Math.min(0, minT);
    const maxP = Math.max(100, Math.ceil(Math.max(...allP) / 100) * 100);
    const x = (i) => pad.l + (i + 0.5) * (iw / 12);
    const yT = (v) => pad.t + ih - ((v - minT) / (maxT - minT)) * ih;
    const yP = (v) => pad.t + ih - (v / maxP) * ih;

    let out = `<svg class="climate-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly climate chart">`;
    // horizontal grid + axes
    for (let k = 0; k <= 4; k++) {
      const valT = minT + (maxT - minT) * (k / 4);
      const y = yT(valT);
      out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="${k === 0 ? '' : '3 3'}"/>`;
      out += `<text x="${pad.l - 7}" y="${y + 4}" text-anchor="end" font-size="10" fill="#64748b">${Math.round(valT)}°</text>`;
      out += `<text x="${W - pad.r + 7}" y="${y + 4}" font-size="10" fill="#0284c7">${Math.round(maxP * k / 4)}</text>`;
    }
    // rainfall bars (first series only)
    const rainSeries = series.find((s) => s.p);
    if (rainSeries) {
      const bw = iw / 12 * 0.52;
      rainSeries.p.forEach((v, i) => {
        const y = yP(v), h = pad.t + ih - y;
        out += `<rect x="${x(i) - bw / 2}" y="${y}" width="${bw}" height="${Math.max(0, h)}" rx="3" fill="#7dd3fc" opacity=".85"><title>${MONTHS[i]} rainfall: ${v} mm</title></rect>`;
      });
    }
    // temperature lines
    series.forEach((s) => {
      const pts = s.t.map((v, i) => `${x(i)},${yT(v)}`).join(' ');
      out += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
      s.t.forEach((v, i) => {
        out += `<circle cx="${x(i)}" cy="${yT(v)}" r="3.4" fill="#fff" stroke="${s.color}" stroke-width="2"><title>${s.name} · ${MONTHS[i]}: ${v} °C</title></circle>`;
      });
    });
    MONTHS.forEach((m, i) => {
      out += `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#64748b">${m}</text>`;
    });
    out += '<text x="6" y="12" font-size="9.5" fill="#64748b">°C</text><text x="' + (W - 16) + '" y="12" font-size="9.5" fill="#0284c7">mm</text></svg>';
    return out;
  }

  /* ---------- Directory table ---------- */
  function directoryRows() {
    const q = state.dirSearch.trim().toLowerCase();
    let rows = DB.districts.filter((d) => {
      if (state.dirProvince !== 'all' && d.province !== state.dirProvince) return false;
      if (!q) return true;
      return d.name.toLowerCase().includes(q) || d.nameNe.includes(q) || d.province.toLowerCase().includes(q) || d.id.toLowerCase().includes(q);
    }).map((d) => {
      const c = currentOf(d.id);
      return {
        d,
        liveT: c ? c.temperature_2m : null,
        humidity: c ? c.relative_humidity_2m : null,
        wind: c ? c.wind_speed_10m : null,
        meanT: d.climate.meanT,
        totalP: d.climate.totalP,
        koppen: d.climate.koppen
      };
    });
    const key = state.dirSort, dir = state.dirOrder === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      const av = key === 'name' ? a.d.name : key === 'province' ? a.d.province : a[key];
      const bv = key === 'name' ? b.d.name : key === 'province' ? b.d.province : b[key];
      if (av === bv || av === null || bv === null) return (av === null ? 1 : 0) - (bv === null ? 1 : 0);
      return typeof av === 'string' ? av.localeCompare(bv) * dir : (av - bv) * dir;
    });
    return rows;
  }

  function renderDirectory() {
    const rows = directoryRows();
    $('#directory-body').innerHTML = rows.map((r) => {
      const d = r.d, c = currentOf(d.id), wi = c ? weatherInfo(c.weather_code, c.is_day) : null;
      return `<tr data-id="${d.id}">
        <td class="district-cell">${esc(d.name)}<span class="district-ne" lang="ne">${esc(d.nameNe)}</span></td>
        <td>${esc(d.province)}</td>
        <td class="num">${r.liveT !== null ? `<span class="temp-pill" style="background:${tempColor(r.liveT)}">${fmt(r.liveT)}°</span>` : '—'}</td>
        <td>${wi ? `<span class="cond-cell">${wi.icon}<span>${esc(wi.label)}</span></span>` : '—'}</td>
        <td class="num">${r.humidity !== null ? Math.round(r.humidity) + '%' : '—'}</td>
        <td class="num">${r.wind !== null ? fmt(r.wind) : '—'}</td>
        <td class="num">${fmt(r.meanT)}</td>
        <td class="num">${r.totalP.toLocaleString()}</td>
        <td><span class="tag" style="background:${koppenColor(r.koppen)};color:#fff;border:0">${esc(r.koppen)}</span></td>
      </tr>`;
    }).join('');
    $('#directory-count').textContent = `Showing ${rows.length} of ${DB.districts.length} districts · Live weather via Open-Meteo; normals via NASA POWER (2001–2025).`;
    document.querySelectorAll('#directory-table th.sortable').forEach((th) => {
      const k = th.dataset.sort;
      th.querySelector('.sort-ind').textContent = k === state.dirSort ? (state.dirOrder === 'asc' ? '▲' : '▼') : '';
    });
  }

  function initDirectory() {
    $('#dir-province').innerHTML = '<option value="all">All provinces</option>' + DB.provinces.map((p) => `<option value="${esc(p.name)}">${esc(p.name)}</option>`).join('');
    $('#dir-search').addEventListener('input', (e) => { state.dirSearch = e.target.value; renderDirectory(); });
    $('#dir-province').addEventListener('change', (e) => { state.dirProvince = e.target.value; renderDirectory(); });
    document.querySelectorAll('#directory-table th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const k = th.dataset.sort;
        if (state.dirSort === k) state.dirOrder = state.dirOrder === 'asc' ? 'desc' : 'asc';
        else { state.dirSort = k; state.dirOrder = 'asc'; }
        renderDirectory();
      });
    });
    $('#directory-body').addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-id]');
      if (tr) selectDistrict(tr.dataset.id, true);
    });
    $('#export-csv').addEventListener('click', () => {
      const header = ['ID','District','District (Nepali)','Province','Lat','Lon','Grid elev (m)','Live temp (C)','Condition','Humidity (%)','Wind (km/h)','Normal mean T (C)','Annual rain (mm)','Koppen'];
      const lines = [header.join(',')];
      directoryRows().forEach((r) => {
        const d = r.d, c = currentOf(d.id), wi = c ? weatherInfo(c.weather_code, c.is_day).label : '';
        const cells = [d.id, d.name, d.nameNe, d.province, d.lat, d.lon, d.elev,
          r.liveT, wi, r.humidity, r.wind, r.meanT, r.totalP, r.koppen];
        lines.push(cells.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(','));
      });
      const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'nepal-district-weather.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    });
  }

  /* ---------- Climate Atlas ---------- */
  function renderAtlas() {
    const t = MONTHS.map((_, i) => r1(DB.districts.reduce((a, d) => a + d.climate.t[i], 0) / DB.districts.length));
    const p = MONTHS.map((_, i) => r1(DB.districts.reduce((a, d) => a + d.climate.p[i], 0) / DB.districts.length));
    $('#national-chart').innerHTML = `<div class="chart-wrap">${climateChartHTML([{ name: 'National average', t, p, color: '#c81e3a' }])}</div>
      <div class="chart-legend"><span class="chart-key"><i style="background:#7dd3fc"></i>National average monthly rainfall (mm)</span><span class="chart-key"><i class="line" style="background:#c81e3a"></i>National average temperature (°C)</span></div>`;

    const provStats = DB.provinces.map((pr) => {
      const ds = DB.districts.filter((d) => d.province === pr.name);
      const avgT = r1(ds.reduce((a, d) => a + d.climate.meanT, 0) / ds.length);
      const avgP = Math.round(ds.reduce((a, d) => a + d.climate.totalP, 0) / ds.length);
      return { pr, ds, avgT, avgP };
    });
    const barList = (title, items, max, color, suffix) => `<div class="legend-title" style="margin-top:10px">${title}</div>` +
      items.map((s) => `<div class="atlas-bar-row">
        <span class="atlas-bar-label">${esc(s.pr.name)}</span>
        <span class="atlas-bar-track"><span class="atlas-bar-fill" style="width:${(s[color.key] / max * 100).toFixed(1)}%;background:${color.fill}"></span></span>
        <span class="atlas-bar-val">${color.fmt(s[color.key])}${suffix}</span>
      </div>`).join('');
    $('#province-chart').innerHTML =
      barList('Mean annual temperature (°C)', provStats, 26, { key: 'avgT', fill: 'linear-gradient(90deg,#fbbf24,#ef4444)', fmt: (v) => fmt(v) }, '°') +
      barList('Mean annual rainfall (mm/year)', provStats, 2000, { key: 'avgP', fill: 'linear-gradient(90deg,#7dd3fc,#2563eb)', fmt: (v) => v.toLocaleString() }, '');

    $('#atlas-body').innerHTML = provStats.map((s) => {
      const wet = s.ds.reduce((a, b) => (b.climate.totalP > a.climate.totalP ? b : a));
      const cold = s.ds.reduce((a, b) => (b.climate.meanT < a.climate.meanT ? b : a));
      const zones = {};
      s.ds.forEach((d) => { const k = d.climate.koppen.slice(0, 2); zones[k] = (zones[k] || 0) + 1; });
      const dom = Object.entries(zones).sort((a, b) => b[1] - a[1])[0][0];
      return `<tr>
        <td class="district-cell">${esc(s.pr.name)} <span class="district-ne" lang="ne">${esc(s.pr.nameNe)}</span></td>
        <td class="num">${s.ds.length}</td>
        <td class="num">${fmt(s.avgT)} °C</td>
        <td class="num">${s.avgP.toLocaleString()} mm</td>
        <td>${esc(wet.name)} (${wet.climate.totalP.toLocaleString()} mm)</td>
        <td>${esc(cold.name)} (${fmt(cold.climate.meanT)} °C)</td>
        <td><span class="tag" style="background:${koppenColor(dom)};color:#fff;border:0">${dom}</span></td>
      </tr>`;
    }).join('');
  }

  /* ---------- Database tab ---------- */
  function initDatabase() {
    const m = DB.meta;
    const fields = [
      ['Districts', m.districts], ['Provinces', m.provinces], ['Climate period', m.climatePeriod],
      ['Climate source', m.climateSource], ['Live weather', m.liveWeatherSource],
      ['Administrative source', m.adminSource], ['Coordinates', m.coordinates],
      ['Elevation note', m.elevationNote], ['Database generated', m.generated]
    ];
    $('#db-meta').innerHTML = fields.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    $('#db-record-select').innerHTML = DB.districts.map((d) => `<option value="${d.id}" ${d.id === state.selectedId ? 'selected' : ''}>${esc(d.name)} (${d.id})</option>`).join('');
    $('#db-record-select').addEventListener('change', (e) => {
      selectDistrict(e.target.value, true);
    });
    renderDatabase();
  }
  function renderDatabase() {
    const d = byId(state.selectedId);
    if (d) $('#db-record').textContent = JSON.stringify(d, null, 2);
    const sel = $('#db-record-select');
    if (sel) sel.value = state.selectedId;
  }

  /* ---------- Tabs & clock ---------- */
  function switchTab(name) {
    state.tab = name;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('.tab-panel').forEach((s) => s.classList.toggle('active', s.id === 'tab-' + name));
    if (name === 'dashboard') renderMap();
  }
  function initTabs() {
    document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));
  }
  function startClock() {
    const tick = () => {
      const p = nptParts();
      $('#npt-time').textContent = `${p.hour}:${p.minute}:${p.second}`.replace(/^(\d):/, '0$1');
      $('#npt-date').textContent = nptDateStr();
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- Boot ---------- */
  function init() {
    if (!DB || !MAP) {
      showAlert('Database files could not be loaded. Make sure data/nepal-districts.js and data/nepal-map.js exist.');
      return;
    }
    startClock();
    initTabs();
    initMap();
    initDirectory();
    initDatabase();
    loadCache();
    renderAll();
    $('#refresh-btn').addEventListener('click', () => fetchLive(true));
    fetchLive(true);
    setInterval(() => fetchLive(false), REFRESH_MS);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
