node tests/run-all.js            everything (about 3 minutes): unit tests, engine golden check, browser smoke test
node tests/run-all.js --quick    unit tests only (about 40 seconds)
KINGS_LEDGER_N=30000 node tests/ledger.test.js   a faster ledger run (the default is the full 300,000-board ground-truth test)
The browser test needs: pip install playwright opencv-python-headless numpy, a Chromium for Playwright, and dist/index.html.
It is skipped (not failed) when those are missing. It cannot test real Android, Play Billing, ads, haptics or the share sheet.
