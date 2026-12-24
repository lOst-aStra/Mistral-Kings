#!/usr/bin/env node
/* build.js - joins src/ into ONE file: dist/index.html   (Node 18+, no dependencies)
 *
 *   node build.js                  RELEASE build: bundled fonts are REQUIRED (src/fonts/), test ads
 *   node build.js --live-ads       same, but with the REAL ad units (use this one for the Play Store upload)
 *   node build.js --no-fonts       sandbox/test build without fonts. NEVER ship this one (it writes dist/REBUILD-BEFORE-SHIPPING.txt)
 *   node build.js --allow-engine-change   only after an INTENTIONAL engine edit (then re-record the golden file)
 *
 * Safety nets: refuses to build if src/engine.js changed (sha256), if a top-level name is declared twice,
 * if the script does not compile, if app code uses an element id the HTML lacks, if puzzle data is malformed,
 * and (release) if fonts are missing, an old font stack (Roboto, ui-serif) is still around, or the text uses a
 * character the bundled Latin fonts do not contain.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const D = __dirname, rd = f => fs.readFileSync(path.join(D, 'src', f), 'utf8'), A = process.argv.slice(2), has = f => A.includes(f);
const ENGINE_SHA256 = 'd9514719e3d48dd4c96fa6c8796a10c8c39c6076b5162e86e11c03667ce0fc1e'; // verified 9 Dec 2026: golden check PASS
const die = m => { console.error('\nSTOP: ' + m + '\n'); process.exit(1) };
const NOFONTS = has('--no-fonts'), LIVE = has('--live-ads');
if (NOFONTS && LIVE) die('--no-fonts and --live-ads cannot be combined: a build for the Play Store must have fonts.');

// ---------- inputs ----------
const engine = rd('engine.js'), css0 = rd('app.css'), packs = rd('packs.json'), learn = rd('learn.json'); let html = rd('index.template.html');
// order matters: pure modules first, then the app, then the pieces that hook into it
const MODULES = ['sha.js', 'ledger.js', 'dates.js', 'backup.js', 'entitlement.js', 'migrate.js', 'qr-lib.js', 'qrpack.js', 'victory.js', 'pat.js', 'app.js', 'share.js', 'money.js', 'scan.js'];
let parts = MODULES.map(f => [f, rd(f)]);
const sha = crypto.createHash('sha256').update(engine).digest('hex');
if (sha !== ENGINE_SHA256 && !has('--allow-engine-change')) die('src/engine.js differs from the verified engine.\n  expected ' + ENGINE_SHA256 + '\n  found    ' + sha + '\nIf this is intentional, run the golden check, then build with --allow-engine-change.');

// ---------- ads switch ----------
const m = parts.find(p => p[0] === 'money.js');
if (!/^const ADTEST=true;/m.test(m[1])) die('money.js must contain "const ADTEST=true;" in the source (the switch is applied here, not by editing the file).');
if (LIVE) m[1] = m[1].replace(/^const ADTEST=true;/m, 'const ADTEST=false;');
const app = parts.map(p => '// ===== ' + p[0] + ' =====\n' + p[1]).join('\n');

// ---------- template and ids ----------
for (const k of ['/*CSS*/', '/*FONTS*/', '/*ENGINE*/', '/*APP*/', '/*PACKS*/', '/*LEARN*/', '/*FPD*/']) if (html.split(k).length !== 2) die('Template needs exactly one ' + k);
const ids = new Set([...html.matchAll(/\bid=["']?([\w-]+)/g)].map(m => m[1]));
const missing = [...new Set([...app.matchAll(/\$\('#([\w-]+)'\)/g)].map(m => m[1]))].filter(i => !ids.has(i));
if (missing.length) die('app code uses ids missing from the HTML: ' + missing.join(', '));
if (/<\/script/i.test(engine + app)) die('"</script" inside a script would break the page');

// ---------- names: none shared with the engine; duplicates between modules are caught by the compile test below ----------
const top = src => [...src.matchAll(/^(?:const|let|var|function\*?|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
const engNames = new Set(top(engine)), dups = [];
for (const [f, s2] of parts) for (const n of top(s2)) if (engNames.has(n)) dups.push(n + ' (engine and ' + f + ')');
if (dups.length) die('top-level names declared in BOTH engine.js and ' + dups.join(', ') + ' (would crash the page)');
// the real test: both scripts must compile
try { new vm.Script(engine, { filename: 'engine' }); new vm.Script('const PKD=1,LND=1,FPD=1;\n' + app, { filename: 'app' }) } catch (e) { die('script does not compile: ' + e.message) }

// ---------- shipped puzzle data ----------
const bad = [], PJ = JSON.parse(packs), LJ = JSON.parse(learn);
const chk = (k, N, r, p) => { if (r.length !== N * N || p.length !== N || [...r].some(c => parseInt(c, 16) >= N) || new Set(p).size !== N) bad.push(k) };
for (const [k, a] of Object.entries(PJ.pk)) { const N = parseInt(k); if (a.length < 1) bad.push(k); a.forEach((e, i) => { const [s, r, p] = e.split(':'); chk(k + '#' + i, N, r, p) }) }
PJ.dy.p.forEach((e, i) => { const m = /^(\d+)([EMHX]):(\d+):(\w+):(\w+)$/.exec(e); m ? chk('daily#' + i, +m[1], m[4], m[5]) : bad.push('daily#' + i) });
LJ.forEach(x => chk('learn' + x.t, x.N, x.reg, x.pm));
if (bad.length) die('malformed puzzle data: ' + bad.slice(0, 8).join(', '));
// fingerprints of every shipped pack and daily board: the generator never serves these as "new" boards
const LDG = new Function(parts.find(p => p[0] === 'ledger.js')[1] + ';return LDG')();
const fpd = {}, hexs = s => [...s].map(c => parseInt(c, 16)), addFp = (N, r) => { const f = LDG.fpOf(N, hexs(r)); (fpd[N] = fpd[N] || new Set()).add(f) };
for (const [k, a] of Object.entries(PJ.pk)) a.forEach(e => addFp(parseInt(k), e.split(':')[1]));
PJ.dy.p.forEach(e => { const m = /^(\d+)[EMHX]:\d+:(\w+):/.exec(e); addFp(+m[1], m[2]) });
const FPD = {}; for (const N of Object.keys(fpd)) FPD[N] = [...fpd[N]].join('');

// ---------- fonts ----------
const FONTS = [['Manrope', 'manrope.woff2', '200 800'], ['Fraunces', 'fraunces-600.woff2', '600'], ['Fraunces', 'fraunces-700.woff2', '700']];
let fontCss = '';
const texts = css0 + '\n' + parts.filter(p => p[0] !== 'qr-lib.js').map(p => p[1]).join('\n') + '\n' + html + '\n' + learn;   // the QR library is only ever drawn as squares, never as text
const oldStacks = ['Roboto', 'ui-serif'].filter(w => texts.includes(w));
// characters above U+00FF that the bundled (Fontsource "latin") files do NOT contain
const OK = c => c <= 0xFF || c === 0x131 || c === 0x152 || c === 0x153 || c === 0x2BB || c === 0x2BC || c === 0x2C6 || c === 0x2DA || c === 0x2DC || c === 0x304 || c === 0x308 || c === 0x329 || (c >= 0x2000 && c <= 0x206F) || c === 0x20AC || c === 0x2122 || c === 0x2191 || c === 0x2193 || c === 0x2212 || c === 0x2215 || c === 0xFEFF || c === 0xFFFD;
const uncovered = [...new Set([...texts].map(ch => ch.codePointAt(0)).filter(c => !OK(c)))].map(c => 'U+' + c.toString(16).toUpperCase().padStart(4, '0') + ' ' + String.fromCodePoint(c));
if (!NOFONTS) {
  const miss = FONTS.filter(f => !fs.existsSync(path.join(D, 'src', 'fonts', f[1])));
  if (miss.length) die('font files missing in src/fonts/: ' + miss.map(f => f[1]).join(', ') + '\n  Download them as described in HANDOFF.md (step 1), or use --no-fonts for a sandbox test build only.');
  for (const f of FONTS) { const b = fs.readFileSync(path.join(D, 'src', 'fonts', f[1])); if (b.length < 5000 || b.toString('latin1', 0, 4) !== 'wOF2') die(f[1] + ' is not a woff2 font file.');
    fontCss += '@font-face{font-family:' + f[0] + ';font-style:normal;font-weight:' + f[2] + ';font-display:block;src:url(data:font/woff2;base64,' + b.toString('base64') + ') format("woff2")}\n' }
  if (oldStacks.length) die('old font stacks still in use: ' + oldStacks.join(', '));
  if (uncovered.length) die('characters the bundled fonts do not contain (draw them as pictures or replace them): ' + uncovered.join(', '));
} else { if (oldStacks.length) console.warn('WARNING: old font stacks still in use: ' + oldStacks.join(', ')); if (uncovered.length) console.warn('WARNING: characters outside the font coverage: ' + uncovered.join(', ')) }

// ---------- assemble ----------
const info = 'ads=' + (LIVE ? 'LIVE' : 'TEST') + ' fonts=' + (NOFONTS ? 'NONE (test build, do not ship)' : 'embedded');
const warn = NOFONTS ? '<script>console.warn("Kings TEST build without bundled fonts: rebuild with node build.js before shipping")</script>' : '';
html = html.replace('/*FONTS*/', () => fontCss).replace('/*CSS*/', () => css0).replace('/*ENGINE*/', () => engine).replace('/*APP*/', () => app)
  .replace('/*PACKS*/', () => JSON.stringify(PJ)).replace('/*LEARN*/', () => JSON.stringify(LJ)).replace('/*FPD*/', () => JSON.stringify(FPD))
  .replace('<!doctype html>', () => '<!doctype html><!-- Kings build: ' + info + ' -->').replace('<title>', () => '<meta name=kings-build content="' + info + '">' + warn + '<title>');
fs.mkdirSync(path.join(D, 'dist'), { recursive: true });
fs.writeFileSync(path.join(D, 'dist', 'index.html'), html);
const marker = path.join(D, 'dist', 'REBUILD-BEFORE-SHIPPING.txt');
if (NOFONTS) fs.writeFileSync(marker, 'This dist/ was built with --no-fonts (a sandbox test build): NO bundled fonts.\nBefore shipping, put the three font files in src/fonts/ and run:  node build.js --live-ads\n');
else if (fs.existsSync(marker)) fs.unlinkSync(marker);
fs.writeFileSync(path.join(D, 'dist', 'build-info.json'), JSON.stringify({ built: new Date().toISOString(), ads: LIVE ? 'live' : 'test', fonts: !NOFONTS, engineSha256: sha, dailies: PJ.dy.p.length }, null, 1));
console.log('Built dist/index.html (' + (html.length / 1024).toFixed(1) + ' KB), engine sha256 ' + sha.slice(0, 12) + (sha === ENGINE_SHA256 ? ' (verified)' : ' (CHANGED)') + ', ' + Object.keys(PJ.pk).length + ' packs, ' + PJ.dy.p.length + ' dailies, ' + Object.values(FPD).reduce((a, s) => a + s.length / 16, 0) + ' shipped fingerprints');
console.log('  ' + info);
if (LIVE) console.log('\n  *** LIVE ADS: real ad units are switched on. Never tap your own ads. ***');
if (NOFONTS) console.log('\n  *** NO FONTS: test build only. Rebuild before shipping. ***');
