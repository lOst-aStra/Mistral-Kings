#!/usr/bin/env node
/* build.js - joins src/ into ONE file: dist/index.html   (Node 18+, no dependencies)
 *   node build.js                       build
 *   node build.js --allow-engine-change use after an INTENTIONAL engine edit (then re-record the golden file)
 * Safety nets: refuses to build if src/engine.js changed from the verified copy,
 * and if app.js refers to an element id that the HTML does not contain. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const D = __dirname, rd = f => fs.readFileSync(path.join(D, 'src', f), 'utf8');
const ENGINE_SHA256 = 'd9514719e3d48dd4c96fa6c8796a10c8c39c6076b5162e86e11c03667ce0fc1e'; // verified 9 Dec 2026: golden check PASS (v2 engine: reworked 5x5/6x6 Easy/Medium/Hard)

const engine = rd('engine.js'), css = rd('app.css'), app = rd('app.js') + rd('money.js'), packs = rd('packs.json'), learn = rd('learn.json'); let html = rd('index.template.html');
const sha = crypto.createHash('sha256').update(engine).digest('hex');
if (sha !== ENGINE_SHA256 && !process.argv.includes('--allow-engine-change')) {
  console.error('STOP: src/engine.js differs from the verified engine.\n  expected ' + ENGINE_SHA256 + '\n  found    ' + sha +
    '\nIf this is intentional, run the golden check, then build with --allow-engine-change.'); process.exit(1);
}
for (const k of ['/*CSS*/', '/*ENGINE*/', '/*APP*/', '/*PACKS*/', '/*LEARN*/']) if (html.split(k).length !== 2) { console.error('Template needs exactly one ' + k); process.exit(1); }
const ids = new Set([...html.matchAll(/\bid=["']?([\w-]+)/g)].map(m => m[1]));
const missing = [...new Set([...app.matchAll(/\$\('#([\w-]+)'\)/g)].map(m => m[1]))].filter(i => !ids.has(i));
if (missing.length) { console.error('app.js uses ids missing from the HTML: ' + missing.join(', ')); process.exit(1); }
if (/<\/script/i.test(engine + app)) { console.error('"</script" inside a script would break the page'); process.exit(1); }

const top = src => new Set([...src.matchAll(/^(?:const|let|var|function\*?|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]).concat([...src.matchAll(/^(?:const|let|var)\s+([^=;\n]+?)\s*=/gm)].flatMap(m => m[1].includes(',') ? [] : []))),
  dup = [...top(engine)].filter(n => top(app).has(n));
if (dup.length) { console.error('STOP: top-level names declared in BOTH engine.js and app.js (would crash the page): ' + dup.join(', ')); process.exit(1); }

// the shipped puzzle data must be well-formed: every pack/daily entry has N*N regions (each below N) and N colours
const bad = []; const chk = (k, N, r, p) => { if (r.length !== N * N || p.length !== N || [...r].some(c => parseInt(c, 16) >= N) || new Set(p).size !== N) bad.push(k) };
const PJ = JSON.parse(packs), LJ = JSON.parse(learn);
for (const [k, a] of Object.entries(PJ.pk)) { const N = parseInt(k); if (a.length < 1) bad.push(k); a.forEach((e, i) => { const [s, r, p] = e.split(':'); chk(k + '#' + i, N, r, p) }) }
PJ.dy.p.forEach((e, i) => { const m = /^(\d+)([EMHX]):(\d+):(\w+):(\w+)$/.exec(e); m ? chk('daily#' + i, +m[1], m[4], m[5]) : bad.push('daily#' + i) });
LJ.forEach(x => chk('learn' + x.t, x.N, x.reg, x.pm));
if (bad.length) { console.error('STOP: malformed puzzle data: ' + bad.slice(0, 8).join(', ')); process.exit(1); }
html = html.replace('/*CSS*/', () => css).replace('/*ENGINE*/', () => engine).replace('/*APP*/', () => app).replace('/*PACKS*/', () => JSON.stringify(PJ)).replace('/*LEARN*/', () => JSON.stringify(LJ));
fs.mkdirSync(path.join(D, 'dist'), { recursive: true });
fs.writeFileSync(path.join(D, 'dist', 'index.html'), html);
console.log('Built dist/index.html (' + (html.length / 1024).toFixed(1) + ' KB), engine sha256 ' + sha.slice(0, 12) + (sha === ENGINE_SHA256 ? ' (verified)' : ' (CHANGED)') + ', ' + Object.keys(PJ.pk).length + ' packs, ' + PJ.dy.p.length + ' dailies');
