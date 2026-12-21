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
2. **JFK flights** — live map of traffic within ~30 miles of JFK, with a list of JFK arrivals and departures.
   - Airline badge + flight number from the ADS-B callsign (e.g. `DAL425` → DL 425, Delta).
   - Tap a plane or a row for details (route, altitude, speed, aircraft, vertical rate, distance, registration).
   - Data refreshes every 15 s; planes move smoothly between updates.
   - Data: free ADS-B feeds, tried in order: [adsb.lol](https://adsb.lol), [airplanes.live](https://airplanes.live),
     [OpenSky](https://opensky-network.org). Routes from the adsb.lol route API, falling back to [adsbdb](https://www.adsbdb.com).
   - "JFK traffic" is a best guess: a known route to/from JFK, otherwise a plane low and lined up with JFK
     (descending toward it = arriving, climbing away = departing). Everything else shows as grey "Other".
   - Map: © OpenStreetMap contributors, © CARTO. Leaflet 1.9.4 is vendored in `vendor/leaflet`.

## Other behaviour

- Keeps the screen awake (Screen Wake Lock) while open.
- Checks `version.txt` every 15 min and reloads itself when it changes, so a new push shows up on its own.
  Bump the number in `version.txt` when you change something.
- Reloads once a day at 03:30 to stay fresh.

## Hosting (GitHub Pages)

Settings → Pages → Build and deployment → Source: **Deploy from a branch**, Branch: **main**, folder **/ (root)** → Save.
The site appears at `https://<user>.github.io/ipaddashboard/` after a minute.

## Install on the iPad

Open the Pages URL in Safari → Share → **Add to Home Screen** → Add. Launch it from the Home Screen icon (full screen, no Safari bars).
For a desk display also set Settings → Display & Brightness → Auto-Lock → Never (the app also asks iPadOS to keep the screen on).

## Run locally

Any static server, e.g. `python3 -m http.server` in this folder, then open http://localhost:8000.
