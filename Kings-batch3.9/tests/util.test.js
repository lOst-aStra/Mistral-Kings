const {load,ok,eq,done,rng}=require('./lib');const crypto=require('crypto');
const {SHA,DTS}=load(['sha.js','dates.js'],['SHA','DTS']);const R=rng(7);
for(const s of ['','abc','The quick brown fox jumps over the lazy dog','é€😀 unicode','x'.repeat(55),'x'.repeat(56),'x'.repeat(64),'y'.repeat(1000)])eq(SHA.hash(s),crypto.createHash('sha256').update(s).digest('hex'),'sha256 of '+JSON.stringify(s.slice(0,12))+'('+s.length+')');
for(let i=0;i<200;i++){const s=Array.from({length:R()*300|0},()=>String.fromCharCode(32+R()*95)).join('');if(SHA.hash(s)!==crypto.createHash('sha256').update(s).digest('hex')){ok(false,'random sha mismatch');break}}
ok(true,'random sha ok');done('sha256');
