# Training Log

A gym and cardio tracker that installs to a phone's home screen and works offline.
Plain HTML, CSS and JavaScript: no build step, no server, no accounts.

- `core.js`: data model and statistics
- `charts.js`: SVG charts
- `app.js`: screens and actions
- `holiday.js`: holiday mode, the Australia theme (its colours are at the end of `app.css`)
- `sw.js`: offline cache. **Bump `VERSION` here and `APP_VERSION` in `app.js` with every release**, or phones keep the old files.

Run it locally with `python3 -m http.server`, then open http://localhost:8000.
Host it on any static site with HTTPS, such as GitHub Pages.

Logs live in the browser's storage on the phone. Never commit a backup file: `*.json` is ignored.
