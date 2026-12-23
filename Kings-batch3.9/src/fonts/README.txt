FONTS (the one folder the harness fills in; Claude never edits it)

Put exactly these five files here before a release build:
  manrope.woff2          (Manrope variable, Latin subset)
  fraunces-600.woff2     (Fraunces SemiBold, Latin subset)
  fraunces-700.woff2     (Fraunces Bold, Latin subset)
  OFL-Manrope.txt        (licence text)
  OFL-Fraunces.txt       (licence text)
How to get them: see HANDOFF.md, step 1. Both fonts are free under the SIL Open Font License 1.1.
`node build.js` refuses to build a release without the three .woff2 files.
