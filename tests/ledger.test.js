// Ledger tests: symmetry/palette invariance, ground-truth collision test, weak-hash control, pool exhaustion, rebuild from prog
const {load,ok,eq,done,rng,rd}=require('./lib');
const {LDG,E}=load(['engine.js','ledger.js'],['LDG','gen','mk','grade'].map(x=>x=='gen'?'E:{gen}':x).filter(x=>x!=='mk'&&x!=='grade'));
const R=rng(12345);
// 1. boards to test with: real engine boards (every size / level) + random connected partitions
function real(N,D,s){const it=E.gen(N,D,String(s));let x;do x=it.next();while(!x.done);return x.value}
function randPart(N,r){ // random connected partition into N regions by growing from N random cells
  const g=Array(N*N).fill(-1),c=[...Array(N*N).keys()].sort(()=>r()-.5).slice(0,N);c.forEach((v,i)=>g[v]=i);
  let left=N*N-N;while(left){const i=r()*N*N|0;if(g[i]>=0)continue;const y=i/N|0,x=i%N,nb=[];if(y)nb.push(g[i-N]);if(y<N-1)nb.push(g[i+N]);if(x)nb.push(g[i-1]);if(x<N-1)nb.push(g[i+1]);const f=nb.filter(v=>v>=0);if(!f.length)continue;g[i]=f[r()*f.length|0];left--}
  return g}
const tr=(N,g,k)=>{const m=LDG.syms(N)[k];return g.map((_,i)=>g[m[i]])};
const perm=(N,g,r)=>{const p=[...Array(N).keys()].sort(()=>r()-.5);return g.map(v=>p[v])};

const REAL=[];for(let N=5;N<=12;N++)for(const D of 'EMH'){const cnt=D=='H'&&N>=10?8:D=='H'&&N>=9?40:120;for(let s=1;s<=cnt;s++){const r=real(N,D,s);if(r)REAL.push({N,reg:r.reg})}}
// 2. invariance: all 8 symmetries x random region renaming give ONE fingerprint (20,000 boards)
let inv=0,bad=0;
for(let n=0;n<20000;n++){let N=5+n%8,g;if(n%4==0){const b=REAL[(n/4|0)%REAL.length];N=b.N;g=b.reg}else g=randPart(N,R);
  const f0=LDG.fpOf(N,g);for(let k=0;k<8;k++){const g2=perm(N,tr(N,g,k),R);inv++;if(LDG.fpOf(N,g2)!==f0)bad++}}
ok(bad==0,'invariance: '+bad+' of '+inv+' transformed boards got a different fingerprint');
// a board that is NOT a symmetry of another must (almost always) differ: swapping two cells of a region boundary changes the canonical text
let diff=0;for(let n=0;n<2000;n++){const N=6+n%6,g=randPart(N,R),h=g.slice();const i=R()*N*N|0,j=R()*N*N|0;if(g[i]!==g[j]){h[i]=g[j];if(LDG.canon(N,g)!==LDG.canon(N,h))diff++}}
ok(diff>1500,'different boards must have different canonical text ('+diff+')');

// 3. ground truth: >= 300k distinct-or-equal boards; exact canonical string is the truth; the fingerprint must never merge two different ones
const TOTAL=+process.env.KINGS_LEDGER_N||300000;let bySt=new Map(),byFp=new Map(),coll=0,n=0,t0=Date.now();
const add=(N,g)=>{const c=LDG.canon(N,g),f=LDG.fpOf(N,g),key=N+':';const ex=byFp.get(N+f);n++;
  if(ex===undefined)byFp.set(N+f,c);else if(ex!==c)coll++}
for(const b of REAL)add(b.N,b.reg)   // real engine boards
const realN=n;while(n<TOTAL){const N=5+(n>>3)%8;add(N,randPart(N,R))}
ok(coll===0,'ground truth: '+coll+' false collisions among '+n+' boards ('+realN+' real engine boards, '+byFp.size+' distinct fingerprints)');
ok(byFp.size>200000,'enough distinct boards were exercised ('+byFp.size+')');
// 4. the 16-bit control MUST collide (proves the test can detect a bad fingerprint)
const wk=new Map();let wc=0;for(let i=0;i<20000;i++){const N=8,g=randPart(N,R),c=LDG.canon(N,g),f=LDG.fpOfText(c,0xff);const ex=wk.get(f);if(ex===undefined)wk.set(f,c);else if(ex!==c)wc++}
ok(wc>1000,'16-bit control variant shows collisions ('+wc+') - the test is able to catch a weak fingerprint');

// 5. pool exhaustion: a stub generator that only ever returns 3 distinct boards. All are remembered -> serve the least recently played
const mkb=(N,i)=>({N,reg:randPart(N,rng(900+i)),pm:[...Array(N).keys()]});
const pool=[0,1,2].map(i=>mkb(5,i)),led=LDG.make({},null),fps=pool.map(b=>LDG.fpOf(5,b.reg));
led.add(5,fps[1]);led.add(5,fps[2]);led.add(5,fps[0]);          // order oldest->newest: 1,2,0
let it=LDG.pick({N:5,D:'E',master:'m',ledger:led,verify:()=>true,max:40}),r=it.next(),calls=0;
while(!r.done){calls++;r=it.next(pool[calls%3])}
eq(r.value.kind,'oldest','exhausted pool serves a remembered board');eq(r.value.fp,fps[1],'...the LEAST recently played one');eq(calls,40,'exactly max tries');
// a fresh board is preferred whenever one exists
const fresh=mkb(5,77),led2=LDG.make({},null);led2.add(5,fps[0]);let k=0;it=LDG.pick({N:5,D:'E',master:'m',ledger:led2,verify:()=>true,max:40});r=it.next();
while(!r.done){k++;r=it.next(k<5?pool[0]:fresh)}
eq(r.value.kind,'new','new board found after repeats');eq(r.value.used,5,'on the 5th try');
// shipped boards count as "seen" for the generator
const sh=LDG.shippedSets({5:fps[2]}),led3=LDG.make({},sh);ok(led3.has(5,fps[2])&&!led3.has(5,fps[1]),'shipped fingerprints block the generator');
// serialisation round trip and cap
led.add(5,fps[1]);const j=led.toJSON(),led4=LDG.make(JSON.parse(JSON.stringify(j)),null);eq(led4.list(5),led.list(5),'ledger JSON round trip');
ok(LDG.make({5:'zz'},null).size(5)==0,'corrupt ledger text is ignored, not trusted');
// 6. seeds: stable, per-install, 1..99,999,999
const s1=LDG.deriveSeed('aaaa',10,'H',5),s2=LDG.deriveSeed('aaaa',10,'H',5),s3=LDG.deriveSeed('bbbb',10,'H',5);
eq(s1,s2,'seed derivation is deterministic');ok(s1!==s3,'different installs get different seeds');ok(+s1>=1&&+s1<=99999999&&s1.length<=8,'seed fits 8 digits');
// 7. verifier: accepts real boards, rejects broken ones
let vOk=0;for(let N=5;N<=12;N++){const r=real(N,'M',3);if(r&&LDG.verifyBoard({N,reg:r.reg,pm:r.pm}))vOk++}eq(vOk,8,'verifier accepts engine boards of every size');
const b=real(7,'M',5),bad1={N:7,reg:b.reg.slice(),pm:b.pm};bad1.reg[0]=(bad1.reg[0]+1)%7;
ok(!LDG.verifyBoard(bad1)||LDG.countSolutions(7,bad1.reg,2)===1,'tampered board is judged by the real solver');
ok(!LDG.verifyBoard({N:7,reg:b.reg.slice(0,48),pm:b.pm}),'wrong length rejected');ok(!LDG.verifyBoard({N:7,reg:b.reg.map(()=>0),pm:b.pm}),'one-region board rejected');
ok(!LDG.verifyBoard({N:7,reg:b.reg,pm:[0,0,1,2,3,4,5]}),'repeated colours rejected');ok(!LDG.verifyBoard(null),'null rejected');
console.log('  '+n+' boards fingerprinted in '+((Date.now()-t0)/1000|0)+'s');done('ledger');
