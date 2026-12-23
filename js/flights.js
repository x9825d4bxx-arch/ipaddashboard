/* Flight tracker page: live ADS-B traffic within ~30 miles of a home airport (JFK or HKG). */
(function () {
  'use strict';

  let JFK = { lat: 0, lon: 0 }; // centre of the current home airport (set from SITE below)
  const RADIUS_MI = 30;
  const RADIUS_NM = 26; // 30 statute miles
  const REFRESH_MS = 15000;
  const ARR = '#F5B544', DEP = '#4FD1E8', FLY = '#C9D3E0', GND = '#9C8CF0', OTHER = '#5B6678';

  // Free ADS-B feeds that allow browser (CORS) requests. Tried in order; the
  // first one that works is remembered.
  // Browsers can only read feeds that send CORS headers. adsb.lol does not, so it is reached
  // through a tiny proxy (see proxy/worker.js) whose URL is set in js/config.js.
  const CFG = window.DESK_CONFIG || {};
  const PROXY = (new URLSearchParams(location.search).get('proxy') || localStorage.getItem('desk.proxy') || CFG.adsbProxy || '').replace(/\/+$/, '');
  if (new URLSearchParams(location.search).get('proxy')) localStorage.setItem('desk.proxy', PROXY);
  const SOURCES = [];
  if (PROXY) SOURCES.push({ name: 'adsb.lol', url: () => `${PROXY}/v2/point/${JFK.lat}/${JFK.lon}/${RADIUS_NM + 2}`, parse: parseReadsb });
  SOURCES.push({ name: 'adsb.lol', url: () => `https://api.adsb.lol/v2/point/${JFK.lat}/${JFK.lon}/${RADIUS_NM + 2}`, parse: parseReadsb });

  // Extra feeds merged in on top of the main one, per home airport (adsb.lol is thin around Hong Kong).
  // Both go through the proxy. OpenSky's free tier is a few hundred requests a day, so it is polled slowly.
  const EXTRA = {
    HKG: [
      { name: 'adsb.fi', every: REFRESH_MS, url: () => `${PROXY}/fi/v2/lat/${JFK.lat}/lon/${JFK.lon}/dist/${RADIUS_NM + 2}`, parse: parseReadsb },
      { name: 'OpenSky', every: 240000, keep: 300000, url: () => `${PROXY}/opensky/states/all?lamin=${(JFK.lat - 0.45).toFixed(2)}&lomin=${(JFK.lon - 0.5).toFixed(2)}&lamax=${(JFK.lat + 0.45).toFixed(2)}&lomax=${(JFK.lon + 0.5).toFixed(2)}`, parse: parseOpenSky }
    ]
  };
  const extraState = {}; // name -> { at, list }

  // Home airports the page can centre on. `airports` are the fields nearby, used to tell which field a plane is using.
  const SITES = {
    JFK: {
      code: 'JFK', icao: 'KJFK', city: 'New York', tz: 'America/New_York', lat: 40.6413, lon: -73.7781, labels: ['JFK', 'LGA', 'EWR'],
      airports: {
        JFK: { lat: 40.6413, lon: -73.7781 }, LGA: { lat: 40.7769, lon: -73.8740 }, EWR: { lat: 40.6895, lon: -74.1745 },
        TEB: { lat: 40.8501, lon: -74.0608 }, ISP: { lat: 40.7952, lon: -73.1002 }, HPN: { lat: 41.0670, lon: -73.7076 }, FRG: { lat: 40.7288, lon: -73.4134 }
      }
    },
    HKG: {
      code: 'HKG', icao: 'VHHH', city: 'Hong Kong', tz: 'Asia/Hong_Kong', lat: 22.3080, lon: 113.9185, labels: ['HKG', 'MFM', 'SZX', 'ZUH'],
      airports: {
        HKG: { lat: 22.3080, lon: 113.9185 }, MFM: { lat: 22.1496, lon: 113.5915 }, SZX: { lat: 22.6393, lon: 113.8107 },
        ZUH: { lat: 22.0064, lon: 113.3760 }, CAN: { lat: 23.3924, lon: 113.2988 }
      }
    }
  };
  let SITE = SITES[localStorage.getItem('desk.site')] || SITES.JFK;
  let AIRPORTS = SITE.airports;
  JFK = { lat: SITE.lat, lon: SITE.lon };

  const ROUTE_KEY = 'desk.routes.v1';
  const ROUTE_TTL = 12 * 3600 * 1000;

  let map = null, inited = false, active = false;
  let srcIndex = 0;
  let pollTimer = null, rafId = 0, lastOk = 0, lastFrameTrail = 0;
  let filter = 'all', selected = null, lastInteract = 0;
  // follow mode
  let follow = null; // { hex, pausedUntil, hist: [[lat,lon]], histLine, projLine, endMarkers, traceAt }
  let lastFollowPan = 0;
  // A follow survives app reloads (updates, the nightly refresh): resumed once the plane shows up again.
  let pendingFollow = (() => { try { const f = JSON.parse(localStorage.getItem('desk.follow')); return f && f.site === (localStorage.getItem('desk.site') || 'JFK') && Date.now() - f.at < 6 * 3600e3 ? f.hex : null; } catch (e) { return null; } })();
  const planes = new Map(); // hex -> state
  let routes = loadRoutes();
  const routeQueue = new Set();
  let routeBusy = false;

  const $ = (id) => document.getElementById(id);

  // ---------- geo helpers ----------
  const R2D = 180 / Math.PI, D2R = Math.PI / 180;
  function distNm(a, b) {
    const dLat = (b.lat - a.lat) * D2R, dLon = (b.lon - a.lon) * D2R;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLon / 2) ** 2;
    return 3440.065 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  function bearing(a, b) {
    const y = Math.sin((b.lon - a.lon) * D2R) * Math.cos(b.lat * D2R);
    const x = Math.cos(a.lat * D2R) * Math.sin(b.lat * D2R) - Math.sin(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.cos((b.lon - a.lon) * D2R);
    return (Math.atan2(y, x) * R2D + 360) % 360;
  }
  function angDiff(a, b) { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d; }
  function project(lat, lon, trk, nm) {
    return { lat: lat + (nm * Math.cos(trk * D2R)) / 60, lon: lon + (nm * Math.sin(trk * D2R)) / (60 * Math.cos(lat * D2R)) };
  }

  // ---------- parsing ----------
  function parseReadsb(j) {
    const now = Date.now();
    return (j.ac || j.aircraft || []).filter((a) => a.lat != null && a.lon != null).map((a) => ({
      hex: a.hex,
      callsign: (a.flight || '').trim(),
      lat: a.lat, lon: a.lon,
      alt: a.alt_baro === 'ground' ? 0 : (typeof a.alt_baro === 'number' ? a.alt_baro : (a.alt_geom || 0)),
      ground: a.alt_baro === 'ground',
      gs: a.gs || 0,
      track: a.track != null ? a.track : (a.true_heading != null ? a.true_heading : 0),
      rate: a.baro_rate != null ? a.baro_rate : (a.geom_rate || 0),
      type: a.t || '', reg: a.r || '', desc: a.desc || '',
      t: now - (a.seen_pos || 0) * 1000
    }));
  }
  function parseOpenSky(j) {
    return (j.states || []).filter((s) => s[5] != null && s[6] != null).map((s) => ({
      hex: s[0], callsign: (s[1] || '').trim(), lat: s[6], lon: s[5],
      alt: s[8] ? 0 : Math.round((s[7] || s[13] || 0) * 3.28084), ground: !!s[8],
      gs: (s[9] || 0) * 1.94384, track: s[10] || 0, rate: (s[11] || 0) * 196.85,
      type: '', reg: '', desc: '', t: (s[3] || s[4]) * 1000
    }));
  }

  // ---------- routes (origin/destination) ----------
  function loadRoutes() { try { return JSON.parse(localStorage.getItem(ROUTE_KEY)) || {}; } catch (e) { return {}; } }
  function saveRoutes() {
    const now = Date.now();
    Object.keys(routes).forEach((k) => { if (now - routes[k].ts > ROUTE_TTL) delete routes[k]; });
    try { localStorage.setItem(ROUTE_KEY, JSON.stringify(routes)); } catch (e) { routes = {}; }
  }
  function routeFor(cs) { const r = routes[cs]; return r && Date.now() - r.ts < ROUTE_TTL ? r : null; }

  async function lookupRoutes() {
    if (routeBusy || !routeQueue.size) return;
    routeBusy = true;
    const batch = [...routeQueue].slice(0, 10);
    batch.forEach((cs) => routeQueue.delete(cs));
    // adsbdb per-callsign lookup (sends CORS headers, no key)
    {
      for (const cs of batch) {
        try {
          const res = await fetch('https://api.adsbdb.com/v0/callsign/' + encodeURIComponent(cs));
          const j = await res.json();
          const fr = j && j.response && j.response.flightroute;
          if (fr && fr.origin && fr.destination) {
            routes[cs] = { ts: Date.now(), alIata: fr.airline && fr.airline.iata, from: fr.origin.iata_code || fr.origin.icao_code, fromCity: fr.origin.municipality || '', to: fr.destination.iata_code || fr.destination.icao_code, toCity: fr.destination.municipality || '', airline: fr.airline && fr.airline.name, fromLat: fr.origin.latitude, fromLon: fr.origin.longitude, toLat: fr.destination.latitude, toLon: fr.destination.longitude };
          } else routes[cs] = { ts: Date.now(), none: true, alIata: fr && fr.airline && fr.airline.iata, airline: fr && fr.airline && fr.airline.name };
        } catch (e) { routes[cs] = { ts: Date.now() - ROUTE_TTL + 15 * 60 * 1000, none: true }; }
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    saveRoutes();
    routeBusy = false;
    classifyAll();
    renderList();
    renderDetail();
    if (routeQueue.size) setTimeout(lookupRoutes, 1500);
  }

  // ---------- classification ----------
  // Guess if a plane is arriving at / departing from JFK from its geometry.
  function heuristic(p) {
    if (p.ground) return null;
    let best = null;
    for (const code in AIRPORTS) {
      const A = AIRPORTS[code];
      const d = distNm(p, A);
      if (d > 40) continue;
      const toA = bearing(p, A);
      const dTo = angDiff(p.track, toA);
      const dFrom = angDiff(p.track, (toA + 180) % 360);
      if (p.alt < 330 * d + 3500 && p.alt < 14000 && p.rate <= 400 && dTo < (d < 5 ? 70 : 45)) {
        const s = dTo + d * 1.5 - (p.rate < -300 ? 10 : 0);
        if (!best || s < best.s) best = { code, kind: 'arr', s };
      }
      if (p.alt < 450 * d + 3000 && p.alt < 16000 && p.rate >= -200 && dFrom < 55) {
        const s = dFrom + d * 1.5 - (p.rate > 500 ? 10 : 0);
        if (!best || s < best.s) best = { code, kind: 'dep', s };
      }
    }
    return best;
  }
  function isJFK(code) { return code === SITE.code || code === SITE.icao; }
  function classify(p) {
    const r = p.callsign ? routeFor(p.callsign) : null;
    p.route = r && !r.none ? r : null;
    if (p.route) {
      if (isJFK(p.route.to)) return 'arr';
      if (isJFK(p.route.from)) return 'dep';
    }
    const h = heuristic(p);
    if (h && h.code === SITE.code) {
      // strong geometric signal near JFK beats a route that says otherwise
      if (!p.route || distNm(p, JFK) < 8) return h.kind;
    }
    return 'other';
  }
  function classifyAll() { planes.forEach((p) => { p.kind = classify(p); }); }

  // ---------- fetching ----------
  async function poll() {
    let ok = false;
    const site = SITE.code;
    for (let i = 0; i < SOURCES.length && !ok; i++) {
      const src = SOURCES[(srcIndex + i) % SOURCES.length];
      try {
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), 10000);
        const res = await fetch(src.url(), { cache: 'no-store', signal: ctrl.signal });
        clearTimeout(to);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const list = src.parse(await res.json());
        const fhex = follow ? follow.hex : pendingFollow;
        if (fhex && PROXY && !list.some((a) => a.hex === fhex)) {
          try {
            const r2 = await fetch(`${PROXY}/v2/hex/${fhex}`, { cache: 'no-store' });
            if (r2.ok) list.push(...parseReadsb(await r2.json()));
          } catch (e) { /* keep last known */ }
        }
        const used = [src.name];
        if (PROXY && EXTRA[site]) {
          const extra = await fetchExtras(EXTRA[site]);
          extra.forEach(([name, l]) => { if (l.length) used.push(name); list.push(...l); });
        }
        if (site !== SITE.code) return; // home airport changed while this was loading
        ingest(mergeByHex(list));
        if (i) { srcIndex = (srcIndex + i) % SOURCES.length; }
        ok = true;
        lastOk = Date.now();
        $('f-src').textContent = SITE.city + ' · ' + used.join(' + ');
      } catch (e) { /* try next source */ }
    }
    updateLive();
  }

  async function fetchExtras(srcs) {
    const now = Date.now();
    return Promise.all(srcs.map(async (x) => {
      const st = extraState[x.name] || (extraState[x.name] = { at: 0, list: [] });
      if (now - st.at >= x.every - 1000 && !st.busy) {
        st.busy = true;
        try {
          const ctrl = new AbortController();
          const to = setTimeout(() => ctrl.abort(), 8000);
          const res = await fetch(x.url(), { cache: 'no-store', signal: ctrl.signal });
          clearTimeout(to);
          if (res.ok) { st.list = x.parse(await res.json()).map((a) => ({ ...a, keep: x.keep || 0 })); st.at = now; }
          else st.at = now - x.every + 60000; // back off a minute on errors / rate limits
        } catch (e) { st.at = now - x.every + 60000; }
        st.busy = false;
      }
      const keep = x.keep || x.every * 2;
      return [x.name, st.list.filter((a) => now - a.t < keep)];
    }));
  }

  // One entry per plane: the freshest position wins, missing details are filled from the others.
  function mergeByHex(list) {
    const by = new Map();
    list.forEach((a) => {
      if (!a.hex) return;
      const hex = a.hex.toLowerCase().replace(/^~/, '');
      const b = by.get(hex);
      if (!b) { by.set(hex, { ...a, hex }); return; }
      const fresh = a.t > b.t ? { ...a, hex } : b, other = fresh === b ? a : b;
      ['callsign', 'type', 'reg', 'desc'].forEach((k) => { if (!fresh[k] && other[k]) fresh[k] = other[k]; });
      fresh.keep = Math.min(a.keep || 0, b.keep || 0);
      by.set(hex, fresh);
    });
    return [...by.values()];
  }

  function ingest(list) {
    const now = Date.now();
    const seen = new Set();
    list.forEach((a) => {
      if (distNm(a, JFK) * 1.15078 > RADIUS_MI + 2 && !(follow && a.hex === follow.hex) && a.hex !== pendingFollow) return;
      seen.add(a.hex);
      let p = planes.get(a.hex);
      if (!p) {
        p = { ...a, trail: [], off: { lat: 0, lon: 0 }, offT: 0, disp: { lat: a.lat, lon: a.lon } };
        planes.set(a.hex, p);
      } else {
        // keep the drawn position continuous: remember the gap and fade it out
        const pred = predict(a, now);
        p.off = { lat: p.disp.lat - pred.lat, lon: p.disp.lon - pred.lon };
        p.offT = now;
        Object.assign(p, a);
      }
      p.lastSeen = now;
      p.trail.push([a.lat, a.lon]);
      if (p.trail.length > 24) p.trail.shift();
      if (p.callsign && !routeFor(p.callsign)) routeQueue.add(p.callsign);
      if (follow && a.hex === follow.hex) followAddPoint(a);
    });
    planes.forEach((p, hex) => { if (!seen.has(hex) && now - p.lastSeen > 45000) removePlane(hex); });
    planes.forEach((p, hex) => { if (seen.has(hex) && p.keep && now - p.t > p.keep) removePlane(hex); });
    classifyAll();
    if (pendingFollow && planes.has(pendingFollow) && map) { const h = pendingFollow; pendingFollow = null; startFollow(h); select(h); }
    renderList();
    renderDetail();
    lookupRoutes();
  }

  function predict(p, now) {
    if (p.ground || p.gs < 30) return { lat: p.lat, lon: p.lon };
    const dt = Math.min(Math.max((now - p.t) / 1000, 0), p.keep ? 300 : 30);
    return project(p.lat, p.lon, p.track, (p.gs * dt) / 3600);
  }

  // ---------- map ----------
  const PLANE_SVG = (fill, stroke) => `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 1.5l1.6 7.3 7.9 4.3v2.1l-7.9-2.6-.5 5.6 2.6 2v1.6L12 20.8l-3.7 1v-1.6l2.6-2-.5-5.6-7.9 2.6v-2.1l7.9-4.3z" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/></svg>`;

  // Minimal dark basemap: land, water, runways, main roads and town names only.
  // Vector tiles from OpenFreeMap (free, no key, fresh OpenStreetMap data, so HKG has all three runways).
  const MAP_STYLE = {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': '#18202D' } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#0A0F17' } },
      { id: 'roads', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]], paint: { 'line-color': '#222C3B', 'line-width': 1.2 } },
      { id: 'apron', type: 'fill', source: 'omt', 'source-layer': 'aeroway', filter: ['in', ['get', 'class'], ['literal', ['aerodrome', 'apron']]], paint: { 'fill-color': '#1C2534' } },
      { id: 'taxiway', type: 'line', source: 'omt', 'source-layer': 'aeroway', filter: ['==', ['get', 'class'], 'taxiway'], paint: { 'line-color': '#2A3547', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.5, 14, 2] } },
      { id: 'runway-area', type: 'fill', source: 'omt', 'source-layer': 'aeroway', filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['==', ['get', 'class'], 'runway']], paint: { 'fill-color': '#4A5870' } },
      { id: 'runway', type: 'line', source: 'omt', 'source-layer': 'aeroway', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'class'], 'runway']], paint: { 'line-color': '#4A5870', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 9, 1.5, 12, 4, 15, 24] } },
      { id: 'places', type: 'symbol', source: 'omt', 'source-layer': 'place', filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
        layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-letter-spacing': 0.05 },
        paint: { 'text-color': '#5D6B80', 'text-halo-color': '#0B1018', 'text-halo-width': 1 } }
    ]
  };
  function addBaseMap() {
    const attribution = '<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
    try {
      const c = document.createElement('canvas');
      if (!window.maplibregl || !L.maplibreGL || !(c.getContext('webgl2') || c.getContext('webgl'))) throw new Error('no WebGL');
      L.maplibreGL({ style: MAP_STYLE, attribution }).addTo(map);
    } catch (e) {
      // fallback: raster OpenStreetMap tiles, darkened
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, className: 'osm-dark', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    }
  }

  function initMap() {
    map = L.map('f-map', { zoomControl: false, attributionControl: true, zoomSnap: 0.25, inertia: true });
    addBaseMap();
    siteLayer = L.layerGroup().addTo(map);
    drawSite();
    recenter(false);
    map.on('movestart zoomstart', (e) => { if (e.hard !== false) lastInteract = Date.now(); });
    map.on('click', () => select(null));
    map.on('dragstart', () => { if (follow) follow.pausedUntil = Date.now() + 5000; });
    map.getContainer().addEventListener('touchstart', () => { lastInteract = Date.now(); }, { passive: true });
  }

  let siteLayer = null;
  function drawSite() {
    siteLayer.clearLayers();
    const C = SITE.code;
    // range rings
    [10, 20, 30].forEach((mi) => {
      L.circle([JFK.lat, JFK.lon], { radius: mi * 1609.34, color: '#2A3A52', weight: 1, dashArray: '3 6', fill: false, interactive: false }).addTo(siteLayer);
      const pt = project(JFK.lat, JFK.lon, 90, mi / 1.15078);
      L.marker([pt.lat, pt.lon], { interactive: false, icon: L.divIcon({ className: '', html: `<div class="ring-label">${mi} mi</div>`, iconSize: [40, 14], iconAnchor: [-4, 7] }) }).addTo(siteLayer);
    });
    // airport labels
    Object.entries(AIRPORTS).forEach(([code, a]) => {
      if (!SITE.labels.includes(code)) return;
      L.circleMarker([a.lat, a.lon], { radius: code === C ? 6 : 4, color: code === C ? '#E6ECF4' : '#6F7D92', weight: 2, fillColor: '#0B1018', fillOpacity: 1, interactive: false }).addTo(siteLayer);
      L.marker([a.lat, a.lon], { interactive: false, icon: L.divIcon({ className: '', html: `<div class="apt-label ${code === C ? '' : 'minor'}">${code}</div>`, iconSize: [40, 16], iconAnchor: [-10, 8] }) }).addTo(siteLayer);
    });
  }

  function recenter(animate) {
    const VIEW_NM = 10 / 1.15078; // default view: JFK in the middle, 10 miles out
    const ne = project(JFK.lat, JFK.lon, 45, VIEW_NM * Math.SQRT2);
    const sw = project(JFK.lat, JFK.lon, 225, VIEW_NM * Math.SQRT2);
    // fit a square around the 10 mi circle into the map pane
    map.fitBounds([[sw.lat, sw.lon], [ne.lat, ne.lon]], { animate: !!animate, padding: [10, 10] });
  }

  function ensureMarker(p) {
    if (p.marker) return;
    const icon = L.divIcon({ className: 'plane-hit', iconSize: [44, 44], iconAnchor: [22, 22], html: '<div class="plane" style="left:22px;top:22px"><div class="ico"></div><div class="tag"><b></b><span></span></div></div>' });
    p.marker = L.marker([p.lat, p.lon], { icon, keyboard: false, riseOnHover: true }).addTo(map);
    p.marker.on('click', (e) => { L.DomEvent.stopPropagation(e); select(p.hex); });
    p.line = L.polyline([], { color: OTHER, weight: 2, opacity: 0.55, interactive: false }).addTo(map);
    p.drawnKey = '';
  }
  function removePlane(hex) {
    const p = planes.get(hex);
    if (!p) return;
    if (follow && follow.hex === hex) return; // the followed plane stays until following is cancelled
    if (p.marker) map.removeLayer(p.marker);
    if (p.line) map.removeLayer(p.line);
    planes.delete(hex);
    if (selected === hex) select(null);
  }

  // All = every airborne flight in the area; Arrivals/Departures = JFK only.
  // Which kinds of plane are shown: set by the legend chips (and the All / in / out buttons).
  const CATS = ['arr', 'dep', 'fly', 'gnd'];
  let cats = new Set((() => { try { const v = JSON.parse(localStorage.getItem('desk.cats')); return Array.isArray(v) && v.length ? v : CATS; } catch (e) { return CATS; } })());
  function catOf(p) { return p.ground ? 'gnd' : p.kind === 'arr' ? 'arr' : p.kind === 'dep' ? 'dep' : 'fly'; }
  function shown(p) { return cats.has(catOf(p)); }
  function applyCats() {
    localStorage.setItem('desk.cats', JSON.stringify([...cats]));
    document.querySelectorAll('#page-flights .legend button').forEach((b) => b.setAttribute('aria-pressed', String(cats.has(b.dataset.cat))));
    filter = cats.size === 4 ? 'all' : cats.size === 1 && cats.has('arr') ? 'arr' : cats.size === 1 && cats.has('dep') ? 'dep' : 'custom';
    document.querySelectorAll('#page-flights .seg button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === filter)));
    planes.forEach((p) => { p.drawnKey = ''; });
    renderList();
  }
  function kindColor(p) { return p.ground ? GND : p.kind === 'arr' ? ARR : p.kind === 'dep' ? DEP : FLY; }

  function styleMarker(p) {
    const sel = p.hex === selected;
    const vis = shown(p) || sel || (follow && follow.hex === p.hex);
    const color = !vis ? OTHER : kindColor(p);
    const info = airlineInfo(p);
    const key = [vis, sel, color, p.ground, info.flight, p.type, altShort(p)].join('|');
    const el = p.marker.getElement();
    if (!el) return;
    const root = el.firstChild;
    if (p.drawnKey !== key) {
      p.drawnKey = key;
      el.style.display = vis ? '' : 'none';
      root.className = 'plane' + (vis ? '' : ' other') + (p.ground && !sel ? ' gnd' : '') + (sel ? ' sel' : '');
      root.style.color = color;
      root.querySelector('.ico').innerHTML = PLANE_SVG(sel ? '#FFFFFF' : color, sel ? color : 'rgba(0,0,0,.5)');
      root.querySelector('.tag b').textContent = info.flight;
      root.querySelector('.tag span').textContent = [p.type, altShort(p)].filter(Boolean).join(' · ');
      p.line.setStyle({ color, opacity: vis ? 0.6 : 0.25 });
      p.marker.setZIndexOffset(sel ? 1000 : vis ? 100 : 0);
    }
    root.querySelector('.ico').style.transform = `rotate(${Math.round(p.track)}deg)`;
  }

  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    if (!active) return;
    const now = Date.now();
    const doTrail = ts - lastFrameTrail > 250;
    if (doTrail) lastFrameTrail = ts;
    planes.forEach((p) => {
      ensureMarker(p);
      const pred = predict(p, now);
      const k = Math.max(0, 1 - (now - p.offT) / 1500);
      p.disp = { lat: pred.lat + p.off.lat * k, lon: pred.lon + p.off.lon * k };
      p.marker.setLatLng([p.disp.lat, p.disp.lon]);
      styleMarker(p);
      // trails only for the followed plane (drawn by follow mode)
      if (doTrail && p.line.getLatLngs().length) p.line.setLatLngs([]);
    });
    if (follow) {
      const fp = planes.get(follow.hex);
      if (fp && now > follow.pausedUntil && now - lastFollowPan > 60) {
        lastFollowPan = now;
        map.setView(followCenter(fp), map.getZoom(), { animate: false });
      }
      if (fp && follow.histLine && doTrail) follow.histLine.setLatLngs(follow.hist.concat([[fp.disp.lat, fp.disp.lon]]));
      if (fp && follow.projLine && doTrail) drawProjection(fp);
    } else if (lastInteract && now - lastInteract > 120000) { lastInteract = 0; recenter(true); }
  }

  // ---------- collapsible flight list ----------
  // Following a plane hides the list; when following stops it comes back, unless it was
  // already hidden before, or was toggled by hand while following.
  let panelAuto = false;
  function setPanel(collapsed, auto) {
    const page = $('page-flights');
    if (page.classList.contains('collapsed') === collapsed) return;
    page.classList.toggle('collapsed', collapsed);
    const t = $('f-toggle');
    t.setAttribute('aria-expanded', String(!collapsed));
    t.setAttribute('aria-label', collapsed ? 'Show flight list' : 'Hide flight list');
    panelAuto = !!auto && collapsed;
    localStorage.setItem('desk.panel', collapsed && !auto ? 'closed' : 'open');
    const settle = () => {
      if (!map) return;
      map.invalidateSize({ animate: false });
      const p = follow && planes.get(follow.hex);
      if (p) map.setView(followCenter(p), map.getZoom(), { animate: false });
    };
    let n = 0;
    const step = () => { settle(); if (++n < 20) requestAnimationFrame(step); }; // keep the map filling the space while it animates
    requestAnimationFrame(step);
    setTimeout(settle, 360);
  }

  // ---------- follow mode ----------
  function startFollow(hex) {
    stopFollow(false);
    const p = planes.get(hex);
    if (!p) return;
    if (!$('page-flights').classList.contains('collapsed')) setPanel(true, true);
    follow = { hex, pausedUntil: 0, hist: p.trail.slice(), traceAt: 0 };
    localStorage.setItem('desk.follow', JSON.stringify({ hex, site: SITE.code, at: Date.now() }));
    const color = kindColor(p);
    follow.histLine = L.polyline(follow.hist, { color, weight: 3, opacity: 0.9, interactive: false }).addTo(map);
    follow.projLine = L.polyline([], { color: '#FFFFFF', weight: 2, opacity: 0.7, dashArray: '6 8', interactive: false }).addTo(map);
    follow.endMarkers = L.layerGroup().addTo(map);
    // ~10 mile view around the plane
    const ne = project(p.disp.lat, p.disp.lon, 45, 10 / 1.15078 * Math.SQRT2);
    const sw = project(p.disp.lat, p.disp.lon, 225, 10 / 1.15078 * Math.SQRT2);
    map.fitBounds([[sw.lat, sw.lon], [ne.lat, ne.lon]], { animate: false });
    map.setView(followCenter(p), map.getZoom(), { animate: false });
    loadTrace();
    ensureRouteCoords(p);
    renderDetail();
  }
  // Keep the plane in the open part of the map, up and right of the detail card.
  function followCenter(p) {
    const z = map.getZoom(), size = map.getSize();
    const want = L.point(Math.min(size.x * 0.5 + 170, size.x - 120), size.y * 0.36);
    const off = want.subtract(size.divideBy(2));
    return map.unproject(map.project([p.disp.lat, p.disp.lon], z).subtract(off), z);
  }
  function stopFollow(rerender) {
    if (!follow) return;
    ['histLine', 'projLine', 'endMarkers'].forEach((k) => { if (follow[k]) map.removeLayer(follow[k]); });
    follow = null;
    localStorage.removeItem('desk.follow');
    if (panelAuto) setPanel(false);
    lastInteract = Date.now() - 110000; // drift back to the JFK view ~10 s later
    if (rerender !== false) renderDetail();
  }
  function followAddPoint(a) {
    const last = follow.hist[follow.hist.length - 1];
    if (!last || last[0] !== a.lat || last[1] !== a.lon) follow.hist.push([a.lat, a.lon]);
    if (Date.now() - follow.traceAt > 120000) loadTrace();
  }
  // Full track of the current leg from adsb.lol (via the proxy).
  async function loadTrace() {
    if (!follow || !PROXY) return;
    const hex = follow.hex;
    follow.traceAt = Date.now();
    const sub = hex.slice(-2);
    const get = async (kind) => {
      try { const r = await fetch(`${PROXY}/data/traces/${sub}/trace_${kind}_${hex}.json`, { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; }
    };
    const [full, recent] = await Promise.all([get('full'), get('recent')]);
    if (!follow || follow.hex !== hex) return;
    const pts = [];
    [full, recent].forEach((j) => {
      if (!j || !Array.isArray(j.trace)) return;
      j.trace.forEach((t) => pts.push({ ts: j.timestamp + t[0], lat: t[1], lon: t[2], ground: t[3] === 'ground', leg: (t[6] & 2) === 2 }));
    });
    if (!pts.length) return;
    pts.sort((a, b) => a.ts - b.ts);
    // keep only the current leg: after the last "new leg" flag, a long gap, or the last stretch on the ground
    let start = 0;
    for (let i = pts.length - 1; i > 0; i--) {
      if (pts[i].leg || pts[i].ts - pts[i - 1].ts > 30 * 60) { start = i; break; }
    }
    let leg = pts.slice(start);
    const p = planes.get(hex);
    if (p && !p.ground) {
      let g = -1;
      leg.forEach((q, i) => { if (q.ground) g = i; });
      if (g >= 0) leg = leg.slice(g);
    }
    const newer = follow.hist.filter(() => true);
    follow.hist = leg.map((q) => [q.lat, q.lon]);
    // keep live points that arrived after the trace snapshot
    const lastTs = leg.length ? leg[leg.length - 1].ts * 1000 : 0;
    if (Date.now() - lastTs > 20000 && newer.length) follow.hist.push(...newer.slice(-6));
  }
  function ensureRouteCoords(p) {
    if (!p.callsign) return;
    const r = routeFor(p.callsign);
    if (r && (r.none || r.toLat != null)) return;
    delete routes[p.callsign];
    routeQueue.add(p.callsign);
    lookupRoutes();
  }
  // great-circle points from a to b
  function greatCircle(a, b, n) {
    const φ1 = a.lat * D2R, λ1 = a.lon * D2R, φ2 = b.lat * D2R, λ2 = b.lon * D2R;
    const d = 2 * Math.asin(Math.sqrt(Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2));
    if (d < 1e-6) return [[a.lat, a.lon], [b.lat, b.lon]];
    const out = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
      const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
      const z = A * Math.sin(φ1) + B * Math.sin(φ2);
      out.push([Math.atan2(z, Math.sqrt(x * x + y * y)) * R2D, Math.atan2(y, x) * R2D]);
    }
    return out;
  }
  // Projected path: on to the destination airport when the route is known, else 10 minutes straight ahead.
  function drawProjection(p) {
    const r = p.route;
    let pts;
    follow.endMarkers.clearLayers();
    if (r && r.toLat != null && !p.ground) {
      const dest = { lat: r.toLat, lon: r.toLon };
      pts = greatCircle(p.disp, dest, 96);
      follow.endMarkers.addLayer(L.marker([dest.lat, dest.lon], { interactive: false, icon: L.divIcon({ className: '', html: `<div class="apt-label">${r.to}</div>`, iconSize: [40, 16], iconAnchor: [-10, 8] }) }));
      follow.endMarkers.addLayer(L.circleMarker([dest.lat, dest.lon], { radius: 5, color: '#FFFFFF', weight: 2, fillColor: '#0B1018', fillOpacity: 1, interactive: false }));
    } else if (!p.ground && p.gs > 40) {
      const ahead = project(p.disp.lat, p.disp.lon, p.track, p.gs / 6);
      pts = [[p.disp.lat, p.disp.lon], [ahead.lat, ahead.lon]];
    } else pts = [];
    follow.projLine.setLatLngs(pts);
    if (r && r.fromLat != null && follow.hist.length) {
      follow.endMarkers.addLayer(L.circleMarker([r.fromLat, r.fromLon], { radius: 4, color: '#8B98AB', weight: 2, fillColor: '#0B1018', fillOpacity: 1, interactive: false }));
    }
  }

  // ---------- list + detail ----------
  function altShort(p) {
    if (p.ground) return 'Ground';
    return p.alt >= 10000 ? (p.alt / 1000).toFixed(1) + 'k ft' : Math.round(p.alt).toLocaleString('en-US') + ' ft';
  }
  function routeText(p) {
    if (p.route) return p.route.from + ' → ' + p.route.to;
    return p.kind === 'arr' ? '→ ' + SITE.code : p.kind === 'dep' ? SITE.code + ' →' : '';
  }

  // Real airline logo (pics.avs.io, free, no key) on a white tile; falls back to the colour + code badge.
  const logoOK = new Set(), logoBad = new Set();
  // Flightradar24 inside the dashboard (its pages allow being shown in a frame); "Open in Safari" stays as a way out.
  function openFR(url, label) {
    $('fr-title').textContent = (label && label !== '—' ? label + ' · ' : '') + 'Flightradar24';
    $('fr-ext').href = url;
    $('fr-frame').src = url;
    $('fr-modal').hidden = false;
  }
  function closeFR() { $('fr-modal').hidden = true; $('fr-frame').src = 'about:blank'; }

  function airlineInfo(p) {
    const info = parseCallsign(p.callsign);
    if (!info.iata && info.icao) {
      const r = routes[p.callsign];
      if (r && r.alIata) {
        info.iata = r.alIata; info.code = r.alIata;
        info.airline = info.airline || r.airline || '';
        info.flight = info.flight.replace(info.icao, r.alIata);
      }
    }
    return info;
  }

  function fillBadge(badge, info) {
    badge.style.background = info.bg; badge.style.color = info.fg; badge.textContent = info.code;
    if (!info.iata || logoBad.has(info.iata)) return;
    const img = new Image();
    img.onerror = () => logoBad.add(info.iata);
    if (logoOK.has(info.iata)) { img.alt = ''; img.className = 'logo'; img.src = `https://pics.avs.io/120/120/${encodeURIComponent(info.iata)}.png`; badge.style.background = '#FFFFFF'; badge.textContent = ''; badge.prepend(img); return; }
    img.alt = '';
    img.className = 'logo';
    img.onload = () => { logoOK.add(info.iata); badge.style.background = '#FFFFFF'; badge.firstChild && badge.firstChild.nodeType === 3 && badge.removeChild(badge.firstChild); badge.prepend(img); };
    img.src = `https://pics.avs.io/120/120/${encodeURIComponent(info.iata)}.png`;
  }

  function renderList() {
    if (!inited) return;
    const all = [...planes.values()];
    const air = all.filter((p) => !p.ground);
    const nArr = all.filter((p) => p.kind === 'arr').length;
    const nDep = all.filter((p) => p.kind === 'dep').length;
    $('f-counts').textContent = `${air.length} flying · ${all.length - air.length} on ground · ${SITE.code} ${nArr} in / ${nDep} out`;
    const rows = all.filter(shown).sort((a, b) => (a.ground - b.ground) || (distNm(a, JFK) - distNm(b, JFK)));
    const box = $('f-list');
    if (!rows.length) {
      box.innerHTML = `<div class="empty">${lastOk ? (filter === 'all' ? 'No flights in the area right now.' : filter === 'custom' ? 'No flights of the selected types right now.' : 'No ' + SITE.code + ' ' + (filter === 'arr' ? 'arrivals' : 'departures') + ' right now.') : 'Waiting for live data…'}</div>`;
      return;
    }
    const frag = document.createDocumentFragment();
    rows.forEach((p) => {
      const info = airlineInfo(p);
      const b = document.createElement('button');
      b.className = 'row' + (p.hex === selected ? ' sel' : '');
      b.setAttribute('aria-pressed', p.hex === selected);
      b.innerHTML = `<span class="badge" aria-hidden="true"></span>
        <span class="row-mid"><span class="row-flight"></span><span class="row-air"></span><span class="row-model"></span></span>
        <span class="row-right"><span class="row-route"></span><span class="row-alt"></span></span>`;
      const badge = b.querySelector('.badge');
      fillBadge(badge, info);
      const st = document.createElement('span'); st.className = 'st'; st.style.background = kindColor(p); badge.appendChild(st);
      b.querySelector('.row-flight').textContent = info.flight;
      b.querySelector('.row-air').textContent = info.airline || (p.route && p.route.airline) || p.type || 'Unknown airline';
      b.querySelector('.row-model').textContent = aircraftName(p.type, p.desc);
      b.querySelector('.row-route').textContent = routeText(p);
      b.querySelector('.row-alt').textContent = altShort(p);
      b.addEventListener('click', () => select(p.hex === selected ? null : p.hex, true));
      frag.appendChild(b);
    });
    box.replaceChildren(frag);
  }

  function select(hex, pan) {
    // While following, closing or tapping away just brings back the followed plane's card;
    // only the Following button, the card's close button on that plane, or switching airport ends it.
    if (!hex && follow) hex = follow.hex;
    selected = hex;
    planes.forEach((p) => { p.drawnKey = ''; });
    renderList();
    renderDetail();
    const p = hex && planes.get(hex);
    if (p && pan && map) {
      const pt = map.latLngToContainerPoint([p.disp.lat, p.disp.lon]);
      const s = map.getSize();
      if (pt.x < 40 || pt.y < 90 || pt.x > s.x - 40 || pt.y > s.y - 40) map.panTo([p.disp.lat, p.disp.lon]);
    }
  }

  function renderDetail() {
    const box = $('f-detail');
    const p = selected && planes.get(selected);
    if (!p) { box.hidden = true; return; }
    const info = airlineInfo(p);
    const color = kindColor(p);
    const lostMin = Math.floor((Date.now() - (p.lastSeen || Date.now())) / 60000);
    const status = Date.now() - (p.lastSeen || Date.now()) > 45000 ? 'Signal lost ' + (lostMin ? lostMin + ' min ago' : 'just now') : p.ground ? 'On ground' : p.kind === 'arr' ? 'Arriving ' + SITE.code : p.kind === 'dep' ? 'Departed ' + SITE.code : 'In flight';
    const r = p.route;
    const from = r ? r.from : (p.kind === 'dep' ? SITE.code : '—');
    const to = r ? r.to : (p.kind === 'arr' ? SITE.code : '—');
    const fromCity = r ? r.fromCity : (p.kind === 'dep' ? SITE.city : 'Unknown');
    const toCity = r ? r.toCity : (p.kind === 'arr' ? SITE.city : 'Unknown');
    const vr = Math.round(p.rate / 50) * 50;
    const wasOpen = !box.hidden && box.dataset.hex === p.hex;
    box.dataset.hex = p.hex;
    box.innerHTML = `
      <button class="d-close" aria-label="Close details"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M3 3l8 8M11 3l-8 8" stroke="#E6ECF4" stroke-width="2" stroke-linecap="round"/></svg></button>
      <div class="d-head">
        <div class="d-id"><span class="badge lg" aria-hidden="true"></span><div><span class="d-flight"></span><span class="d-air"></span><span class="d-model"></span></div></div>
        <span class="d-status"></span>
      </div>
      <div class="d-route">
        <div><b class="r-from"></b><span class="r-fromc"></span></div>
        <svg aria-hidden="true" width="60" height="12" viewBox="0 0 60 12"><path d="M2 6h52M48 1l6 5-6 5" stroke="#55657C" stroke-width="1.6" fill="none"/></svg>
        <div><b class="r-to"></b><span class="r-toc"></span></div>
      </div>
      <div class="d-grid">
        <div><span>Altitude</span><span class="g-alt"></span></div>
        <div><span>Speed</span><span class="g-spd"></span></div>
        <div><span>Aircraft</span><span class="g-type"></span></div>
        <div><span>Vertical</span><span class="g-vr"></span></div>
        <div><span>From ${SITE.code}</span><span class="g-dist"></span></div>
        <div><span>Reg.</span><span class="g-reg"></span></div>
      </div>
      <button class="d-follow" aria-pressed="false"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg><span>Follow</span></button>
      <a class="d-fr24" target="_blank" rel="noopener" hidden><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg><span>Open in Flightradar24</span></a>`;
    if (wasOpen) box.style.animation = 'none'; else box.style.animation = '';
    fillBadge(box.querySelector('.badge'), info);
    box.querySelector('.d-flight').textContent = info.flight;
    box.querySelector('.d-air').textContent = info.airline || (r && r.airline) || p.desc || 'Unknown airline';
    const st = box.querySelector('.d-status'); st.textContent = status; st.style.background = color;
    box.querySelector('.r-from').textContent = from;
    box.querySelector('.r-fromc').textContent = fromCity || '';
    box.querySelector('.r-to').textContent = to;
    box.querySelector('.r-toc').textContent = toCity || '';
    box.querySelector('.g-alt').textContent = p.ground ? 'Ground' : Math.round(p.alt).toLocaleString('en-US') + ' ft';
    box.querySelector('.g-spd').textContent = Math.round(p.gs) + ' kt';
    box.querySelector('.g-type').textContent = p.type || '—';
    box.querySelector('.d-model').textContent = aircraftName(p.type, p.desc);
    box.querySelector('.g-vr').textContent = (vr > 0 ? '↑ ' : vr < 0 ? '↓ ' : '') + Math.abs(vr).toLocaleString('en-US') + ' fpm';
    box.querySelector('.g-dist').textContent = (distNm(p, JFK) * 1.15078).toFixed(1) + ' mi';
    box.querySelector('.g-reg').textContent = p.reg || '—';
    box.querySelector('.d-close').addEventListener('click', () => { if (follow && follow.hex === p.hex) stopFollow(false); select(null); });
    // Flightradar24 opens a live flight from its callsign (flightradar24.com/CPA520); without one, use the registration.
    const fr = box.querySelector('.d-fr24');
    const cs = (p.callsign || '').trim().toUpperCase(), reg = (p.reg || '').trim();
    const frUrl = /^[A-Z0-9]{2,8}$/.test(cs) ? 'https://www.flightradar24.com/' + cs
      : /^[A-Za-z0-9-]{3,10}$/.test(reg) ? 'https://www.flightradar24.com/data/aircraft/' + reg.toLowerCase() : '';
    if (frUrl) { fr.href = frUrl; fr.hidden = false; } else fr.hidden = true;
    fr.onclick = (e) => { e.preventDefault(); openFR(frUrl, airlineInfo(p).flight); };
    const fb = box.querySelector('.d-follow');
    const on = follow && follow.hex === p.hex;
    fb.classList.toggle('on', !!on);
    fb.setAttribute('aria-pressed', String(!!on));
    fb.querySelector('span').textContent = on ? 'Following' : 'Follow';
    fb.addEventListener('click', () => { if (follow && follow.hex === p.hex) stopFollow(); else startFollow(p.hex); });
    box.hidden = false;
  }

  function updateLive() {
    const live = document.querySelector('#page-flights .live');
    const stale = !lastOk || Date.now() - lastOk > 60000;
    live.classList.toggle('stale', stale);
    $('f-live').textContent = stale ? (lastOk ? 'Reconnecting…' : 'Connecting…') : 'Live · 30 mi';
    if (!lastOk && !planes.size) {
      $('f-list').innerHTML = PROXY
        ? '<div class="empty">Waiting for live data… It will keep retrying.</div>'
        : '<div class="empty">Live flight data needs a small proxy (free Cloudflare Worker). Setup steps are in the README under “Flight data proxy”.</div>';
    }
  }

  function tickClock() {
    $('f-time').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: SITE.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  }

  // ---------- home airport ----------
  function applySiteText() {
    const C = SITE.code;
    $('f-h1').textContent = 'Around ' + C;
    document.querySelector('#page-flights .seg [data-f="arr"]').textContent = C + ' in';
    document.querySelector('#page-flights .seg [data-f="dep"]').textContent = C + ' out';
    $('f-leg-arr').textContent = C + ' arrival';
    $('f-leg-dep').textContent = C + ' departure';
    document.querySelectorAll('.f-home').forEach((b) => b.classList.toggle('on', b.dataset.site === C));
    const nav = document.querySelector('.fab-menu [data-page="flights"] span');
    if (nav) nav.textContent = C + ' flights';
    tickClock();
  }
  function setSite(code) {
    if (!SITES[code] || code === SITE.code) return;
    stopFollow(false);
    select(null);
    [...planes.keys()].forEach(removePlane);
    SITE = SITES[code];
    AIRPORTS = SITE.airports;
    JFK = { lat: SITE.lat, lon: SITE.lon };
    localStorage.setItem('desk.site', code);
    lastOk = 0;
    drawSite();
    lastInteract = 0;
    recenter(false);
    applySiteText();
    renderList();
    updateLive();
    poll();
  }

  // ---------- lifecycle ----------
  function init() {
    if (inited) return;
    inited = true;
    initMap();
    document.querySelectorAll('#page-flights .seg button').forEach((b) => {
      b.addEventListener('click', () => {
        cats = new Set(b.dataset.f === 'all' ? CATS : [b.dataset.f]);
        applyCats();
      });
    });
    document.querySelectorAll('#page-flights .legend button').forEach((b) => b.addEventListener('click', () => {
      const c = b.dataset.cat;
      if (cats.has(c)) { if (cats.size > 1) cats.delete(c); } else cats.add(c);
      applyCats();
    }));
    applyCats();
    $('fr-close').addEventListener('click', closeFR);
    $('fr-modal').addEventListener('click', (e) => { if (e.target.id === 'fr-modal') closeFR(); });
    document.querySelectorAll('.f-home').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.site === SITE.code) { stopFollow(); lastInteract = 0; recenter(true); } else setSite(b.dataset.site);
    }));
    $('f-toggle').addEventListener('click', () => setPanel(!$('page-flights').classList.contains('collapsed')));
    if (localStorage.getItem('desk.panel') === 'closed') setPanel(true);
    applySiteText();
    tickClock();
    setInterval(tickClock, 5000);
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    init();
    active = true;
    setTimeout(() => { map.invalidateSize(); if (!lastInteract) recenter(false); }, 0);
    clearInterval(pollTimer);
    poll();
    pollTimer = setInterval(() => { if (!document.hidden) poll(); }, REFRESH_MS);
  }
  function stop() {
    active = false;
    clearInterval(pollTimer);
    pollTimer = null;
  }

  window.FlightsPage = { start, stop, _heuristic: heuristic, _parseReadsb: parseReadsb };
})();
