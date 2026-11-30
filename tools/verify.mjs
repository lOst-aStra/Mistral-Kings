/* Offline verification harness.
   - For every size 5..12 and every difficulty: 50 seeds.
   - Verifies with an INDEPENDENT brute-force solver (not the engine's counter):
       * exactly one solution
       * technique ladder solves it without guessing
       * the ladder's placement equals the unique solution
   - Verifies determinism (same seed => identical puzzle).
   - Verifies hint soundness on mid-game states for n<=7 (ground truth enumerable).
   - Reports timing and the Difficulty Feasibility Table. */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const E = require('/workspace/github__lOst-aStra__Mistral-Kings/tools/engine.js');

function allSolutions(n, region) {
  const out = [];
  const colOf = new Int8Array(n);
  const rec = (r, used, usedR, prev) => {
    if (r === n) { out.push(Array.from(colOf)); return; }
    for (let c = 0; c < n; c++) {
      if (used & (1 << c)) continue;
      if (prev >= 0 && Math.abs(prev - c) < 2) continue;
      const g = region[r * n + c];
      if (usedR & (1 << g)) continue;
      colOf[r] = c;
      rec(r + 1, used | (1 << c), usedR | (1 << g), c);
      colOf[r] = -1;
    }
  };
  rec(0, 0, 0, -1);
  return out;
}

// Independent fast counter for large n (separate implementation from the engine's)
function countSolutionsIndep(n, region, limit) {
  // cell lists per row filtered by region-uniqueness via DFS with used masks
  const rowCells = [];
  for (let r = 0; r < n; r++) {
    const arr = [];
    for (let c = 0; c < n; c++) arr.push({ c, g: region[r * n + c] });
    rowCells.push(arr);
  }
  let count = 0;
  const cols = new Int8Array(n).fill(-1);
  const regHasFuture = new Int8Array(n);
  const maxRow = new Int8Array(n).fill(-1);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const g = region[r * n + c];
    if (r > maxRow[g]) maxRow[g] = r;
  }
  const dfs = (r, usedCols, usedR, prev) => {
    if (count >= limit) return;
    if (r === n) { count++; return; }
    for (let g = 0; g < n; g++) if (!(usedR & (1 << g)) && maxRow[g] < r) return;
    for (const { c, g } of rowCells[r]) {
      if (usedCols & (1 << c)) continue;
      if (prev >= 0 && (c === prev || c === prev - 1 || c === prev + 1)) continue;
      if (usedR & (1 << g)) continue;
      cols[r] = c;
      dfs(r + 1, usedCols | (1 << c), usedR | (1 << g), c);
      if (count >= limit) { cols[r] = -1; return; }
    }
    cols[r] = -1;
  };
  dfs(0, 0, 0, -1);
  return count;
}

const SEEDS = 50;
const ONLY_N = process.argv[2] ? parseInt(process.argv[2], 10) : null;
const results = {};
const timeRows = [];

for (let n = 5; n <= 12; n++) {
  if (ONLY_N && n !== ONLY_N) continue;
  for (const d of ['E', 'M', 'H', 'X']) {
    let ok = 0, failGen = 0, badUnique = 0, badLadder = 0, badMatch = 0, badDet = 0;
    const times = [];
    for (let s = 1; s <= SEEDS; s++) {
      const seed = `${n}-${d}-${s * 13 + 5}`;
      const t = Date.now();
      const p = E.generate(seed);
      const dt = Date.now() - t;
      if (p.error) { failGen++; continue; }
      times.push(dt);
      // determinism (subset of seeds to bound runtime)
      if (s % 7 === 0) {
        const p2 = E.generate(seed);
        if (JSON.stringify(p.region) !== JSON.stringify(p2.region) || JSON.stringify(p.solution) !== JSON.stringify(p2.solution)) badDet++;
      }
      // independent uniqueness
      const cnt = countSolutionsIndep(p.n, p.region, 2);
      if (cnt !== 1) { badUnique++; continue; }
      // ladder re-solve from scratch
      const L = E.runLadder(p.n, Int16Array.from(p.region), { stopAt: 7, maxHallK: 4, t7Budget: 64 });
      if (!L.solved) { badLadder++; continue; }
      // ladder placement equals unique solution
      const placedCols = [];
      for (let r = 0; r < p.n; r++) {
        for (let c = 0; c < p.n; c++) if (L.state.placed[r * p.n + c]) placedCols.push(c);
      }
      if (JSON.stringify(placedCols) !== JSON.stringify(p.solution)) { badMatch++; continue; }
      ok++;
    }
    const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : '-';
    const mx = times.length ? Math.max(...times) : '-';
    results[`${n}-${d}`] = { ok, failGen, badUnique, badLadder, badMatch, badDet };
    timeRows.push(`| ${n} | ${d} | ${ok}/${SEEDS} | ${avg} | ${mx} |`);
    if (badUnique || badLadder || badMatch || badDet) {
      console.error(`FAILURES n=${n} ${d}:`, JSON.stringify(results[`${n}-${d}`]));
    }
  }
}

console.log('== Timing / success table (50 seeds each) ==');
console.log('| Size | Diff | Success | Avg ms | Max ms |');
console.log('|---|---|---|---|---|');
console.log(timeRows.join('\n'));

console.log('\n== Difficulty Feasibility Table (rates) ==');
const feas = {};
for (let n = 5; n <= 12; n++) {
  const row = [];
  for (const d of ['E', 'M', 'H', 'X']) {
    const r = results[`${n}-${d}`];
    if (!r) continue;
    const rate = r.ok / SEEDS;
    row.push(d + ':' + Math.round(rate * 100) + '%');
  }
  feas[n] = results;
  console.log(`n=${n}: ${row.join('  ')}`);
}

// hint soundness spot check on small boards
console.log('\n== Hint soundness (n<=7, ground truth enumeration) ==');
let hintChecks = 0, hintViolations = 0;
for (let n = 5; n <= 7; n++) {
  for (let s = 1; s <= 12; s++) {
    const p = E.generate(`${n}-H-${s * 3 + 1}`);
    if (p.error) continue;
    const sols = allSolutions(p.n, p.region);
    if (sols.length !== 1) continue;
    const sol = sols[0];
    const solCells = new Set(sol.map((c, r) => r * p.n + c));
    // simulate a mid-game state: place the first k kings of the solution
    for (const k of [1, 2, Math.floor(p.n / 2)]) {
      const kings = sol.slice(0, k).map((c, r) => r * p.n + c);
      for (let step = 0; step < 6; step++) {
        const h = E.findHint(p.n, p.region, kings);
        if (!h) break;
        hintChecks++;
        if (h.type === 'elim') {
          for (const cell of h.cells) {
            if (solCells.has(cell)) { hintViolations++; }
          }
          // apply eliminations as dots then continue is engine-internal; just verify effect cells
          for (const cell of h.cells) if (!solCells.has(cell)) { /* fine */ }
        } else if (h.type === 'place') {
          if (!solCells.has(h.cell)) hintViolations++;
          kings.push(h.cell);
        } else break;
        // apply elims approximately by adding them as "kings-free" info is engine-internal;
        // re-derive with kings only (dots are not part of findHint input)
        break;
      }
    }
  }
}
console.log(`hint checks: ${hintChecks}, violations: ${hintViolations}`);
