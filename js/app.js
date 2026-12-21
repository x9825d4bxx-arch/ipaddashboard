/* Shell: page switching, floating menu, screen wake lock, self-update. */
(function () {
  'use strict';
  const PAGE_KEY = 'desk.page';
  const pages = { weather: document.getElementById('page-weather'), flights: document.getElementById('page-flights') };
  const fab = document.getElementById('fab');
  const menu = document.getElementById('fab-menu');
  let current = null;

  function show(name) {
    if (!pages[name]) name = 'weather';
    current = name;
    Object.entries(pages).forEach(([k, el]) => { el.hidden = k !== name; });
    menu.querySelectorAll('button').forEach((b) => {
      if (b.dataset.page === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (name === 'flights') window.FlightsPage.start(); else window.FlightsPage.stop();
    localStorage.setItem(PAGE_KEY, name);
  }
  function toggleMenu(open) {
    const v = open != null ? open : menu.hidden;
    menu.hidden = !v;
    fab.setAttribute('aria-expanded', String(v));
  }
  fab.addEventListener('click', () => toggleMenu());
  menu.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { show(b.dataset.page); toggleMenu(false); }));
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest('.fab-wrap')) toggleMenu(false); });

  // Keep the screen on (needs iPadOS 16.4+; must be re-requested after the app returns).
  let lock = null;
  async function wake() {
    if (!('wakeLock' in navigator) || document.hidden || lock) return;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch (e) { lock = null; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { wake(); checkVersion(); } });
  document.addEventListener('pointerdown', wake, { passive: true });

  // Pick up new versions pushed to GitHub: check version.txt every 15 min, reload when changed.
  let version = null;
  async function checkVersion() {
    try {
      const v = (await (await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' })).text()).trim();
      if (version && v && v !== version) {
        // GitHub Pages lets browsers cache files for 10 min: refresh them first so the reload gets the new code.
        const files = ['./', 'index.html'];
        await Promise.all(files.map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
        // index.html loads css/js with ?v=<version>, so a fresh index.html pulls fresh code.
        location.replace(location.pathname + '?v=' + encodeURIComponent(v));
      }
      version = v || version;
    } catch (e) { /* offline */ }
  }
  setInterval(checkVersion, 15 * 60 * 1000);
  // Long-running page hygiene: full reload once a day around 3:30 local time.
  setInterval(() => { const d = new Date(); if (d.getHours() === 3 && d.getMinutes() === 30) location.reload(); }, 60 * 1000);

  // stop double-tap zoom / pinch on the shell (map keeps its own pinch)
  document.addEventListener('gesturestart', (e) => { if (!e.target.closest('#f-map')) e.preventDefault(); });

  window.WeatherPage.init();
  show(localStorage.getItem(PAGE_KEY) || 'weather');
  wake();
  checkVersion();
})();
