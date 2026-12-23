#!/usr/bin/env node
// Runs every test. Usage: node tests/run-all.js            (all, about 3 minutes)
//                        node tests/run-all.js --quick     (skips the 90 s engine golden check and the browser test)
const {spawnSync}=require('child_process'),path=require('path'),quick=process.argv.includes('--quick');
const T=['util','daily','backup','purchases','migration','victory','qr','ledger'].concat(quick?[]:['engine']);
let bad=0;const t0=Date.now();
for(const t of T){const r=spawnSync('node',[path.join(__dirname,t+'.test.js')],{encoding:'utf8',env:{...process.env}});process.stdout.write(r.stdout);if(r.stderr.trim())process.stdout.write(r.stderr);if(r.status!==0)bad++}
if(!quick){const py=spawnSync('python3',[path.join(__dirname,'browser-smoke.py')],{encoding:'utf8'});
  if(py.status===2)console.log('SKIPPED browser-smoke (needs: pip install playwright opencv-python-headless, a Chromium, and dist/index.html built)\n'+py.stdout);else{process.stdout.write(py.stdout);if(py.stderr.trim())process.stdout.write(py.stderr);if(py.status!==0)bad++}}
console.log('\n'+(bad?bad+' TEST FILE(S) FAILED':'ALL TESTS PASSED')+'  ('+Math.round((Date.now()-t0)/1000)+' s)');process.exit(bad?1:0);
