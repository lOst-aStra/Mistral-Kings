// Engine guard: src/engine.js must be byte-identical (sha256) AND still produce the identical boards (golden check, about 90 s)
const {ok,done,SRC,fs,path}=require('./lib');const crypto=require('crypto'),{spawnSync}=require('child_process');
const want=/ENGINE_SHA256 = '([0-9a-f]{64})'/.exec(fs.readFileSync(path.join(__dirname,'..','build.js'),'utf8'))[1];
const got=crypto.createHash('sha256').update(fs.readFileSync(path.join(SRC,'engine.js'))).digest('hex');
ok(got===want,'engine.js sha256 matches the verified engine ('+got.slice(0,12)+')');
const r=spawnSync('node',[path.join(__dirname,'engine-tools.js'),'check',path.join(SRC,'engine.js'),path.join(__dirname,'golden-engine-baseline.json')],{encoding:'utf8'});
const last=r.stdout.trim().split('\n').slice(-2).join(' | ');ok(r.status===0&&/RESULT: PASS/.test(r.stdout),'engine-tools check: '+last);
done('engine');
