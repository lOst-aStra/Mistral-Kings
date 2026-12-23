// QR / share code: round trip of the full board for every size, tamper detection, smallest version at ECC M, then OpenCV decode (qr_decode.py)
const {load,ok,eq,done}=require('./lib');const fs=require('fs'),{spawnSync}=require('child_process');
const {QRP,LDG,E,QRLIB}=load(['engine.js','qr-lib.js','ledger.js','qrpack.js'],['QRP','LDG','E:{gen}','QRLIB']);
const board=(N,D,s)=>{const it=E.gen(N,D,String(s));let x;do x=it.next();while(!x.done);return x.value};
const cases=[];
for(let N=5;N<=12;N++)for(const D of 'EMH'){const r=board(N,D,N*7+D.charCodeAt(0)),b={N,D,seed:String(100+N),reg:r.reg,pm:r.pm},code=QRP.pack(b),back=QRP.parse(code);
 ok(back&&JSON.stringify(back)===JSON.stringify(b),N+D+': pack -> parse gives the same board');ok(LDG.verifyBoard(back),N+D+': decoded board verifies as unique');
 const m=QRP.matrix(code);ok(m.n>=21&&(m.n-17)%4===0,N+D+': valid QR size '+m.n);
 // smallest version at M: one version lower must NOT fit
 const ver=(m.n-17)/4;if(ver>1){let fits=true;try{const q=QRLIB(ver-1,'M');q.addData(code,'Byte');q.make()}catch(e){fits=false}ok(!fits,N+D+': version '+(ver-1)+' cannot hold it, so '+ver+' is the smallest at M')}
 if(D=='H')cases.push({code,n:m.n,m:m.m,N,D})}
ok(cases.length===8,'one case per size');const sizes=cases.map(c=>(c.n-17)/4);console.log('  QR versions by board size 5..12:',sizes.join(','),'  code lengths:',cases.map(c=>c.code.length).join(','));
// tamper detection
const c0=cases[7].code;for(let i=3;i<c0.length;i+=7){const ch=c0[i]==='A'?'B':'A';if(c0[i]==='|')continue;ok(QRP.parse(c0.slice(0,i)+ch+c0.slice(i+1))===null||QRP.parse(c0.slice(0,i)+ch+c0.slice(i+1)).N,'(tamper probe)')}
let rej=0,tot=0;for(let i=4;i<c0.length-7;i++){if(c0[i]==='|')continue;const t=c0.slice(0,i)+(c0[i]==='A'?'B':'A')+c0.slice(i+1);tot++;if(QRP.parse(t)===null)rej++}ok(rej===tot,'every single-character change is rejected by the checksum ('+rej+'/'+tot+')');
ok(QRP.parse(c0.slice(0,-3))===null,'truncated code rejected');ok(QRP.parse('K1|4|E|1|AAAA|AAAAAA')===null,'size out of range rejected');ok(QRP.parse('hello')===null,'junk rejected');ok(QRP.parse('')===null&&QRP.parse(null)===null,'empty rejected');
eq(QRP.extract('Kings: Logic Puzzle 12x12 Hell 04:12\nSame board: '+c0+'\nthanks!'),c0,'code found inside a pasted message');ok(QRP.extract('no code here')===null,'nothing to extract');
// a code whose board is valid-looking but has no unique solution must fail verifyBoard
const bad={...QRP.parse(c0)};bad.reg=bad.reg.map(()=>0);ok(!LDG.verifyBoard(bad),'bogus board fails the verifier even with a valid checksum');
fs.writeFileSync(__dirname+'/qr-cases.json',JSON.stringify(cases.map(c=>({code:c.code,m:c.m}))));
const py=spawnSync('python3',[__dirname+'/qr_decode.py',__dirname+'/qr-cases.json'],{encoding:'utf8'});console.log(py.stdout.trim());
if(py.status===2)console.log('  (OpenCV not available: decode step SKIPPED)');else ok(py.status===0,'OpenCV decodes every QR to the exact payload');
fs.unlinkSync(__dirname+'/qr-cases.json');done('qr');
