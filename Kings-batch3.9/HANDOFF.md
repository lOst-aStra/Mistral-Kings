# HANDOFF: Batch 3.9 (polish before release)

App "Kings: Logic Puzzle", applicationId `com.lostastra.kings`. APP_VER 0.5.0, storage SCHEMA 5. Capacitor 9.
**`dist/` in this zip is a TEST build made with `--no-fonts` (no bundled fonts). Rebuild before shipping (step 3).**
`src/engine.js` is byte-identical to Batch 3 (sha256 `d9514719...fc1e`; `build.js` refuses to build otherwise).

## What is in the zip
| Path | What |
|---|---|
| `src/` | all source. `engine.js` untouched. New: `ledger.js dates.js backup.js entitlement.js migrate.js qrpack.js victory.js pat.js share.js sha.js qr-lib.js` (QR encoder, MIT, credited inside). Changed: `app.js app.css index.template.html money.js packs.json` |
| `src/fonts/` | EMPTY on purpose: the harness fills it (step 1) |
| `build.js` | joins everything into `dist/index.html` |
| `tests/` | `node tests/run-all.js` (see `tests/README.txt`) |
| `tools/gen-daily.js` | the one-off script that appended the new daily puzzles (kept for the record) |
| `website/` | only `privacy.html` changed (backup file and share picture mentioned) |
| `GOOGLE-PLAY-GUIDE.md` | step by step from test ads to production |

## Harness steps
1. **Fonts** (free, SIL Open Font License). In any scratch folder:
   ```
   npm init -y
   npm i @fontsource-variable/manrope@5 @fontsource/fraunces@5
   cp node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2  <project>/src/fonts/manrope.woff2
   cp node_modules/@fontsource/fraunces/files/fraunces-latin-600-normal.woff2          <project>/src/fonts/fraunces-600.woff2
   cp node_modules/@fontsource/fraunces/files/fraunces-latin-700-normal.woff2          <project>/src/fonts/fraunces-700.woff2
   cp node_modules/@fontsource-variable/manrope/LICENSE                                <project>/src/fonts/OFL-Manrope.txt
   cp node_modules/@fontsource/fraunces/LICENSE                                        <project>/src/fonts/OFL-Fraunces.txt
   ```
   (These are the exact files Claude tested with: 5.3.2 of both packages.)
2. Copy `build.js src tests tools website` over the project. Do not edit them.
3. Build. **Test build** (test ads, real fonts): `node build.js`. **Play Store build** (REAL ads, real fonts): `node build.js --live-ads`.
   - It prints `ads=TEST|LIVE fonts=embedded` and writes `dist/build-info.json`. Settings shows "test ads" next to the version only in a test-ads build.
   - It stops with a clear message if fonts are missing, an old font stack is left, a character is not covered by the fonts, the engine changed, or a script does not compile.
4. `npm install @capacitor/filesystem@^9` (the only new plugin; used for the share picture and the backup file, both written to the cache folder).
5. `app/build.gradle`: `versionCode 7`, `versionName "1.5"`. (The uploaded file said 6 / "1.4".)
6. Copy `dist/index.html` to `web/index.html`, `npx cap sync android`, build a debug APK AND a minified release build.
7. Check in `node_modules` (report, do not edit):
   - `@capacitor/filesystem`: `writeFile` accepts `{path, data, directory:'CACHE', encoding:'utf8'}` and `getUri({path, directory:'CACHE'})` returns `{uri}`.
   - Android `res/xml/file_paths.xml` has a `<cache-path>` entry (Capacitor's default has one), so the Share sheet can open the cache file.
   - `@capgo/native-purchases`: the exact parameter name of `acknowledgePurchase` (the grep showed the method but not its argument). The app sends `{purchaseToken, transactionId}` (both, same value) and falls back to `finishTransaction`. Also whether a purchase object carries `signature` / `originalJson` (optional: only needed for the signature check, which is NOT built).
8. Optional Android Auto Backup (read before doing it). The manifest has `allowBackup="true"` and no rules, so Android may copy the app's web storage to the user's Google account, including the cached `ent` and `money` keys. That is harmless: `ent` is only a cache, Google Play is re-asked at every start and when the app returns to the front. Auto Backup cannot exclude single keys; it can only exclude the whole web storage folder, which also stops automatic progress restore on a new phone (the manual Back up / Restore backup in Settings still works). If you still want that:
   `res/xml/backup_rules.xml`
   ```xml
   <?xml version="1.0" encoding="utf-8"?>
   <full-backup-content><exclude domain="root" path="app_webview"/></full-backup-content>
   ```
   `res/xml/data_extraction_rules.xml`
   ```xml
   <?xml version="1.0" encoding="utf-8"?>
   <data-extraction-rules>
     <cloud-backup><exclude domain="root" path="app_webview"/></cloud-backup>
     <device-transfer><exclude domain="root" path="app_webview"/></device-transfer>
   </data-extraction-rules>
   ```
   and in `<application ...>`: `android:fullBackupContent="@xml/backup_rules" android:dataExtractionRules="@xml/data_extraction_rules"`. Not tested by Claude. Recommended: do nothing.
9. Run `node tests/run-all.js` (about 3 minutes). It must end with `ALL TESTS PASSED`.

## You should see (real phone)
Look, motion
- [ ] Letters look the same as on any other phone (Manrope for text, Fraunces for titles and the timer). The timer digits do not jiggle.
- [ ] Buttons: no shrinking. A soft wash appears where the finger lands, the button settles about 1 px and springs back. Dark buttons get a light wash. Round icon buttons get a round highlight.
- [ ] Switches: the thumb stretches while pressed, glides with a little spring, the green fills outward from the thumb, a light haptic tick. Segmented controls (Theme, Level, Tap order...) have a pill that slides.
- [ ] With Android "Remove animations" on: no motion, still readable.
New puzzle / board
- [ ] New puzzle has no "Puzzle pack" card, no "Puzzle X of 50" anywhere (New puzzle, Home Continue, win screen), and the space is evenly spread.
- [ ] Colour patterns on: the stripes, checks and grids run unbroken across cells and across the board (no restart at each cell, green and yellow included), in portrait and landscape, light and dark.
Settings
- [ ] Landscape: three columns, nothing scrolls, Remove ads and Restore purchases side by side in the middle column, version line small at the bottom of the right column.
Daily
- [ ] Only today has a Play button. Past days are inert (tick if solved, dim if missed), future days show a lock. Start a daily, close the app, set the phone clock to tomorrow, open the app: the old daily is gone from Continue.
Share
- [ ] Win screen > Share opens the share sheet with a picture: title, coloured unsolved board, "10x10 - Hard - time 04:12", seed code and a QR. Send it to a second phone: scanning the QR (or pasting the QR's text into New puzzle) opens the exact same board.
- [ ] New puzzle > paste a full shared code (`K1|...`) into the seed box > Start puzzle: opens that board.
Backup
- [ ] Settings > Back up > share sheet with `kings-backup-YYYY-MM-DD.json` (save to Drive or send to yourself). Play a puzzle, then Settings > Restore backup > pick the file: a summary appears, Restore replaces progress. Pick a damaged or unrelated .json file: a clear message, nothing changes.
Win
- [ ] About 2.6 s: crowns get gold rings, regions glow in turn, a gold sheen sweeps the board, crowns lift, a few gold specks, the board shrinks up and the card rises with the time counting up. Tap during it: jumps to the card. Soft 3-note chime and haptics. Landscape: card beside the board (summary left, buttons right). Dark theme looks right.
- [ ] Hidden: Settings, long-press the version line (about 1 s) replays the win animation on a sample board.
Money
- [ ] Settings > Purchases > Restore purchases shows a clear message in every case (see the purchase script). Test ads still show with `node build.js` (never with real ads on your own phone).

## Purchase test script (Play licence tester, app installed from Play internal testing)
Prerequisites: product `remove_ads` active, your Google account in Play Console > Settings > License testing, app installed from the Play internal-test link (a sideloaded APK cannot buy).
1. **Buy.** Remove ads > Buy. Ads gone, Settings shows "Ads removed", Hint says 20 a day.
2. **Kill and reopen.** Still removed.
3. **Uninstall, reinstall from Play.** Fresh app: ads on for about a second, then removed automatically. Restore purchases also says "Purchase restored".
4. **Second phone, same Google account.** Install: removed automatically; Restore purchases works. Progress is NOT shared between phones except via Back up / Restore backup.
5. **Airplane mode.** Reopen: still removed. Restore purchases: "Cannot reach Google Play right now. Nothing was changed." Still removed.
6. **Refund / cancel** the test order in Play Console (Order management; if it is not offered for test orders, mark this step "not done"). Reopen online: still removed (one negative answer never revokes). Reopen again after 24 hours or more: ads return and Restore says "No purchase found". Buying again works.
7. If your Play version offers the slow test card ("approves after a few minutes"): buy with it. The app says the purchase is pending and keeps the ads; when Google approves, the next start or Restore removes them.
Send back anything that differs, with screenshots.

## What Claude could NOT verify (needs a phone or Play)
- Real Android WebView rendering, animation smoothness and "feel" (tested only in desktop Chromium, headless).
- The Android share sheet, the file chooser, Filesystem/Share plugin behaviour, haptics, the back button.
- Real Google Play Billing (all purchase logic is tested with a mocked plugin), the exact `acknowledgePurchase` argument name, signature checking (not built).
- Real ads, consent screens (UMP), app-ads.txt crawling.
- Phones other than the one in the screenshots (no small-screen testing was done, as requested).
Everything else (generator ledger, backup, migration, entitlement rules, daily dates, QR, victory timeline) is covered by `tests/`.

## Release switch (ads)
The source keeps `const ADTEST=true;` in `src/money.js`. Do NOT edit it. `node build.js --live-ads` turns it into `false` in the built file only. Never tap your own real ads; use test ads on your own phone. Details in `GOOGLE-PLAY-GUIDE.md`.

## Data safety notes
- Saves migrate 4 to 5 automatically: a snapshot of every key is taken first (kept for 2 clean launches), steps can repeat safely, nothing unknown is deleted, a failure puts everything back.
- Backup contains: settings, selection, stats, progress, daily, current game, no-repeat ledger. It never contains the purchase (`ent`, `money`), the clock guard (`dmax`) or snapshots.
- A restore keeps a snapshot, sets a flag, writes, clears the flag, reloads. If the app dies in the middle, the next start rolls back.
