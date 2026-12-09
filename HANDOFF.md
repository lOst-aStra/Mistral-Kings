# HANDOFF: Batch 1 (Foundation + new shell)
Written 8 Dec 2026 by Claude. Claude could NOT build or run Android, so every "native" line below is untested until you run it.
Rule: do not edit the Claude-owned files listed at the bottom. Send errors, logcat and screenshots back instead.

## What is in the zip (unzip at the repo root)
```
src/engine.js            puzzle engine, byte-for-byte the old one (do not edit)
src/app.js               game + all screens
src/app.css              look and themes
src/index.template.html  page skeleton
build.js                 joins src/ into ONE file: dist/index.html
engine-tools.js          engine tests (already in the project files)
golden-engine-baseline.json   6,933 fingerprints from the old engine
icons/kings-icon-dark.svg, kings-icon-light.svg   crown-only icon, user picks one
dist/index.html          already-built result (rebuild with build.js if in doubt)
```

## Steps (in this order)
1. Unzip into the repo root. Nothing under `android/` is touched.
2. `node build.js`
   You should see: `Built dist/index.html (40.0 KB), engine sha256 58b2cd5dd393 (verified)`
3. `node engine-tools.js check dist/index.html golden-engine-baseline.json`  (about 90 s)
   You should see: `RESULT: PASS - identical boards`. If it prints FAIL, stop and report.
4. Copy `dist/index.html` over BOTH `web/index.html` and the root `index.html` (keeps the PWA copy identical). Delete `backup/`.
5. Install plugins (official, 9.x): `npm i @capacitor/app @capacitor/haptics @capacitor/share @capacitor/preferences @capacitor/status-bar @capacitor/splash-screen`
   Batch 1 code uses App (back button), Haptics and Share. Preferences and status-bar are installed for Batch 2.
6. Names: app name `Kings: Logic Puzzle`; applicationId `com.lostastra.kings`. Change it everywhere in one go: `build.gradle` (namespace + applicationId), `capacitor.config.json` (appId, appName), `strings.xml`, the Java package folder, the `package` line in `MainActivity`, then check the manifest. It is permanent once published.
7. Icon + native splash from the SVG the user chose. Background colours: dark icon `#161b22`, light icon `#f5f1ed`. The SVGs are full-bleed squares with the crown inside the adaptive-icon safe zone, so use them as foreground+background or a flat image.
8. Remove the white flash: set the native window/splash background to `#f5f1ed` (day) and `#161b22` (night, `values-night`). The web page already picks light or dark before its first paint; the native side must match.
9. `npx cap sync android`, build a debug APK, install on a real phone.

## "You should see" checklist (please send a result for every line)
- [ ] Launch: system splash (brand colour + crown), then an in-app crown + "Kings" for about 1 second, then Home. Phone in dark mode: NO white flash.
- [ ] Very first launch only: a "How to play" pop-up opens after about 1 s. On step 3 a small line "Tap a cell to cycle: empty → dot → king → empty" is visible under the little grid (it was invisible before).
- [ ] Home buttons: Play, Daily puzzle (dimmed, "Soon"), How to play, Stats, Settings. After leaving a puzzle unfinished, "Continue" appears at the top.
- [ ] Android BACK button: in a puzzle it opens the Paused menu; pressing it again resumes. From Settings, Stats, New puzzle and Solved it goes to Home. On Home it closes the app. The app must never close in the middle of a puzzle.
- [ ] Haptics: tapping cells buzzes; Settings shows Haptics "On" (not "Not supported").
- [ ] Solve a 5x5 Easy: after about 1 s the Solved screen shows time, seed code and (first time) "New best time". Share opens the Android share sheet with text containing the code (e.g. `5-E-123`). Next puzzle starts a new board of the same size.
- [ ] Status bar and gesture bar do NOT overlap the top bar or bottom buttons on any screen (screenshots of Home, a 12x12 puzzle, Settings).
- [ ] Rotate to landscape during a puzzle; layout still fits.
- [ ] Update test: if an older build with saved progress is on the phone, install over it. Continue, Stats and Settings must still be there (same storage keys, no data lost).

## What to send back if something fails
Screenshot + `adb logcat | grep -i -E "capacitor|chromium|console"` around the failure.
Most likely risk: the web code talks to the plugins with `Capacitor.registerPlugin('App'|'Haptics'|'Share')` (no bundler). If BACK, buzzing or Share do nothing, tell Claude; the fix is on the web side.

## Facts for reviewers
- Old saves: same localStorage keys and shapes (`set`, `stats`, `game`, `htp_seen`). One new key: `schema` = 1.
- The service worker is no longer registered inside the native app (only in a normal browser/PWA). `sw.js` itself is unchanged.
- Safe areas use `env(safe-area-inset-*)` with a fallback to the `--safe-area-inset-*` variables that Capacitor's system-bars handling can inject. Untested on a device.
- Daily puzzle is a visible placeholder (toast "coming in the next update"). Tap model, tutorial content and hints are unchanged; they change in Batch 2.
- To change the engine on purpose: run the golden check, then `node build.js --allow-engine-change`, then re-record the baseline. Otherwise build.js refuses.

## Ownership (one owner per file)
Claude: `src/*`, `build.js`, `dist/index.html`, `engine-tools.js`, `golden-engine-baseline.json`, `icons/*`.
Harness: everything under `android/`, `package.json`, `capacitor.config.json`, copying the build to `web/` and root, deleting `backup/`, `.gitignore`.
