# Kings app: full plan (written 8 Dec 2026)

Repo: https://github.com/lOst-aStra/Mistral-Kings  (public, 1 commit at time of analysis)
Goal: turn the prototype into a product-ready, monetized Android app. Keep the current calm look (cream background, serif titles, pastel regions) and add what makes it feel like a genuine app.

## 1. Decisions already made
| Topic | Decision |
|---|---|
| Monetization | **Freemium**: free with light ads + one-time "Remove ads" purchase (+ Restore purchases) |
| Platform | Android first (iOS later needs a Mac + Apple developer account) |
| Work split | **Claude** = fragile / high-thinking files + main UI/UX and design. **Harness** (Android AI agent) = minor changes and native plumbing. **User** = accounts and store assets |
| Loading screen | About 1 second, branded, theme-aware, never blocks on ads |
| Handoff | Claude gives whole-file replacements + HANDOFF.md; harness commits and builds |

## 2. Verified facts about the repo (read from the code)
- Game = one file `index.html` (about 34 KB): engine script (`<script id=eng>`) + game script. `web/index.html` is an identical copy and is what Capacitor ships (`webDir: web`). `backup/` holds an older copy (31 KB).
- Capacitor **9.0.0** (`^9.0.0`), `applicationId com.kings.game` (placeholder, **permanent once published**), minSdk 26, compileSdk and targetSdk 37, release `minifyEnabled true`, no signing config, versionCode 1.
- `MainActivity` only enables edge-to-edge. Manifest declares only INTERNET and `allowBackup=true`. No Capacitor plugins installed. Default Capacitor splash image (`splash.png`).
- Saves, settings and stats use `localStorage`. `sw.js` is a network-first service worker (PWA offline cache).
- Already built: seeds (`N-D-seed`, e.g. `10-H-48213`), undo, auto-dots, hint with Explain + Apply (7 named techniques), error highlighting, Web Audio sounds, vibration, light/dark/auto theme, best time per size and difficulty, keyboard play and ARIA labels, reduced-motion support.

## 3. Generator facts (measured on 8 Dec 2026)
Method: cloned the repo and ran the real engine in Node.js 22 on one server CPU core, about 395,000 seeds across all 32 size/difficulty combinations. Phone speeds were NOT measured.

**How it works**
- Deterministic: same size + difficulty + seed gives the identical puzzle. The engine never calls `Math.random` or `Date`.
- Seed string `"N-D-seed"` is hashed to 32 bits and feeds Mulberry32 (a small PRNG, pseudo-random number generator). Ceiling is about 4.29 billion streams per combination.
- The Random button picks seeds 1 to 99,999. 8 sizes (5 to 12) x 4 difficulties = 32 combinations.
- Typed seeds are up to 14 characters. A failed typed seed shows "No puzzle found" (never observed).

**Reliability:** 0 generation failures, 0 uniqueness or validity errors in the sample (independent solver: exactly one solution, connected regions, fully solved by the technique ladder).

**Duplicate boards among seeds** (by region layout; colours may differ; mirrors count as different)
| Grid | Easy | Medium | Hard |
|---|---|---|---|
| 5x5 | 49% of seeds repeat a board (about 50.8k distinct of 100k) | 12% | 3.7% |
| 6x6 | 2.2% | 0.1% | 0.02% |
| 7x7 and up | none seen | none seen | none seen |
Hell 5x5 to 7x7: only about 200 to 370 samples, no duplicates, too few to judge.

**Difficulty meaning (hardest technique needed)**
| Level | Hardest technique |
|---|---|
| Easy | forced singles only (100% of boards) |
| Medium | region-to-line (about 85%) or line-to-region |
| Hard | group confinement or adjacency contradiction (mostly adjacency) |
| Hell | always includes a forcing chain (technique 7) |
Technique ladder: 1 Forced single, 3 Region to line, 4 Line to region, 5 Group confinement, 6 Adjacency contradiction, 7 Forcing chain.

**Generation speed, average ms per puzzle (server CPU; phones will be slower)**
| Size | Easy | Medium | Hard | Hell |
|---|---|---|---|---|
| 5 to 8 | 1 to 2 | 2 to 3 | 2 to 5 | 37 to 58 |
| 9 | 2 | 5 | 10 | 82 |
| 10 | 2 | 6 | 28 | 318 |
| 11 | 3 | 8 | 90 | 325 |
| 12 | 3 | 12 | 557 | 1673 |
12x12 Hard and Hell samples were small (13 and 5 puzzles). Treat as rough; test on real phones.

**Consequences**
1. Ship pre-generated, curated puzzle packs for big boards (12x12 is only about 400 bytes per puzzle): instant start, quality control, reliable daily puzzle.
2. Hard/Hell use `Math.exp` and `Math.log`, which JavaScript engines may round differently, so the same seed could differ across platforms. Fine on Android WebView; for shared seeds across iOS/Android and for the daily puzzle, ship data.
3. 5x5 and 6x6 Easy/Medium/Hard repeat boards. Use packs of unique puzzles there.
4. Easy is forced singles only: very easy. Consider re-tuning.

## 4. Gemini's checklist vs your actual code
(Gemini mentioned "Queens" and a "pixel-art generator"; neither exists in this repo.)
| Item | In code now? | Verdict |
|---|---|---|
| Drag-to-mark | No | **Do it.** Also replace the double-tap trick (first tap acts, then is reverted if a second tap follows) |
| Checkpoints | No (linear Undo only) | Do later; snapshot kings + dots |
| Error highlight | Yes (red cells, shake, sound) | Done; optional Check button |
| Colourblind mode | No | **Do it** (12 pastel regions rely on colour only) |
| Zoom/pan | No | Optional; a 12x12 cell is about 28 px on a 360 px phone (below the usual 44 to 48 px target). Enlarge the board + drag-marking first |
| Daily challenge + streak | No | **Biggest retention lever**; date seed works offline (ship data for cross-platform safety) |
| Stats | Partial | Add streaks, averages, no-hint solves |
| Share | Seed text works | Add share button + emoji card now; link sharing needs a domain + Android App Links later |
| Learn tab | Hint engine has 7 named techniques | Strong differentiator |
| Haptics/sound/dark mode | Yes | Upgrade haptics to the native plugin |

## 5. Known issues to fix
1. No Android back-button handler (default likely exits the app mid-game).
2. Possible light flash at launch for dark-mode users (theme applied after load).
3. Tutorial step 3: `E('p','<small>...')` passes the text as a CSS class, so it never shows.
4. `navigator.vibrate` may fail in the APK (only INTERNET permission declared).
5. 12x12 cells about 28 px on a 360 px phone.
6. Saves only in `localStorage` (can be wiped; use Preferences + versioned schema).
7. Three copies of `index.html` (root, `web/`, `backup/`).
8. Generic `applicationId com.kings.game` and app name "Kings": check Play Store for collisions.
9. `sw.js` is unnecessary inside the native app (keep for the PWA).

## 6. Plan
```
P0 Foundations -> P1 App UI/UX + gameplay -> P2 Content + retention -> P3 Money -> P4 Release
```
| Batch | Claude (web layer) | Harness (native layer) |
|---|---|---|
| **1 Foundation + new shell** | Source folder + build step outputting `web/`; engine moved unchanged (guard below); 1-second loading screen; new Home (Continue, Daily, Stats, Settings), Settings, Win screens; back-button, dark-flash, tutorial fixes | Install `@capacitor/app, haptics, preferences, share, status-bar` (+ splash); set final app name and ID; adaptive icon + native splash; delete `backup/`; debug APK on a real phone |
| **2 Gameplay + retention** | Drag-mark, new tap model, colourblind patterns, bigger touch targets, checkpoints, stats + streaks, puzzle packs + progression, daily puzzle, share card, playable tutorial, Learn tab | `cap sync`, test small and large phones, measure 12x12 speed |
| **3 Money** | Ad rules, Remove-ads state + restore, consent screens, test-ad stubs | AdMob + billing plugin install, manifest AdMob app ID, Play Console product, test purchases |
| **4 Release** | Polish, bug fixes | Signed AAB, internal -> closed -> production tracks |

**Loading flow**
```
Icon tap -> system splash (brand colour + crown) -> in-app screen (same colours, about 1 s, never waits on ads) -> Home
```

## 7. Monetization (freemium)
- Ads: no ads on the board or in the first session; interstitial only after a solved puzzle with a cooldown; rewarded ads for extra hints. Starting values to tune later.
- Remove ads: one-time purchase + Restore purchases; entitlement stored locally (no server validation at first).
- Consent: AdMob needs EU/UK consent via UMP (User Messaging Platform). Privacy policy page + Play Data Safety form required. Digital purchases must use Google Play Billing.
- Plugin compatibility with Capacitor 9, checked on the npm registry 8 Dec 2026:
  - `@capacitor-community/admob` 9.0.0 (peer `@capacitor/core >=9.0.0`)
  - `@revenuecat/purchases-capacitor` 15.1.0 (peer `>=8.0.0`)
  - `@capgo/native-purchases` 9.0.0 (peer `^9.0.0`)
  - `cordova-plugin-purchase` 13.20.0
  - official `@capacitor/app, haptics, preferences, share, splash-screen, status-bar` at 9.x
- Competitive note: many Queens-style clones exist. Differentiators: calm look, explained hints with named techniques, guaranteed unique/no-guess boards, seeds + daily. Don't use "Queens" or LinkedIn branding. Not legal advice.

## 8. Release requirements and schedule risk
- Personal Play developer accounts created after 13 Nov 2023 must run a closed test with at least 12 testers opted in for 14 continuous days before applying for production. Organization accounts are exempt but need a D-U-N-S number (can take up to about 30 days). Source: https://support.google.com/googleplay/android-developer/answer/14151465
- Plan about 3 weeks from first upload to public launch. **Create the Play Console account early and start the closed test as soon as a build is stable.**
- Also needed: signing key (Play App Signing), AAB (Android App Bundle) build, content rating questionnaire, privacy policy URL, Data Safety form. Check the current target-API rule at submission time (project targets 37 now).

## 9. Ownership and handoff
| Owner | Files / areas |
|---|---|
| **Claude** | Engine, game logic (input, undo, checkpoints, hints), saves/stats/streaks, daily + share, ad-frequency and purchase-state logic, all screens, CSS/themes, puzzle packs, engine tests |
| **Harness** | `package.json` plugins, `capacitor.config.json`, `AndroidManifest.xml`, `build.gradle` (versionCode, signing), `strings.xml` (AdMob app ID), ProGuard, icons + native splash images, `npx cap sync`, copying build to `web/`, deleting `backup/`, `.gitignore`, building APK/AAB, device testing |
| **User** | Play Console account, AdMob account + ad unit IDs, privacy policy page, store listing + screenshots, testers |
Rules: one owner per file; Claude delivers whole-file replacements + HANDOFF.md (exact commands + "you should see" checklist); harness commits, builds, and reports errors/logcat/screenshots; harness does not edit Claude-owned files; Claude re-clones the public repo to review harness changes. Claude cannot build or run Android (no SDK/Gradle access) and never claims native features are tested.

## 10. Open items
- Final app name and `applicationId` (permanent after publishing; swap consistently in `build.gradle`, `capacitor.config.json`, `strings.xml`, Java package folder, `MainActivity` package before first publish).
- Play Console account: type (personal or organization) and creation date.
- AdMob account + ad unit IDs; privacy policy hosting; icon/brand assets.

## 11. Test tools (included in project files)
- `engine-tools.js` (Node 18+, no dependencies) and `golden-engine-baseline.json` (6,933 fingerprints from the current engine, recorded 8 Dec 2026).
```
node engine-tools.js check    index.html golden-engine-baseline.json   # about 90 s; must print RESULT: PASS
node engine-tools.js stats    index.html 12 X 20 50                    # speed + verification for one size/difficulty
node engine-tools.js snapshot index.html new-golden.json               # only when an engine change is intentional
```
- **Regression guard:** run `check` after ANY engine change or refactor. It must PASS (identical boards for the fixed seeds) before handoff. Verified on 8 Dec 2026: PASS on the unchanged engine; FAIL (exit code 1) when one engine constant was altered.
- `<engine>` can be `index.html` or a plain-script `.js` defining `gen, mk, grade, alt, nb4` at top level; if the engine becomes an ES module, add a small wrapper exposing those names.

## 12. Status
Analysis and plan are done; decisions above are locked. Batch 1 not started. Open: final app name and applicationId.
