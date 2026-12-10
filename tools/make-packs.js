#!/usr/bin/env node
/* make-packs.js - builds src/packs.json (puzzle packs + daily puzzles) with the VERIFIED engine. Deterministic: same engine = same file.
 *   node tools/make-packs.js            all packs + dailies (about 5 min)
 *   node tools/make-packs.js 6-M        one pack (test)
 * Pack puzzle = {seed, reg, pm}. Seeds start at 100001 (the Random button only uses 1..99999), so packs never repeat Random boards.
 * Quality rules: engine says solved by logic and unique (gen guarantees it; re-checked here with the independent solver `alt`),
 * no duplicate layouts (also not rotated/mirrored/recoloured), ordered gently easy -> hard inside each pack. */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8');
const { gen, mk, grade, alt } = new Function(src + ';return{gen,mk,grade,alt}')();
const PER = 50, DAYS = 400, EPOCH = '2026-12-10';
const run = (N, D, seed) => { const it = gen(N, D, seed); let r; do r = it.next(); while (!r.done); return r.value };
const hx = a => a.map(v => v.toString(16)).join('');
// canonical form of a region layout under the 8 symmetries and any recolouring
function canon(N, g) {
  let best = null;
  for (let t = 0; t < 8; t++) {
    const o = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let a = x, b = y; if (t & 1) a = N - 1 - a; if (t & 2) b = N - 1 - b; if (t & 4) [a, b] = [b, a];
      o[y * N + x] = g[b * N + a];
    }
    const m = new Map(), s = o.map(v => { if (!m.has(v)) m.set(v, m.size); return m.get(v).toString(16) }).join('');
    if (best === null || s < best) best = s;
  }
  return best;
}
function verify(r) { const G = mk(r.N, r.reg); const gr = grade(G, 7); return !gr.left && !alt(r.N, r.reg, r.sol) ? gr : null }
function pack(N, D) {
  const seen = new Set(), out = []; let seed = 100000, tries = 0;
  while (out.length < PER && tries < PER * 40) {
    seed++; tries++; const r = run(N, D, seed); if (!r) continue;
    const k = canon(N, r.reg); if (seen.has(k)) continue;
    const gr = verify(r); if (!gr) continue; seen.add(k);
    out.push({ seed, reg: hx(r.reg), pm: hx(r.pm), key: [gr.h, gr.n[3] + gr.n[4] + gr.n[5] + gr.n[6] + gr.n[7] * 3, gr.dp] });
  }
  out.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || a.seed - b.seed);
  return out.map(o => o.seed + ':' + o.reg + ':' + o.pm);
}
// usage: pk <fromN> <toN>  |  dy  |  merge   (split in steps because one shell call may run only a few minutes)
const [mode, a1, a2] = process.argv.slice(2), P = f => path.join(__dirname, '..', 'src', f);
if (mode === 'pk') {
  const res = {};
  for (let N = +a1; N <= +a2; N++) for (const D of 'EMHX') { const t = Date.now(), k = N + '-' + D; res[k] = pack(N, D); console.error(k, res[k].length, 'puzzles', ((Date.now() - t) / 1000).toFixed(1) + 's') }
  fs.writeFileSync(P('_part_pk_' + a1 + '_' + a2 + '.json'), JSON.stringify(res));
} else if (mode === 'dy') {
  // dailies: weekday decides size + level (Mon easy ... Sun Hell). Each day has its own seed and a layout never used before.
  const WK = { 1: [6, 'E'], 2: [7, 'M'], 3: [8, 'M'], 4: [8, 'H'], 5: [9, 'H'], 6: [10, 'H'], 0: [9, 'X'] };
  const dy = [], dseen = new Set(), [ey, em, ed] = EPOCH.split('-').map(Number);
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(Date.UTC(ey, em - 1, ed + i)), [N, D] = WK[d.getUTCDay()];
    for (let seed = 700000 + i * 101; ; seed++) {
      const r = run(N, D, seed); if (!r) continue; const k = canon(N, r.reg); if (dseen.has(k) || !verify(r)) continue; dseen.add(k);
      dy.push(N + D + ':' + seed + ':' + hx(r.reg) + ':' + hx(r.pm)); break;
    }
  }
  fs.writeFileSync(P('_part_dy.json'), JSON.stringify(dy)); console.error('dailies', dy.length);
} else if (mode === 'merge') {
  const pk = {}; for (const f of fs.readdirSync(P('.')).filter(f => f.startsWith('_part_pk_'))) Object.assign(pk, JSON.parse(fs.readFileSync(P(f), 'utf8')));
  const out = { pk: Object.fromEntries(Object.keys(pk).sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b)).map(k => [k, pk[k]])), dy: { e: EPOCH, p: JSON.parse(fs.readFileSync(P('_part_dy.json'), 'utf8')) } };
  fs.writeFileSync(P('packs.json'), JSON.stringify(out)); console.error('packs.json', (JSON.stringify(out).length / 1024).toFixed(0) + ' KB,', Object.keys(out.pk).length, 'packs,', out.dy.p.length, 'dailies');
} else console.error('usage: node tools/make-packs.js pk <fromN> <toN> | dy | merge');
