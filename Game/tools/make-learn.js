#!/usr/bin/env node
/* make-learn.js - builds src/learn.json: one real board position per technique, found by running the verified engine like a perfect player.
 * Each example = {t, N, reg, pm, k:[kings placed], d:[dots placed]}; at runtime the app asks the normal hint engine about that position,
 * so the text and the highlights are always what a player would really see. The script re-checks that the hint is the technique it claims. */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8');
const { gen, mk, init, cl, put, step } = new Function(src + ';return{gen,mk,init,cl,put,step}')();
const hx = a => a.map(v => v.toString(16)).join('');
const run = (N, D, seed) => { const it = gen(N, D, seed); let r; do r = it.next(); while (!r.done); return r.value };
const ap = (G, s, q) => { if (q.pl != null) put(G, s, q.pl); else for (const j of q.el) s.c[j] = 0 };
// walk a puzzle like a perfect player; return the position right before the first step of technique `t` that satisfies `ok`
function find(r, t, ok) {
  const G = mk(r.N, r.reg), s = init(G), K = [], N = r.N; let n = 0, q;
  while (q = step(G, s, 7)) {
    if (q.bad != null) return null;
    if (q.t === t && ok(q)) {
      const auto = new Uint8Array(N * N), ks = new Set(K);
      const e = init(G); K.forEach(i => put(G, e, i));
      const d = []; for (let i = 0; i < N * N; i++) if (!s.c[i] && e.c[i] && !ks.has(i)) d.push(i);
      return { n, K: K.slice(), d, q };
    }
    ap(G, s, q); if (q.pl != null) K.push(q.pl); n++;
  }
  return null;
}
const WANT = [
  [1, 'E', [5, 6], q => true, 'forced single'],
  [3, 'M', [5, 6, 7], q => q.xs.length === 1 && q.el.length >= 3, 'region to line'],
  [4, 'M', [5, 6, 7], q => q.xs.length === 1 && q.el.length >= 3, 'line to region'],
  [5, 'H', [6, 7], q => q.xs.length === 2 && q.el.length >= 3, 'group confinement'],
  [6, 'H', [6, 7], q => true, 'adjacency contradiction'],
  [7, 'X', [5, 6, 7], q => q.d >= 2, 'forcing chain'],
];
const out = [];
for (const [t, D, sizes, ok, name] of WANT) {
  let best = null;
  for (const N of sizes) for (let seed = 1; seed <= (N < 7 ? 160 : 80); seed++) {
    const r = run(N, D, seed); if (!r) continue; const f = find(r, t, ok); if (!f) continue;
    // clearer = smaller board, fewer things already on it, short chains
    const score = N * 40 + f.n * 4 + f.d.length + (f.q.d || 0) * 3 - (t === 6 ? 0 : 0);
    if (!best || score < best.score) best = { score, N, r, f };
  }
  if (!best) throw new Error('no example for ' + name);
  // independent re-check: rebuild the position from kings + dots only, exactly like the app does, and ask the hint engine
  const G = mk(best.N, best.r.reg), es = init(G); best.f.K.forEach(i => put(G, es, i)); best.f.d.forEach(i => es.c[i] = 0);
  const q = step(G, es, 7); if (!q || q.t !== t) throw new Error('re-check failed for ' + name);
  out.push({ t, N: best.N, reg: hx(best.r.reg), pm: hx(best.r.pm), k: best.f.K, d: best.f.d });
  console.error(name.padEnd(24), best.N + 'x' + best.N, D, 'seed', best.r.seed, 'prior steps', best.f.n, 'kings', best.f.K.length, 'dots', best.f.d.length);
}
// propagation (technique 2): a lone king; shows what it rules out
{ const r = run(6, 'E', 3), N = 6, y = 2, c = r.sol[y]; out.push({ t: 2, N, reg: hx(r.reg), pm: hx(r.pm), k: [y * N + c], d: [] }); console.error('propagation'.padEnd(24), '6x6 king at row 3') }
out.sort((a, b) => a.t - b.t);
fs.writeFileSync(path.join(__dirname, '..', 'src', 'learn.json'), JSON.stringify(out));
console.error('learn.json', JSON.stringify(out).length, 'bytes');
