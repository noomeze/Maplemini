# MapleStory Mini

Browser-based MapleStory-inspired mini game. Serve it over HTTP/HTTPS (GitHub Pages is supported); opening `index.html` directly with `file://` will not work because the project uses JavaScript modules.

## Project files

- `index.html` — game page and interface
- `style.css` — shared page styles
- `main.js` — game logic, Firebase Auth and Firestore integration
- `config.js` — game configuration, maps, classes, items and VIP perks
- `town.js` — town map and multiplayer-town module
- `effects.js` — pixel effects and synthesized audio
- `firestore.rules` — Firestore Security Rules source; publishing this file to GitHub does not deploy it to Firebase
- `scripts/validate-project.mjs` — dependency-free static project checks
- `tests/firestore-rules.test.mjs` — Firestore Emulator tests for privacy, GM gift authorization and recipient claims
- `firebase.json` / `package.json` — emulator and test configuration
- `.github/workflows/validate.yml` — GitHub Actions syntax, static and Firestore Rules validation

## Firebase setup and security

The front end uses Firebase Authentication and Firestore. It also calls the existing callable functions `submitVipSlip` and `adminGrantVip`. Their deployed Cloud Functions source is not included in this repository, so their implementation and server-side authorization cannot be audited here.

The tracked `firestore.rules` file is the rules source available for review. Player-private documents are readable only by their owner and the GM; the public player roster is stored separately in `public_players` with display-only fields. Confirm that the exact same rules are deployed in Firebase Console before relying on them. Firestore Rules are not deployed by GitHub Pages.

Gift policy: only the verified GM account can issue gifts to a recipient UID. Players can receive and claim gifts addressed to their own UID; there is no player-to-player gifting or trading feature.

The current game economy still stores several inventory and progression fields in a client-writable player document. Do not enable real-money gem purchases or treat client-side balances as tamper-proof until grants, spending and rewards are enforced by trusted server-side code and tested against the deployed rules.

## Validation

Every pull request targeting `main` and pushes to `main` run JavaScript module syntax checks, static project checks, and Firestore Security Rules tests against the local Firebase Emulator through GitHub Actions. These checks do not replace browser/device testing or testing against the actual deployed Firebase project.
