# Desk dashboard (iPad)

A full-screen web app for an iPad on the desk (built for iPad 9th gen, landscape, Safari "Add to Home Screen").
Plain HTML/CSS/JS, no build step, no API keys, no personal data.

## Pages

Switch pages with the round button at the bottom-right.

1. **World weather** — one horizontal row of cards (swipe for more). Each card: city, local date, 24-hour time,
   time difference from the iPad, temperature in °F, condition, high/low, and an animated sky
   (sun, moon and stars, clouds, rain, snow, storm, fog; day/night/dusk).
   - Add a city: last card, **Add city**, search by name.
   - Remove: long-press any card, tap the **−**, then **Done**.
   - Cities are saved on the iPad (localStorage).
   - Data: [Open-Meteo](https://open-meteo.com/) forecast + geocoding, refreshed every 10 min.
2. **Flights** — live map of traffic within ~30 miles of a home airport, **JFK** or **HKG** (buttons under the legend;
   tap the active one to reset the view), with a list of all flights and that airport's arrivals and departures.
   - Airline badge + flight number from the ADS-B callsign (e.g. `DAL425` → DL 425, Delta).
   - Tap a plane or a row for details (route, model, altitude, speed, vertical rate, distance, registration).
   - **Follow** on the detail card keeps that plane centred (zoomed to ~10 mi), draws its track since take-off
     (adsb.lol trace, via the proxy) and a dashed projected path: great circle to its destination when the route is known,
     otherwise 10 minutes straight ahead. Keeps following outside the 30 mi area. Drag the map to pause for 5 s;
     tap Following or close the card to stop.
   - Data refreshes every 15 s; planes move smoothly between updates.
   - Data: free ADS-B from [adsb.lol](https://adsb.lol), through a small proxy (see below).
     Routes from the adsb.lol route API (via the proxy), falling back to [adsbdb](https://www.adsbdb.com).
   - "JFK traffic" is a best guess: a known route to/from JFK, otherwise a plane low and lined up with JFK
     (descending toward it = arriving, climbing away = departing). Everything else shows as grey "Other".
   - Map: OpenStreetMap (CSS-darkened) Canvas (no key). Leaflet 1.9.4 is vendored in `vendor/leaflet`.

## Other behaviour

- Keeps the screen awake (Screen Wake Lock) while open.
- Checks `version.txt` every 15 min and reloads itself when it changes, so a new push shows up on its own.
  When you change something, bump the number in `version.txt` and the `?v=` numbers in `index.html` to match.
- Reloads once a day at 03:30 to stay fresh.

## Hosting (GitHub Pages)

Settings → Pages → Build and deployment → Source: **Deploy from a branch**, Branch: **main**, folder **/ (root)** → Save.
The site appears at `https://<user>.github.io/ipaddashboard/` after a minute.

## Flight data proxy (one-time, free)

The adsb.lol API doesn't send CORS headers, so a web page can't read it directly. (Tested Dec 2026: airplanes.live
now needs an API key; OpenSky, adsb.fi and public CORS proxies are blocked or need keys.) A free Cloudflare Worker fixes it:

1. Sign up at https://dash.cloudflare.com/sign-up (free plan).
2. Workers & Pages → Create → **Create Worker** (Hello World) → name it e.g. `desk-adsb` → Deploy.
3. **Edit code** → replace everything with `proxy/worker.js` from this repo → Deploy.
4. Copy the Worker URL (like `https://desk-adsb.<you>.workers.dev`) into `adsbProxy` in `js/config.js`, and bump `version.txt`.

When `proxy/worker.js` changes (e.g. the Hong Kong page added adsb.fi and OpenSky), paste the new file into the Worker again and Deploy.
Around Hong Kong the page merges adsb.lol + adsb.fi + OpenSky (OpenSky polled every 4 min: its free anonymous tier allows only a few hundred requests a day).

Free plan: 100,000 requests/day; the dashboard uses about 6,000/day if left on the JFK page 24 h.

## Install on the iPad

Open the Pages URL in Safari → Share → **Add to Home Screen** → Add. Launch it from the Home Screen icon (full screen, no Safari bars).
For a desk display also set Settings → Display & Brightness → Auto-Lock → Never (the app also asks iPadOS to keep the screen on).

## Run locally

Any static server, e.g. `python3 -m http.server` in this folder, then open http://localhost:8000.
