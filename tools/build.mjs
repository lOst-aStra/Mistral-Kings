// Build: inject engine + app into the shell to produce the self-contained index.html.
// Usage: node tools/build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const engine = readFileSync(join(root, 'tools/engine.js'), 'utf8');
const app = readFileSync(join(root, 'src/app.js'), 'utf8');
let shell = readFileSync(join(root, 'src/shell.html'), 'utf8');

for (const [name, src] of [['/*__ENGINE__*/', engine], ['/*__APP__*/', app]]) {
  if (!shell.includes(name)) throw new Error('placeholder missing: ' + name);
  if (src.includes('</scr' + 'ipt>')) throw new Error('source contains a closing script tag: ' + name);
  shell = shell.replace(name, () => src);
}

writeFileSync(join(root, 'index.html'), shell);
mkdirSync(join(root, 'icons'), { recursive: true });
console.log('index.html written,', (shell.length / 1024).toFixed(1), 'KB');
