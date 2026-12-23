// shared helpers for the Kings tests (Node 18+, no dependencies)
const fs=require('fs'),path=require('path');
const SRC=path.join(__dirname,'..','src');
const rd=f=>fs.readFileSync(path.join(SRC,f),'utf8');
// load source files into one scope and return the named things
function load(files,names,globals={}){const src=files.map(rd).join('\n');const gk=Object.keys(globals);
  return new Function(...gk,src+';return {'+names.join(',')+'}')(...gk.map(k=>globals[k]))}
let fails=0,passes=0;
const ok=(c,m)=>{if(c){passes++}else{fails++;console.log('  FAIL: '+m)}};
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m+' (got '+JSON.stringify(a)+', want '+JSON.stringify(b)+')');
const done=name=>{console.log((fails?'FAILED ':'PASS   ')+name+'  ('+passes+' checks'+(fails?', '+fails+' failed':'')+')');process.exit(fails?1:0)};
// seeded PRNG for repeatable tests
const rng=a=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
module.exports={load,ok,eq,done,rng,rd,SRC,fs,path};
