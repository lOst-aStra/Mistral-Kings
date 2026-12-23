// one-off: append ~5 years of dailies to src/packs.json (keeps the first 400 byte-identical), all distinct by canonical fingerprint
const fs=require('fs');const {load}=require('../tests/lib');
const {LDG,E}=load(['engine.js','ledger.js'],['LDG','E:{gen}']);
const P=JSON.parse(fs.readFileSync(__dirname+'/../src/packs.json','utf8')),have=new Set();
const fpOf=(N,regStr)=>LDG.fpOf(N,[...regStr].map(c=>parseInt(c,16)));
let dup0=0;for(const[k,a]of Object.entries(P.pk))for(const e of a){const f=fpOf(parseInt(k),e.split(':')[1]);if(have.has(f))dup0++;have.add(f)}
const dd=new Set();for(const e of P.dy.p){const m=/^(\d+)([EMHX]):(\d+):(\w+):(\w+)$/.exec(e);const f=fpOf(+m[1],m[4]);if(have.has(f)||dd.has(f))dup0++;dd.add(f);have.add(f)}
console.log('existing duplicates among packs+first 400 dailies (left untouched):',dup0);
const cyc=['8H','9H','10H','9X','6E','7M','8M'],START=400,END=2230;let made=0,bumped=0;
for(let i=START;i<END;i++){const c=cyc[i%7],N=parseInt(c),D=c.slice(-1);let seed=700000+i*101,tries=0;
  for(;;tries++){const it=E.gen(N,D,String(seed));let x;do x=it.next();while(!x.done);const r=x.value;
    if(r){const f=LDG.fpOf(N,r.reg);if(!have.has(f)&&LDG.verifyBoard({N,reg:r.reg,pm:r.pm})){have.add(f);P.dy.p.push(N+D+':'+seed+':'+r.reg.map(v=>v.toString(16)).join('')+':'+r.pm.map(v=>v.toString(16)).join(''));break}}
    seed++;bumped++}
  made++}
fs.writeFileSync(__dirname+'/../src/packs.json',JSON.stringify(P));console.log('made',made,'bumped seeds',bumped,'total dailies',P.dy.p.length);
