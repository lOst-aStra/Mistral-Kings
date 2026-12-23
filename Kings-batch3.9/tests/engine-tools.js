#!/usr/bin/env node
/*
 * engine-tools.js - test tools for the Kings puzzle engine (Node.js 18+)
 *
 * Commands
 *   node engine-tools.js stats    <engine> <N> <D> [budgetSec=10] [maxSeeds=100] [perSeedCapSec=30]
 *       Generates puzzles for seeds 1..maxSeeds (or until the time budget ends) and reports
 *       success rate, speed, duplicate layouts, hardest-technique histogram, and independent
 *       verification (exactly one solution, connected regions, fully solvable by the technique ladder).
 *   node engine-tools.js snapshot <engine> <golden.json>
 *       Records a fingerprint (hash) of every puzzle for a fixed list of seeds per size/difficulty.
 *       Run ONCE on the known-good engine, before any refactor.
 *   node engine-tools.js check    <engine> <golden.json>
 *       Regenerates the same seeds with the (refactored) engine and compares fingerprints.
 *       Exit code 0 = identical boards, 1 = something changed. Also re-verifies uniqueness.
 *
 * <engine> can be:
 *   - index.html (the engine is the <script id=eng> block), or
 *   - a plain-script .js file that defines gen, mk, grade, alt, nb4 at top level (no import/export).
 *     If the refactored engine becomes an ES module, add a small wrapper that exposes those names.
 *
 * D = E (Easy), M (Medium), H (Hard), X (Hell).  N = 5..12.
 */
const fs = require('fs'), crypto = require('crypto');

function load(file) {
  let src = fs.readFileSync(file, 'utf8');
  if (/\.html?$/i.test(file)) {
    const m = /<script id=eng>([\s\S]*?)<\/script>/.exec(src);
    if (!m) throw new Error('No <script id=eng> block found in ' + file);
    src = m[1];
  }
  return new Function(src + ';return {gen,mk,grade,alt,nb4}')();
}

// ---------- independent verification (does not reuse the engine's solver) ----------
const nb4 = (N, i) => { const y = i / N | 0, x = i % N, a = []; if (y) a.push(i - N); if (y < N - 1) a.push(i + N); if (x) a.push(i - 1); if (x < N - 1) a.push(i + 1); return a; };
function countSolutions(N, g, lim) {
  let c = 0, used = 0, regs = 0;
  const go = (y, last) => {
    if (c >= lim) return;
    if (y === N) { c++; return; }
    for (let x = 0; x < N; x++) {
      if ((used >> x & 1) || (last >= 0 && Math.abs(x - last) < 2)) continue;
      const v = g[y * N + x];
      if (regs >> v & 1) continue;
      used |= 1 << x; regs |= 1 << v; go(y + 1, x); used &= ~(1 << x); regs &= ~(1 << v);
    }
  };
  go(0, -1); return c;
}
function regionsConnected(N, g) {
  for (let r = 0; r < N; r++) {
    const cells = []; g.forEach((v, i) => { if (v === r) cells.push(i); });
    if (!cells.length) return false;
    const seen = new Set([cells[0]]), st = [cells[0]];
    while (st.length) { const i = st.pop(); for (const j of nb4(N, i)) if (g[j] === r && !seen.has(j)) { seen.add(j); st.push(j); } }
    if (seen.size !== cells.length) return false;
  }
  return true;
}
function verify(E, N, r) {
  if (!r || !Array.isArray(r.reg) || r.reg.length !== N * N) return false;
  if (countSolutions(N, r.reg, 2) !== 1) return false;
  if (!regionsConnected(N, r.reg)) return false;
  return E.grade(E.mk(N, r.reg), 7).left === 0;
}

function run(E, N, D, seed, capMs) {
  const it = E.gen(N, D, String(seed)), t0 = Date.now();
  for (;;) {
    const x = it.next();
    if (x.done) return { r: x.value, ms: Date.now() - t0 };
    if (Date.now() - t0 > capMs) return { timeout: true, ms: Date.now() - t0 };
  }
}
const fp = r => r ? crypto.createHash('sha1').update(JSON.stringify({ reg: r.reg, sol: r.sol, pm: r.pm })).digest('hex').slice(0, 8) : null;

// seeds per combination for snapshot/check (kept small for the slow Hard/Hell sizes)
const COUNT = {
  E: () => 300, M: () => 300,
  H: N => N <= 9 ? 300 : N <= 11 ? 40 : 15,
  X: N => N <= 8 ? 100 : N === 9 ? 80 : N <= 11 ? 25 : 8,
};
const SIZES = [5, 6, 7, 8, 9, 10, 11, 12], DIFFS = ['E', 'M', 'H', 'X'];

function cmdStats(file, N, D, budget = 10, maxSeeds = 100, cap = 30) {
  const E = load(file); N = +N; budget = +budget; maxSeeds = +maxSeeds; cap = +cap;
  const o = { N, D, tried: 0, ok: 0, nullFail: 0, timeout: 0, verifyFail: 0, distinct: 0, hardestTechnique: {}, avgMs: 0, p95Ms: 0, maxMs: 0 };
  const seen = new Set(), ms = [], t0 = Date.now();
  for (let s = 1; s <= maxSeeds && (Date.now() - t0) / 1000 < budget; s++) {
    o.tried++;
    const res = run(E, N, D, s, cap * 1000);
    if (res.timeout) { o.timeout++; continue; }
    ms.push(res.ms);
    if (!res.r) { o.nullFail++; continue; }
    o.ok++; seen.add(res.r.reg.join(','));
    if (!verify(E, N, res.r)) o.verifyFail++;
    const h = E.grade(E.mk(N, res.r.reg), 7).h; o.hardestTechnique[h] = (o.hardestTechnique[h] || 0) + 1;
  }
  o.distinct = seen.size; ms.sort((a, b) => a - b);
  if (ms.length) { o.avgMs = Math.round(ms.reduce((a, b) => a + b, 0) / ms.length); o.p95Ms = ms[Math.floor(ms.length * .95)]; o.maxMs = ms[ms.length - 1]; }
  console.log(JSON.stringify(o, null, 2));
  process.exit(o.verifyFail || o.nullFail || o.timeout ? 1 : 0);
}

function cmdSnapshot(file, out) {
  const E = load(file), data = {}, t0 = Date.now(); let bad = 0;
  for (const N of SIZES) for (const D of DIFFS) {
    const n = COUNT[D](N), arr = [];
    for (let s = 1; s <= n; s++) {
      const res = run(E, N, D, s, 120000);
      if (res.timeout) { arr.push('timeout'); bad++; continue; }
      if (res.r && !verify(E, N, res.r)) { arr.push('INVALID'); bad++; continue; }
      arr.push(fp(res.r));
    }
    data[N + '-' + D] = arr;
    console.log(N + '-' + D + ': ' + n + ' seeds recorded (' + Math.round((Date.now() - t0) / 1000) + 's elapsed)');
  }
  fs.writeFileSync(out, JSON.stringify({ version: 1, created: new Date().toISOString(), note: 'index = seed-1; value = sha1(reg,sol,pm)[0..8]; null = generator returned no puzzle', data }));
  console.log('Wrote ' + out + (bad ? '  WARNING: ' + bad + ' invalid/timeout entries' : '  (all puzzles verified unique)'));
  process.exit(bad ? 1 : 0);
}

function cmdCheck(file, goldenFile) {
  const E = load(file), G = JSON.parse(fs.readFileSync(goldenFile, 'utf8')).data, t0 = Date.now();
  let total = 0, mism = 0, invalid = 0;
  for (const key of Object.keys(G)) {
    const [N, D] = key.split('-'), arr = G[key], bad = [];
    for (let s = 1; s <= arr.length; s++) {
      const res = run(E, +N, D, s, 120000); total++;
      const got = res.timeout ? 'timeout' : fp(res.r);
      if (res.r && !verify(E, +N, res.r)) { invalid++; bad.push('seed ' + s + ' NOT UNIQUE/INVALID'); }
      if (got !== arr[s - 1]) { mism++; if (bad.length < 5) bad.push('seed ' + s + ' differs (' + arr[s - 1] + ' -> ' + got + ')'); }
    }
    console.log((bad.length ? 'FAIL ' : 'ok   ') + key + ' (' + arr.length + ' seeds)' + (bad.length ? '\n   ' + bad.join('\n   ') : ''));
  }
  console.log('\n' + total + ' puzzles compared, ' + mism + ' differ, ' + invalid + ' invalid, ' + Math.round((Date.now() - t0) / 1000) + 's');
  console.log(mism || invalid ? 'RESULT: FAIL - engine output changed' : 'RESULT: PASS - identical boards');
  process.exit(mism || invalid ? 1 : 0);
}

const [cmd, file, a, b, c, d, e] = process.argv.slice(2);
if (cmd === 'stats' && file && a && b) cmdStats(file, a, b, c, d, e);
else if (cmd === 'snapshot' && file && a) cmdSnapshot(file, a);
else if (cmd === 'check' && file && a) cmdCheck(file, a);
else { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^#!.*\n/, '') + '*/'); process.exit(2); }
