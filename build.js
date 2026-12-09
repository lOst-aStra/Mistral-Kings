#!/usr/bin/env node
/* build.js - joins src/ into ONE file: dist/index.html   (Node 18+, no dependencies)
 *   node build.js                       build
 *   node build.js --allow-engine-change use after an INTENTIONAL engine edit (then re-record the golden file)
 * Safety nets: refuses to build if src/engine.js changed from the verified copy,
 * and if app.js refers to an element id that the HTML does not contain. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const D = __dirname, rd = f => fs.readFileSync(path.join(D, 'src', f), 'utf8');
const ENGINE_SHA256 = '58b2cd5dd393c662335b5fa910facb26fdc0397bacd1affa32dc3a1d99b5b229'; // verified 8 Dec 2026: golden check PASS

const engine = rd('engine.js'), css = rd('app.css'), app = rd('app.js'); let html = rd('index.template.html');
const sha = crypto.createHash('sha256').update(engine).digest('hex');
if (sha !== ENGINE_SHA256 && !process.argv.includes('--allow-engine-change')) {
  console.error('STOP: src/engine.js differs from the verified engine.\n  expected ' + ENGINE_SHA256 + '\n  found    ' + sha +
    '\nIf this is intentional, run the golden check, then build with --allow-engine-change.'); process.exit(1);
}
for (const k of ['/*CSS*/', '/*ENGINE*/', '/*APP*/']) if (html.split(k).length !== 2) { console.error('Template needs exactly one ' + k); process.exit(1); }
const ids = new Set([...html.matchAll(/\bid=["']?([\w-]+)/g)].map(m => m[1]));
const missing = [...new Set([...app.matchAll(/\$\('#([\w-]+)'\)/g)].map(m => m[1]))].filter(i => !ids.has(i));
if (missing.length) { console.error('app.js uses ids missing from the HTML: ' + missing.join(', ')); process.exit(1); }
if (/<\/script/i.test(engine + app)) { console.error('"</script" inside a script would break the page'); process.exit(1); }

html = html.replace('/*CSS*/', () => css).replace('/*ENGINE*/', () => engine).replace('/*APP*/', () => app);
fs.mkdirSync(path.join(D, 'dist'), { recursive: true });
fs.writeFileSync(path.join(D, 'dist', 'index.html'), html);
console.log('Built dist/index.html (' + (html.length / 1024).toFixed(1) + ' KB), engine sha256 ' + sha.slice(0, 12) + (sha === ENGINE_SHA256 ? ' (verified)' : ' (CHANGED)'));
