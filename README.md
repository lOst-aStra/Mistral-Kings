# Kings

A Queens-style logic puzzle: place one king in every row, every column and every
colored region — with no two kings touching in any of the 8 directions. Every
puzzle has exactly one solution and is solvable by pure logic (no guessing).

- `index.html` — the complete game in one self-contained file (no external
  libraries, fonts or images; works offline, even opened from disk).
- `manifest.webmanifest` — PWA manifest.
- `sw.js` — service worker (cache-first app shell for offline play).
- `tools/` — generation/verification tooling used to test the engine and to
  measure the Difficulty Feasibility Table (`tools/verify.mjs`).
- `src/` — unbundled sources (`shell.html`, `app.js`); `node tools/build.mjs`
  regenerates `index.html` from them.

## Play

Open `index.html` in any modern browser. Tap a cell once for a dot, double-tap
for a king. One king per row, column and region; kings never touch (including
diagonals).

## Hosting

Any static host works; **HTTPS is required** for the service worker and
"Add to Home Screen" install. Opening `index.html` directly from disk also
works for play (the service worker simply does not register on `file://`).

### GitHub Pages

1. Push this repository to GitHub.
2. Repository **Settings → Pages** → Source: *Deploy from a branch*.
3. Choose branch `main` and folder `/ (root)`, then **Save**.
4. After a minute the game is live at
   `https://<username>.github.io/<repository-name>/`.
5. Install: open the URL in Chrome (Android) → menu ⋮ → **Add to Home screen**;
   in Safari (iPhone) → Share → **Add to Home Screen**.

### Netlify

1. Drag-and-drop the folder (or connect the repository) at
   [app.netlify.com](https://app.netlify.com).
2. No build command needed; publish directory is the repository root.
3. Netlify serves over HTTPS automatically; install as above.

## Honest notes / limitations

- **Difficulty Feasibility Table** — not every difficulty is honestly
  achievable at every size. Measured offline over 50 seeds per size and
  difficulty (`node tools/verify.mjs`; a combination is offered only when it
  succeeded in ≥ 50 % of seeds, all offered puzzles independently verified to
  have exactly one solution and to be solvable without guessing):

  | Size | Easy | Medium | Hard | Hell |
  |---|---|---|---|---|
  | 5–7 | 96–100 % | 100 % | 100 % | 100 % |
  | 8 | 46 % (dimmed) | 98 % | 100 % | 100 % |
  | 9 | 16 % (dimmed) | 78 % | 100 % | 100 % |
  | 10 | 4 % (dimmed) | 12 % (dimmed) | 96 % | 100 % |
  | 11 | 0 % (dimmed) | 2 % (dimmed) | 62 % | 98 % |
  | 12 | 0 % (dimmed) | 2 % (dimmed) | 26 % (dimmed) | 74 % |

  Easy/Medium layouts are built to be solvable with mostly forced moves; at
  larger sizes such layouts stop being unique, so they are dimmed there with a
  one-line reason.
- **Generation time** — typically well under a second; the hardest case
  (12×12 Hell) targets under 3 s and shows a loading screen with a cancel
  button if it takes longer.
- **Installability** — Chrome's install criteria require PNG icons (provided:
  192 px and 512 px). iOS ignores the manifest's display settings in older
  versions and always needs "Add to Home Screen" via the Share menu.
- The service worker registers only over `HTTPS` or `localhost`.
