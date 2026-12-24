# From test ads to Google Play production: step by step

Written 20 Dec 2026. Play rules change; the items marked **(verified 20 Dec 2026)** were checked against Google's own help pages on that day. Anything marked **(check on the day)** was not verified: read what the Console form says.

## 0. The order of things (and the clock)
```
A. final build (live ads) ........ harness
B. AdMob checks .................. you
C. Play Console account ($25) .... you      <- you said: only when the complete app is ready. This is that moment.
D. app + store listing + forms ... you
E. product remove_ads ............ you
F. signed AAB -> internal test ... harness + you   (purchase script in HANDOFF.md)
G. closed test: 12 testers x 14 days ........... the long wait
H. apply for production -> review -> publish
```
Plan about 3 weeks from the first upload to a public app if your account is a **personal account created after 13 Nov 2023**: that account type must run a closed test with at least 12 testers opted in continuously for the 14 days before it may apply for production. Internal testing and open testing do not count. **(verified 20 Dec 2026)** Organization accounts do not have this rule but need a D-U-N-S number (can take weeks). So: **do step C early and start step G the day a stable build exists.**

## A. The release build
1. Fonts in `src/fonts/` (HANDOFF.md step 1).
2. `node build.js --live-ads`. The output must say `ads=LIVE fonts=embedded`. `dist/build-info.json` must say `"ads": "live"`, `"fonts": true`.
3. `grep -o "const ADTEST=[a-z]*" dist/index.html` must print `const ADTEST=false`.
4. Copy `dist/index.html` to `web/index.html`, `npx cap sync android`.
5. **Target API:** new apps and updates must target Android 16 (API 36) or higher from 31 Aug 2026 **(verified 20 Dec 2026)**. Your project targets 37: fine. Re-read the rule on the day of upload.
6. versionCode must go up with every upload (this release: 8). versionName is only a label.
7. Never install the live-ads build on your own phone to "try the ads", and never tap your own ads: clicking your own live ads can get the AdMob account banned. Test with the normal test-ads build (`node build.js`).

## B. AdMob checks (before the app is public)
App ID `ca-app-pub-7807245061346738~9403155094`. Live ad units (these are in `src/money.js`; check each exists in AdMob with the same ID and the right format):
| Use | Unit ID | AdMob format |
|---|---|---|
| after a puzzle | `ca-app-pub-7807245061346738/8811807359` | Interstitial |
| extra hint | `ca-app-pub-7807245061346738/2646175055` | Rewarded |
| extra checkpoint | `ca-app-pub-7807245061346738/9470282903` | Rewarded |
1. AdMob > Apps: the Kings app is listed. Before it is on Google Play it can stay "not linked"; after the first public release, **link it to its Play listing** (Apps > the app > App settings > Link to app store).
2. **app-ads.txt** **(verified 20 Dec 2026)**: AdMob finds the file from the *developer website in your Play listing*, so the website must be in the Play store listing contact details. Your file (`website/app-ads.txt`) must open at `https://lost-astra.github.io/app-ads.txt` and contain exactly the line AdMob shows under Apps > app-ads.txt. AdMob can take up to 24 hours to verify; use "Check for updates" in AdMob to ask again. If your site has a robots.txt it must not block `Google-adstxt`.
3. **Privacy & messaging** (consent): the European regulations message (and US states if offered) is created, assigned to the Kings app, published. Without it, EU/UK users cannot be shown personalised ads.
4. **Payments** in AdMob: add your payment details and tax info in AdMob > Payments **(check on the day: AdMob shows what it still needs)**.
5. Put your own phone in AdMob > Settings > Test devices if you ever must see live-format ads, and do not tap them.
6. New ad units and a new app can show few or no ads for the first hours or days. That is normal.

## C. Play Console account
1. Go to play.google.com/console, sign in with the Google account that will own Kings, choose **Personal** (or Organization, see section 0). One-time fee 25 USD **(verified 20 Dec 2026)**.
2. Developer name: `lOstaStra`. Contact email and a phone number are asked. Complete identity verification when the Console asks **(check on the day: the documents depend on country)**.
3. Set up the **payments profile** (Settings > Payments profile): needed to sell "Remove ads".
4. Write down the date the account was created: it decides whether the 12-tester rule applies.

## D. Create the app and fill the forms
1. Create app: name `Kings: Logic Puzzle`, default language, **Game**, **Free**, accept the declarations.
2. Store listing (Grow users > Store presence > Main store listing). Needed: short description (80 characters), full description (4000), app icon 512x512 PNG, feature graphic 1024x500, at least 2 phone screenshots **(check on the day: the form shows the current size limits)**. Use screenshots from the real app in light and dark, one with colour patterns, one win card. Do not put "Queens" or LinkedIn in the text or pictures.
3. Contact details: email `auroratouch15@gmail.com`; **website `https://lost-astra.github.io`** (this is what AdMob uses for app-ads.txt); privacy policy URL `https://lost-astra.github.io/privacy.html`.
4. **Policy > App content** **(verified 20 Dec 2026 that these declarations exist)**:
   - Privacy policy: the URL above (Google requires the policy to be linked inside the app too: Settings > Help > Privacy policy opens it).
   - Ads: **Yes, the app contains ads.**
   - App access: all functionality is available without logging in.
   - Target audience and content: choose age groups from **13 and up** only. Choosing any group that includes children under 13 switches on the Families policy (certified ad SDKs only), which this app is not built for. The privacy policy already says the app is not directed at children under 13.
   - Content rating: fill the questionnaire honestly: no violence, no user-generated content, no gambling, contains ads, in-app purchase of an ad-free upgrade. A logic puzzle normally gets the lowest rating.
   - Data safety: follow Google's page "Provide information for Google Play's Data safety section" for AdMob (search that title; **check on the day**). In short: the app has no accounts and no server; Google's ads SDK collects device identifiers (advertising ID), approximate location (from IP), app interactions and diagnostics for advertising and analytics, and shares them with Google; data is encrypted in transit; there is no account to delete. The app itself never sends your puzzle data anywhere.
   - Advertising ID: declare that the app uses it, for advertising.
   - Government app, financial features, health, news, COVID-19: No / not applicable.
5. Countries: choose where to publish (India and others). The product can only be bought in countries where the app is available.

## E. The product `remove_ads` **(verified 20 Dec 2026)**
Monetize with Play > Products > **One-time products** > Create one-time product.
1. **Product ID exactly `remove_ads`** (lowercase; a product ID can never be changed or reused afterwards, so type it carefully).
2. Name: "Remove ads". Description: "No ads, unlimited checkpoints, 20 free hints every day. One-time purchase."
3. A product needs at least one **purchase option**: type **Buy**, set the price. Your plan: default price about 2.99 USD, then edit the India price to about 99 INR (regional pricing). Save and **Activate** the purchase option (a draft option is not returned to the app).
4. Tax and compliance settings: follow the form.
5. License testers: Settings > License testing: add the Google accounts that will test purchases (they pay nothing).

## F. Signed bundle and internal test
1. Harness: create an **upload keystore** (keep the file and its passwords safe in two places: losing it blocks updates), build the release **AAB** (`./gradlew bundleRelease`), sign it. Let Google manage the app signing key (Play App Signing) when the Console offers it.
2. Testing > **Internal testing** > create release > upload the AAB > add yourself and licence testers (email list) > save, review, roll out. Open the opt-in link on the phone and install **from Play**.
3. Run the whole purchase script (HANDOFF.md) and the "You should see" list. Billing only works for an app installed from Play with the product active.
4. If something is wrong: fix, rebuild, bump versionCode, upload again. Each upload needs a higher versionCode.

## G. Closed test (the 14-day gate for new personal accounts)
1. Testing > **Closed testing** > create track > release the same (or newer) AAB.
2. Testers: a list of Google-account emails or a Google Group. You need **at least 12 opted in**; recruit 15-20 because some will not opt in. Family and friends are fine; do not pay for fake testers or installs (against Play policy).
3. Send each tester the opt-in link. They must **opt in and stay opted in for 14 days in a row**. Tell them not to leave the test and not to uninstall for two weeks.
4. Keep the app updated at least once during the test if you can; answer feedback.
5. After 14 days with 12 or more still opted in, the Dashboard offers **Apply for production**.

## H. Production
1. Fill the short production-access questionnaire (how you tested, what you changed, readiness). Review time varies, often days **(check on the day)**.
2. Production > create release > same AAB (or the newest) > release notes > **staged rollout** (for example 20 percent, then 100 percent after a day of clean numbers).
3. Review of the release itself: hours to days. If rejected, the message says which declaration or policy; fix it and resubmit.
4. After it is live: AdMob > link the app; check app-ads.txt turns "verified"; watch Android vitals (crashes) and reviews for the first week; test the purchase once from the public listing with a licence-tester account.

## Common reasons for delays
- App content forms incomplete (the Console lists what is missing under "Publishing overview").
- Privacy policy URL not opening or not matching what the app does.
- Fewer than 12 testers opted in, or someone left during the 14 days (if testers leave, the 14 days may no longer count: keep a margin).
- Product `remove_ads` still in Draft.
- Pending app-ads.txt: not a blocker for publishing, only for ad earnings.
