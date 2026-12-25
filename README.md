# Sloth-fitness

A gym and cardio tracker that installs to a phone's home screen and works offline.
Plain HTML, CSS and JavaScript: no build step and no server of its own. Signing in is optional; it syncs through Firebase.

- `catalog.js`: the built-in exercises
- `core.js`: data model and statistics. New logs start empty, on the Glacier skin
- `charts.js`: SVG charts
- `skin.js`: the skins people choose between; their colours are at the top of `app.css`, their pictures in `skins/`
- `app.js`: screens and actions
- `sloth.js`: the sloth, its movements, and which one each exercise uses
- `heads.js`: the cartoon heads people pick for the group
- `cloud.js`: accounts, syncing, the group and steps
- `firestore.rules`: who can read what. Paste it into Firebase with the real emails in place of the examples; never commit those
- `vendor/`: the Firebase library, 13.5.1
- `sw.js`: offline cache. **Bump `VERSION` here and `APP_VERSION` in `app.js` with every release**, or phones keep the old files.

Run it locally with `python3 -m http.server`, then open http://localhost:8000.
Host it on any static site with HTTPS, such as GitHub Pages.

Logs live in the browser's storage on the phone, and in the person's account once they sign in. Never commit a backup file: `*.json` is ignored.
