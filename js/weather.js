/* World weather page: clock + weather cards (Open-Meteo, no key needed). */
(function () {
  'use strict';

  const STORE_KEY = 'desk.cities.v1';
  const DEFAULT_CITIES = [
    { id: 'oceanside-ny', name: 'Oceanside', region: 'New York, US', lat: 40.6387, lon: -73.6401, tz: 'America/New_York' },
    { id: 'san-francisco', name: 'San Francisco', region: 'California, US', lat: 37.7749, lon: -122.4194, tz: 'America/Los_Angeles' },
    { id: 'dusseldorf', name: 'Düsseldorf', region: 'Germany', lat: 51.2277, lon: 6.7735, tz: 'Europe/Berlin' },
    { id: 'hong-kong', name: 'Hong Kong', region: 'Hong Kong', lat: 22.3193, lon: 114.1694, tz: 'Asia/Hong_Kong' }
  ];
  // Chinese names for the starting cities (added cities get theirs from the geocoder).
  const ZH_NAMES = {
    'oceanside-ny': ['Oceanside', '美國紐約州'], 'san-francisco': ['三藩市', '美國加州'],
    'dusseldorf': ['杜塞爾多夫', '德國'], 'hong-kong': ['香港', '香港']
  };

  // ---------- language (English / Cantonese) ----------
  let lang = localStorage.getItem('desk.lang') === 'zh' ? 'zh' : 'en';
  const TXT = {
    en: { locale: 'en-GB', hint: 'Tap a card for details · long-press to remove', done: 'Done', add: 'Add city', loading: 'Loading…',
      hi: 'H', lo: 'L', local: 'Local', updated: 'Weather updated', unavailable: 'Weather unavailable, retrying…', world: 'World',
      hourly: 'Next 24 hours', daily: '7-day forecast', today: 'Today', now: 'Now', feels: 'Feels like', humidity: 'Humidity',
      wind: 'Wind', uv: 'UV index', rain: 'Rain', sunrise: 'Sunrise', sunset: 'Sunset', addTitle: 'Add a city', cancel: 'Cancel',
      search: 'Search', placeholder: 'City name', none: 'No cities found.', searchDown: 'Search unavailable right now.', detailErr: 'Forecast unavailable right now.' },
    zh: { locale: 'zh-HK', hint: '撳張卡睇詳情 · 長按刪除', done: '完成', add: '加城市', loading: '載入中…',
      hi: '高', lo: '低', local: '本地', updated: '天氣更新於', unavailable: '攞唔到天氣，稍後再試…', world: '世界',
      hourly: '未來 24 小時', daily: '7 日天氣預報', today: '今日', now: '而家', feels: '體感', humidity: '濕度',
      wind: '風速', uv: '紫外線', rain: '降雨', sunrise: '日出', sunset: '日落', addTitle: '加城市', cancel: '取消',
      search: '搜尋', placeholder: '城市名', none: '搵唔到城市。', searchDown: '暫時搜尋唔到。', detailErr: '暫時攞唔到預報。' }
  };
  const t = (k) => TXT[lang][k];
  const ZH_COND = { 'Clear': '天晴', 'Mostly clear': '大致天晴', 'Partly cloudy': '間中有雲', 'Cloudy': '多雲', 'Fog': '有霧',
    'Drizzle': '毛毛雨', 'Freezing drizzle': '凍毛毛雨', 'Light rain': '微雨', 'Rain': '有雨', 'Heavy rain': '大雨', 'Freezing rain': '凍雨',
    'Light snow': '小雪', 'Snow': '落雪', 'Heavy snow': '大雪', 'Snow grains': '米雪', 'Showers': '驟雨', 'Heavy showers': '大驟雨',
    'Snow showers': '陣雪', 'Thunderstorm': '雷暴', 'Thunderstorm, hail': '雷暴伴有冰雹' };
  const condText = (code) => { const l = describe(code)[0]; return lang === 'zh' ? (ZH_COND[l] || l) : l; };
  const cityName = (c) => (lang === 'zh' && (c.nameZh || (ZH_NAMES[c.id] || [])[0])) || c.name;
  const cityRegion = (c) => (lang === 'zh' && (c.regionZh || (ZH_NAMES[c.id] || [])[1])) || c.region;
  function icon(code, isDay) {
    const sc = describe(code)[1];
    if (sc === 'clear') return code === 0 ? (isDay ? '☀️' : '🌙') : (isDay ? '🌤️' : '🌙');
    if (sc === 'partly') return isDay ? '⛅' : '☁️';
    return { cloudy: '☁️', fog: '🌫️', rain: code >= 80 ? '🌦️' : '🌧️', snow: '❄️', storm: '⛈️' }[sc] || '☁️';
  }
  function setLang(l) {
    lang = l;
    localStorage.setItem('desk.lang', l);
    document.querySelectorAll('.lang-toggle button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    $('w-hint').textContent = t('hint');
    $('w-done').textContent = t('done');
    document.querySelector('#page-weather .eyebrow').textContent = t('world');
    $('add-title').textContent = t('addTitle');
    $('add-cancel').textContent = t('cancel');
    $('add-q').placeholder = t('placeholder');
    const lbl = document.querySelector('label[for="add-q"]'); if (lbl) lbl.textContent = t('search');
    row.querySelectorAll('.card').forEach((el) => { const c = cities.find((x) => x.id === el.dataset.id); if (c) el.querySelector('.c-name').textContent = cityName(c); });
    const ab = row.querySelector('.add-card'); if (ab) ab.lastChild.textContent = t('add');
    if (lastStatus) $('w-status').textContent = t('updated') + ' ' + lastStatus + ' · Open-Meteo';
    render();
    if (detailCity) renderDetail();
  }
  const REFRESH_MS = 10 * 60 * 1000;

  // WMO weather codes -> [label, scene]
  function describe(code) {
    if (code === 0) return ['Clear', 'clear'];
    if (code === 1) return ['Mostly clear', 'clear'];
    if (code === 2) return ['Partly cloudy', 'partly'];
    if (code === 3) return ['Cloudy', 'cloudy'];
    if (code === 45 || code === 48) return ['Fog', 'fog'];
    if (code >= 51 && code <= 55) return ['Drizzle', 'rain'];
    if (code === 56 || code === 57) return ['Freezing drizzle', 'rain'];
    if (code === 61) return ['Light rain', 'rain'];
    if (code === 63) return ['Rain', 'rain'];
    if (code === 65) return ['Heavy rain', 'rain'];
    if (code === 66 || code === 67) return ['Freezing rain', 'rain'];
    if (code === 71) return ['Light snow', 'snow'];
    if (code === 73) return ['Snow', 'snow'];
    if (code === 75) return ['Heavy snow', 'snow'];
    if (code === 77) return ['Snow grains', 'snow'];
    if (code >= 80 && code <= 82) return [code === 82 ? 'Heavy showers' : 'Showers', 'rain'];
    if (code === 85 || code === 86) return ['Snow showers', 'snow'];
    if (code === 95) return ['Thunderstorm', 'storm'];
    if (code === 96 || code === 99) return ['Thunderstorm, hail', 'storm'];
    return ['—', 'cloudy'];
  }

  // deterministic pseudo-random for stable particle layouts
  function rnd(i, k) { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }

  let cities = load();
  const weather = {}; // id -> data
  let editing = false;
  let lastMinute = '';
  let refreshTimer = null;
  let lastStatus = '';
  let detailCity = null; // city shown in the detail view
  const forecast = {}; // id -> { at, data }

  const $ = (id) => document.getElementById(id);
  const row = $('w-row');

  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(STORE_KEY));
      if (Array.isArray(v) && v.length) return v;
    } catch (e) { /* ignore */ }
    return DEFAULT_CITIES.slice();
  }
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(cities)); }

  // offset of tz from UTC in minutes at date
  function tzOffset(tz, date) {
    const p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
      .formatToParts(date).forEach((x) => { p[x.type] = x.value; });
    const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
    return Math.round((asUTC - Math.floor(date.getTime() / 60000) * 60000) / 60000);
  }
  function diffLabel(tz, now) {
    const local = -now.getTimezoneOffset();
    const d = tzOffset(tz, now) - local;
    if (d === 0) return t('local');
    const h = Math.abs(d) / 60;
    const txt = Number.isInteger(h) ? String(h) : h.toFixed(1).replace(/\.0$/, '');
    if (lang === 'zh') return (d > 0 ? '快' : '慢') + txt + '小時';
    return (d > 0 ? '+' : '−') + txt + 'h';
  }
  function localISO(tz, now) { // "YYYY-MM-DDTHH:MM" in tz
    return new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .format(now).replace(' ', 'T');
  }

  // ---------- scene building ----------
  function sceneHTML(scene, isDay, seed) {
    const out = [];
    const clouds = (n, opts) => {
      for (let i = 0; i < n; i++) {
        const w = Math.round(140 + rnd(i + seed, 1) * 160);
        const top = Math.round((opts.top || 30) + rnd(i + seed, 2) * (opts.spread || 30));
        const left = Math.round(-60 + rnd(i + seed, 3) * 300);
        const dur = (14 + rnd(i + seed, 4) * 16).toFixed(1);
        out.push(`<div class="cloud" style="--w:${w}px;top:${top}%;left:${left}px;--dur:${dur}s;--delay:-${(rnd(i, 5) * 10).toFixed(1)}s;--range:${Math.round(25 + rnd(i, 6) * 40)}px;--op:${((opts.op || 0.55) + rnd(i, 7) * 0.35).toFixed(2)}"></div>`);
      }
    };
    if ((scene === 'clear' || scene === 'partly') && !isDay) {
      for (let i = 0; i < 28; i++) {
        out.push(`<div class="star" style="left:${(rnd(i, 1) * 94 + 2).toFixed(1)}%;top:${(rnd(i, 2) * 55 + 2).toFixed(1)}%;width:${(rnd(i, 3) * 2 + 1.2).toFixed(1)}px;height:${(rnd(i, 3) * 2 + 1.2).toFixed(1)}px;--d:${(rnd(i, 4) * 3 + 2).toFixed(1)}s;--delay:${(rnd(i, 5) * 3).toFixed(1)}s"></div>`);
      }
      out.push(`<div class="shooting" style="--delay:${(rnd(seed, 9) * 8).toFixed(1)}s"></div>`);
      out.push('<div class="moon"></div>');
    }
    if ((scene === 'clear' || scene === 'partly') && isDay) out.push('<div class="sun"></div>');
    if (scene === 'partly') clouds(3, { top: 38, spread: 26 });
    if (scene === 'cloudy') clouds(5, { top: 34, spread: 34, op: 0.45 });
    if (scene === 'fog') {
      clouds(2, { top: 20, spread: 20 });
      for (let i = 0; i < 5; i++) out.push(`<div class="fogband" style="top:${30 + i * 13}%;--dur:${10 + i * 3}s;--range:60px"></div>`);
    }
    if (scene === 'rain' || scene === 'storm') {
      clouds(4, { top: 30, spread: 30, op: 0.3 });
      const n = scene === 'storm' ? 60 : 44;
      for (let i = 0; i < n; i++) {
        out.push(`<div class="drop" style="--x:${(rnd(i, 6) * 130).toFixed(1)}%;--d:${(rnd(i, 7) * 0.45 + 0.6).toFixed(2)}s;--delay:-${(rnd(i, 8) * 1.2).toFixed(2)}s;--h:${Math.round(18 + rnd(i, 9) * 16)}px"></div>`);
      }
    }
    if (scene === 'storm') {
      out.push('<div class="flash"></div>');
      out.push('<svg class="bolt" viewBox="0 0 60 120" aria-hidden="true"><path d="M34 0 L8 66 H28 L18 120 L54 46 H32 L44 0Z" fill="#FFF6C9"/></svg>');
    }
    if (scene === 'snow') {
      clouds(3, { top: 32, spread: 25, op: 0.35 });
      for (let i = 0; i < 46; i++) {
        out.push(`<div class="flake" style="--x:${(rnd(i, 6) * 100).toFixed(1)}%;--s:${(rnd(i, 3) * 4 + 2.5).toFixed(1)}px;--d:${(rnd(i, 7) * 6 + 6).toFixed(1)}s;--delay:-${(rnd(i, 8) * 12).toFixed(1)}s"></div>`);
      }
    }
    return out.join('');
  }

  // ---------- rendering ----------
  function cardFor(c) {
    let el = row.querySelector(`[data-id="${CSS.escape(c.id)}"]`);
    if (el) return el;
    el = document.createElement('div');
    el.className = 'card night clear';
    el.dataset.id = c.id;
    el.innerHTML = `
      <div class="layer"></div>
      <div class="info">
        <div class="c-top">
          <div class="c-namerow"><div class="c-name"></div><div class="c-diff"></div></div>
          <div class="c-date"></div>
          <div class="c-time"></div>
        </div>
        <div class="c-bottom">
          <div class="c-temp">--°</div>
          <div class="c-cond"></div>
          <div class="c-hilo"></div>
        </div>
      </div>`;
    el.querySelector('.c-name').textContent = cityName(c);
    attachLongPress(el);
    el.addEventListener('click', () => { if (editing || el.dataset.lp === '1') { el.dataset.lp = ''; return; } openDetail(c.id, el); });
    return el;
  }

  function attachLongPress(el) {
    let timer = null, sx = 0, sy = 0;
    el.addEventListener('pointerdown', (e) => {
      sx = e.clientX; sy = e.clientY;
      clearTimeout(timer);
      el.dataset.lp = '';
      timer = setTimeout(() => { el.dataset.lp = '1'; setEditing(true); }, 550);
    });
    const cancel = () => clearTimeout(timer);
    el.addEventListener('pointerup', cancel);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('pointerleave', cancel);
    el.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10) cancel(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function render() {
    const now = new Date();
    // keep order, add/remove cards
    const ids = new Set(cities.map((c) => c.id));
    row.querySelectorAll('.card').forEach((el) => { if (!ids.has(el.dataset.id)) el.remove(); });
    let addBtn = row.querySelector('.add-card');
    if (!addBtn) {
      addBtn = document.createElement('button');
      addBtn.className = 'add-card';
      addBtn.innerHTML = '<svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40"><path d="M20 8v24M8 20h24" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
      addBtn.append(document.createTextNode(t('add')));
      addBtn.addEventListener('click', openAdd);
      row.appendChild(addBtn);
    }
    cities.forEach((c, i) => {
      const el = cardFor(c);
      row.insertBefore(el, addBtn);
      el.style.animationDelay = (i * 0.06) + 's';
      updateCard(el, c, now);
    });
    $('w-today').textContent = new Intl.DateTimeFormat(t('locale'), { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  }

  function updateCard(el, c, now) {
    el.querySelector('.c-time').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: c.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
    el.querySelector('.c-date').textContent = new Intl.DateTimeFormat(t('locale'), { timeZone: c.tz, weekday: 'short', day: 'numeric', month: 'short' }).format(now) + ' · ' + cityRegion(c);
    el.querySelector('.c-diff').textContent = diffLabel(c.tz, now);

    const w = weather[c.id];
    let scene = 'clear', isDay = isDaytimeGuess(c.tz, now), dusk = false;
    if (w) {
      const [label, sc] = describe(w.code);
      scene = sc; isDay = w.isDay;
      el.querySelector('.c-temp').textContent = Math.round(w.temp) + '°';
      el.querySelector('.c-cond').textContent = lang === 'zh' ? (ZH_COND[label] || label) : label;
      el.querySelector('.c-hilo').textContent = `${t('hi')} ${Math.round(w.hi)}°  ·  ${t('lo')} ${Math.round(w.lo)}°`;
      if (w.sunrise && w.sunset && (scene === 'clear' || scene === 'partly')) {
        const t = minutesOf(localISO(c.tz, now));
        const sr = minutesOf(w.sunrise), ss = minutesOf(w.sunset);
        dusk = Math.abs(t - ss) <= 35 || Math.abs(t - sr) <= 30;
      }
    }
    const key = scene + (isDay ? 'd' : 'n') + (dusk ? 'k' : '');
    if (el.dataset.scene !== key) {
      el.dataset.scene = key;
      el.className = 'card ' + (isDay ? 'day ' : 'night ') + scene + (dusk ? ' dusk' : '') + (editing ? ' wig' : '');
      const seed = c.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0) % 17;
      el.querySelector('.layer').innerHTML = sceneHTML(scene, isDay, seed);
    }
    let rm = el.querySelector('.c-remove');
    if (editing && !rm) {
      rm = document.createElement('button');
      rm.className = 'c-remove';
      rm.setAttribute('aria-label', 'Remove ' + c.name);
      rm.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path d="M4 9h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
      rm.addEventListener('click', (e) => { e.stopPropagation(); removeCity(c.id); });
      el.appendChild(rm);
    } else if (!editing && rm) rm.remove();
    el.classList.toggle('wig', editing);
  }

  function minutesOf(iso) { const m = /T(\d\d):(\d\d)/.exec(iso || ''); return m ? (+m[1]) * 60 + (+m[2]) : -9999; }
  function isDaytimeGuess(tz, now) { const h = +new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(now); return h >= 7 && h < 18; }

  function setEditing(v) {
    editing = v;
    $('w-done').hidden = !v;
    $('w-hint').hidden = v;
    render();
  }
  function removeCity(id) {
    cities = cities.filter((c) => c.id !== id);
    delete weather[id];
    save();
    render();
    if (!cities.length) setEditing(false);
  }

  // ---------- data ----------
  async function fetchWeather() {
    if (!cities.length) return;
    const params = new URLSearchParams({
      latitude: cities.map((c) => c.lat.toFixed(4)).join(','),
      longitude: cities.map((c) => c.lon.toFixed(4)).join(','),
      current: 'temperature_2m,weather_code,is_day',
      daily: 'temperature_2m_max,temperature_2m_min,sunrise,sunset',
      temperature_unit: 'fahrenheit',
      timezone: 'auto',
      forecast_days: '1'
    });
    try {
      const res = await fetch('https://api.open-meteo.com/v1/forecast?' + params, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      let data = await res.json();
      if (!Array.isArray(data)) data = [data];
      data.forEach((d, i) => {
        const c = cities[i];
        if (!c || !d.current) return;
        weather[c.id] = {
          temp: d.current.temperature_2m,
          code: d.current.weather_code,
          isDay: d.current.is_day === 1,
          hi: d.daily.temperature_2m_max[0],
          lo: d.daily.temperature_2m_min[0],
          sunrise: d.daily.sunrise[0],
          sunset: d.daily.sunset[0]
        };
      });
      lastStatus = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
      $('w-status').textContent = t('updated') + ' ' + lastStatus + ' · Open-Meteo';
      render();
    } catch (e) {
      $('w-status').textContent = t('unavailable') + ' (' + e.message + ')';
      setTimeout(fetchWeather, 60 * 1000);
    }
  }

  // ---------- add city ----------
  let searchTimer = null, searchSeq = 0;
  function openAdd() {
    $('add-sheet').hidden = false;
    $('add-q').value = '';
    $('add-results').innerHTML = '';
    setTimeout(() => $('add-q').focus(), 50);
  }
  function closeAdd() { $('add-sheet').hidden = true; $('add-q').blur(); }
  async function search(q) {
    const seq = ++searchSeq;
    const box = $('add-results');
    if (q.length < 2) { box.innerHTML = ''; return; }
    try {
      const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=8&language=' + lang + '&format=json&name=' + encodeURIComponent(q));
      const data = await res.json();
      if (seq !== searchSeq) return;
      box.innerHTML = '';
      const list = (data.results || []).filter((r) => r.timezone);
      if (!list.length) { box.innerHTML = `<div class="empty">${t('none')}</div>`; return; }
      list.forEach((r) => {
        const b = document.createElement('button');
        const region = [r.admin1, r.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
        const a = document.createElement('span'); a.textContent = r.name;
        const s = document.createElement('span'); s.textContent = region;
        b.append(a, s);
        b.addEventListener('click', () => {
          const id = 'geo-' + r.id;
          if (!cities.some((c) => c.id === id)) {
            const short = r.country_code === 'US' ? [r.admin1, 'US'].filter(Boolean).join(', ') : (r.country || '');
            const city = { id, name: r.name, region: short, lat: r.latitude, lon: r.longitude, tz: r.timezone };
            cities.push(city);
            save();
            fillNames(city, r.id, q);
          }
          closeAdd();
          render();
          fetchWeather();
          requestAnimationFrame(() => { row.scrollTo({ left: row.scrollWidth, behavior: 'smooth' }); });
        });
        box.appendChild(b);
      });
    } catch (e) {
      if (seq === searchSeq) box.innerHTML = `<div class="empty">${t('searchDown')}</div>`;
    }
  }

  // Look the city up again so it has both an English and a Chinese name.
  async function fillNames(city, geoId, q) {
    const other = lang === 'zh' ? 'en' : 'zh';
    try {
      const j = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=20&language=${other}&format=json&name=` + encodeURIComponent(q))).json();
      const r = (j.results || []).find((x) => x.id === geoId);
      if (!r) return;
      if (other === 'zh') { city.nameZh = r.name; city.regionZh = r.country_code === 'US' ? (r.country || '') + (r.admin1 || '') : (r.country || ''); }
      else { city.nameZh = city.name; city.regionZh = city.region; city.name = r.name; city.region = r.country_code === 'US' ? [r.admin1, 'US'].filter(Boolean).join(', ') : (r.country || ''); }
      save();
      render();
      const el = row.querySelector(`[data-id="${CSS.escape(city.id)}"] .c-name`); if (el) el.textContent = cityName(city);
    } catch (e) { /* keep the one name */ }
  }

  // ---------- city detail ----------
  function openDetail(id, cardEl) {
    const c = cities.find((x) => x.id === id);
    if (!c) return;
    detailCity = c;
    const box = $('w-detail');
    const r = cardEl.getBoundingClientRect();
    box.classList.remove('open');
    Object.assign(box.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' });
    box.hidden = false;
    renderDetail();
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('open')));
    loadForecast(c);
  }
  function closeDetail() {
    const box = $('w-detail');
    const el = detailCity && row.querySelector(`[data-id="${CSS.escape(detailCity.id)}"]`);
    if (el) {
      const r = el.getBoundingClientRect();
      Object.assign(box.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' });
    }
    box.classList.remove('open');
    detailCity = null;
    setTimeout(() => { if (!detailCity) box.hidden = true; }, 400);
  }
  async function loadForecast(c, force) {
    const f = forecast[c.id];
    if (!force && f && Date.now() - f.at < REFRESH_MS) return;
    const params = new URLSearchParams({
      latitude: c.lat.toFixed(4), longitude: c.lon.toFixed(4),
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day',
      hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max',
      temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', timezone: 'auto', forecast_days: '8'
    });
    try {
      const res = await fetch('https://api.open-meteo.com/v1/forecast?' + params, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      forecast[c.id] = { at: Date.now(), data: await res.json() };
    } catch (e) { forecast[c.id] = { at: 0, err: true }; }
    if (detailCity && detailCity.id === c.id) renderDetail();
  }
  function renderDetail() {
    const c = detailCity;
    if (!c) return;
    const now = new Date();
    const w = weather[c.id];
    const f = forecast[c.id] && forecast[c.id].data;
    const cur = (f && f.current) || (w && { temperature_2m: w.temp, weather_code: w.code, is_day: w.isDay ? 1 : 0 });
    const code = cur ? cur.weather_code : 0, isDay = cur ? cur.is_day === 1 : isDaytimeGuess(c.tz, now);
    const sc = describe(code)[1];
    const sky = document.querySelector('#w-detail .wd-sky');
    const key = sc + (isDay ? 'd' : 'n');
    if (sky.dataset.scene !== key) {
      sky.dataset.scene = key;
      sky.className = 'wd-sky card ' + (isDay ? 'day ' : 'night ') + sc;
      sky.querySelector('.layer').innerHTML = sceneHTML(sc, isDay, 3);
    }
    $('wd-name').textContent = cityName(c);
    $('wd-sub').textContent = new Intl.DateTimeFormat(t('locale'), { timeZone: c.tz, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now) + ' · ' + cityRegion(c) + ' · ' + diffLabel(c.tz, now);
    $('wd-temp').textContent = cur ? Math.round(cur.temperature_2m) + '°' : '--°';
    $('wd-cond').textContent = cur ? condText(code) : t('loading');
    const hi = f ? f.daily.temperature_2m_max[0] : w && w.hi, lo = f ? f.daily.temperature_2m_min[0] : w && w.lo;
    $('wd-hilo').textContent = hi != null ? `${t('hi')} ${Math.round(hi)}°  ·  ${t('lo')} ${Math.round(lo)}°` : '';
    $('wd-l-hourly').textContent = t('hourly');
    $('wd-l-daily').textContent = t('daily');
    const stats = $('wd-stats'), hours = $('wd-hours'), days = $('wd-days');
    if (!f) {
      stats.innerHTML = '';
      const msg = `<div class="wd-loading">${forecast[c.id] && forecast[c.id].err ? t('detailErr') : t('loading')}</div>`;
      hours.innerHTML = msg; days.innerHTML = msg;
      return;
    }
    const hm = (iso) => iso ? iso.slice(11, 16) : '—';
    const st = [[t('feels'), Math.round(f.current.apparent_temperature) + '°'], [t('humidity'), Math.round(f.current.relative_humidity_2m) + '%'],
      [t('wind'), Math.round(f.current.wind_speed_10m) + ' mph'], [t('uv'), f.daily.uv_index_max[0] != null ? Math.round(f.daily.uv_index_max[0]) : '—'],
      [t('sunrise'), hm(f.daily.sunrise[0])], [t('sunset'), hm(f.daily.sunset[0])]];
    stats.innerHTML = st.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
    // next 24 hours, starting with the current hour in the city
    const nowIso = localISO(c.tz, now).slice(0, 13);
    let start = f.hourly.time.findIndex((x) => x.slice(0, 13) === nowIso);
    if (start < 0) start = 0;
    let hh = '';
    for (let i = start; i < Math.min(start + 25, f.hourly.time.length); i++) {
      const p = f.hourly.precipitation_probability[i];
      hh += `<div class="wd-h${i === start ? ' now' : ''}"><span>${i === start ? t('now') : f.hourly.time[i].slice(11, 13)}</span><span class="i">${icon(f.hourly.weather_code[i], f.hourly.is_day[i] === 1)}</span><b>${Math.round(f.hourly.temperature_2m[i])}°</b><small>${p >= 20 ? p + '%' : ''}</small></div>`;
    }
    hours.innerHTML = hh;
    // 7 days with a low/high bar on a shared scale
    const n = Math.min(7, f.daily.time.length);
    const lows = f.daily.temperature_2m_min.slice(0, n), highs = f.daily.temperature_2m_max.slice(0, n);
    const min = Math.min(...lows), max = Math.max(...highs), span = Math.max(1, max - min);
    let dd = '';
    for (let i = 0; i < n; i++) {
      const day = i === 0 ? t('today') : new Intl.DateTimeFormat(t('locale'), { weekday: 'short', timeZone: 'UTC' }).format(new Date(f.daily.time[i] + 'T12:00:00Z'));
      const l = ((lows[i] - min) / span) * 100, r = ((highs[i] - min) / span) * 100;
      const p = f.daily.precipitation_probability_max[i];
      dd += `<div class="wd-d"><span>${day}</span><span class="i" title="${condText(f.daily.weather_code[i])}">${icon(f.daily.weather_code[i], true)}</span><span class="lo">${Math.round(lows[i])}°</span><div class="wd-bar"><i style="left:${l.toFixed(1)}%;right:${(100 - r).toFixed(1)}%"></i></div><span>${Math.round(highs[i])}°</span>${p >= 20 ? `<span class="rain">${p}%</span>` : ''}</div>`;
    }
    days.innerHTML = dd;
  }

  // ---------- init ----------
  function tick() {
    const now = new Date();
    const m = now.getUTCHours() + ':' + now.getUTCMinutes();
    if (m !== lastMinute) { lastMinute = m; render(); if (detailCity) renderDetail(); }
  }

  function init() {
    $('w-done').addEventListener('click', () => setEditing(false));
    document.querySelectorAll('.lang-toggle button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
    $('wd-close').addEventListener('click', closeDetail);
    $('add-cancel').addEventListener('click', closeAdd);
    $('add-sheet').addEventListener('click', (e) => { if (e.target.id === 'add-sheet') closeAdd(); });
    $('add-q').addEventListener('input', (e) => { clearTimeout(searchTimer); const q = e.target.value.trim(); searchTimer = setTimeout(() => search(q), 300); });
    document.addEventListener('pointerdown', (e) => {
      if (editing && !e.target.closest('.card') && !e.target.closest('#w-done') && !e.target.closest('.fab-wrap')) setEditing(false);
    });
    setLang(lang);
    fetchWeather();
    refreshTimer = setInterval(() => { fetchWeather(); if (detailCity) loadForecast(detailCity, true); }, REFRESH_MS);
    setInterval(tick, 1000);
  }

  window.WeatherPage = { init, refresh: fetchWeather, _describe: describe, _diffLabel: diffLabel };
})();
