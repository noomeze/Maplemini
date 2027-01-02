# MapleStory Mini — complete front-end project

## Files
- `index.html` — complete game page and UI
- `style.css` — original page styles extracted from the full HTML
- `main.js` — game logic, Firebase Auth/Firestore/Functions integration
- `config.js` — game configuration and data
- `town.js` — town map and multiplayer-town module
- `effects.js` — pixel skill effects and synthesized audio engine

## Deploy to GitHub Pages
Keep all six files in the repository root, preserving these exact names.
The project uses JavaScript ES modules, so it must be served over HTTP/HTTPS
(e.g. GitHub Pages), not opened directly using `file://`.

## Important Firebase note
The browser code calls existing Firebase Cloud Functions such as `saveGame`,
`loadGame`, `submitVipSlip`, and admin/gift functions. Their server-side source
and Firebase security rules were not included in the files available for this
package. This ZIP contains the complete front-end files recovered from the
provided project, but it does not recreate or deploy missing backend functions.

## Module relationships
- `index.html` loads `main.js`
- `main.js` imports `config.js`, `effects.js`, and `town.js`
- `effects.js` and `town.js` import `TOWN_MAP_ID` from `config.js`
