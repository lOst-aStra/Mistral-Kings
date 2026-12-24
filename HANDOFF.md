# HANDOFF: release 0.6.0 (test-ads APK)

App `com.lostastra.kings`. APP_VER 0.6.0, versionCode 8, versionName "1.6", SCHEMA 5.
**Harness: run the commands. Do not edit any file.** If a step fails, stop and send back the full error text.

## What changed
| Item | Change | Files |
|---|---|---|
| Timer digits overlap | digit slots widened to fit the title font; they grow instead of overlapping | app.css |
| Large system font | app text stays at 100% on every phone | MainActivity.java |
| Privacy policy, How to play | centred; smaller help icon | app.css |
| Checkpoint label | stays inside its button | app.css |
| Status / navigation bar icons | follow the app theme | MainActivity.java, KingsPlugin.java, app.js |
| QR scanner | new button on New puzzle: camera + Import image | scan.js, KingsPlugin.java, template, css |
| Other spacing | shorter seed placeholder; long hints scroll; version line can wrap | template, app.css |
| Camera permission | asked only on tapping scan; camera optional | AndroidManifest.xml |
| QR reading | ZXing 3.5.3 (Gradle dependency, runs on the phone) | build.gradle, proguard-kings.pro |

No change to `engine.js` (the build checks its fingerprint), saves or game rules. No new npm package.

## Needed on the build machine
- Node **24 or newer** (the Capacitor command-line tool in `package-lock.json` requires it)
- Java (JDK) 21
- Android SDK, with `ANDROID_HOME` pointing to it

## Commands
Run from the project folder (the one with `capacitor.config.json` and `android/`). Replace `/path/to` with where the zip is.

```
rm -rf /tmp/k && unzip -q /path/to/Kings-0.6.0.zip -d /tmp/k
cp -R /tmp/k/Kings-0.6.0/. .
find android/app/src/main/java -name MainActivity.java
```
The last command must print only `android/app/src/main/java/com/lostastra/kings/MainActivity.java`. If it prints more, stop and report.

```
node -v
npm ci
node build.js
cp dist/index.html web/index.html
npx cap sync android
yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses
cd android && chmod +x gradlew && ./gradlew assembleDebug
```
- `node build.js` must print `ads=TEST fonts=embedded`. Never add `--live-ads` for this APK.
- APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## Before installing (user)
In the old app: Settings > **Back up**. If the phone refuses to install over it ("app not installed"), the two APKs were signed with different keys: uninstall, install, then Settings > Restore backup.

## You should see
- [ ] Settings shows `v0.6.0 · test ads`.
- [ ] Timer on the game and Solved screens: digits do not touch, portrait and landscape.
- [ ] Landscape Settings: "Privacy policy" centred, "How to play" tidy, nothing cut off.
- [ ] "Checkpoint" stays inside its button, portrait and landscape.
- [ ] App Dark on a Light phone: status and navigation icons are light. App Light on a Dark phone: they are dark. Still true after rotating and after leaving and reopening the app.
- [ ] New puzzle: scan button top right. No permission question until you tap it.
- [ ] Scan a shared Kings picture shown on another screen: that board opens.
- [ ] Import image with a saved share picture: that board opens. A picture without a QR shows a message.
- [ ] Deny the camera: a message appears and Import image still works.
- [ ] Back (button or gesture) on the scanner returns to New puzzle and the camera light goes off.
- [ ] Seed box placeholder is fully visible.

## Not verified
Nothing was tested. The web build ran and passed its own checks. The Java and Gradle changes have **not been compiled** (no Android SDK), and nothing was checked online.

## Later, before the Play upload (user)
Upload the new `website/privacy.html` (it now mentions the camera).
