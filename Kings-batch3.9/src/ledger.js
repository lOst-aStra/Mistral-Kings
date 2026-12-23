// ===== LDG: no-repeat ledger, on-device board verifier, per-install seeds. Pure logic: no DOM, no engine names. =====
// canonical board = the smallest, over the 8 square symmetries, of the region grid with regions renamed by first appearance.
// fingerprint    = two independent 32-bit hashes of that text (64 bits = 8 bytes = 16 hex digits). One ledger list per board size N.
const LDG=(()=>{
const HX='0123456789abcdef',hex8=v=>(v>>>0).toString(16).padStart(8,'0'),RL='0123456789ab';
const SYM={};
function syms(N){if(SYM[N])return SYM[N];const out=[];
 for(let k=0;k<8;k++){const m=new Array(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let a=x,b=y;if(k&4)a=N-1-a;for(let q=0;q<(k&3);q++){const t=a;a=N-1-b;b=t}m[y*N+x]=b*N+a}
  out.push(m)}
 return SYM[N]=out}
function canon(N,reg){let best=null;const lab=new Int8Array(12);
 for(const m of syms(N)){lab.fill(-1);let nx=0,s='';
  for(let i=0;i<N*N;i++){const v=reg[m[i]];if(lab[v]<0)lab[v]=nx++;s+=RL[lab[v]]}
  if(best===null||s<best)best=s}
 return best}
// hash 1: FNV-1a.  hash 2: a different multiply/xor-shift design with its own seed. mask lets the tests build a weak 16-bit control.
function h1(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)}return h>>>0}
function h2(s){let h=0x9e3779b9^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16}return h>>>0}
function fpOfText(t,mask){mask=mask==null?0xffffffff:mask;return hex8((h1(t)&mask)>>>0)+hex8((h2(t)&mask)>>>0)}
const fpOf=(N,reg)=>fpOfText(canon(N,reg));
const h32=s=>(h1(s)^Math.imul(h2(s),0x2545f491))>>>0;

// ---- on-device verifier (a port of the independent checker in engine-tools.js) ----
function countSolutions(N,g,lim){let c=0,used=0,regs=0;
 const go=(y,last)=>{if(c>=lim)return;if(y===N){c++;return}
  for(let x=0;x<N;x++){if((used>>x&1)||(last>=0&&Math.abs(x-last)<2))continue;const v=g[y*N+x];if(regs>>v&1)continue;
   used|=1<<x;regs|=1<<v;go(y+1,x);used&=~(1<<x);regs&=~(1<<v)}};
 go(0,-1);return c}
function nbs(N,i){const y=i/N|0,x=i%N,a=[];if(y)a.push(i-N);if(y<N-1)a.push(i+N);if(x)a.push(i-1);if(x<N-1)a.push(i+1);return a}
function connected(N,g){for(let r=0;r<N;r++){const cells=[];for(let i=0;i<N*N;i++)if(g[i]===r)cells.push(i);if(!cells.length)return false;
 const seen=new Set([cells[0]]),st=[cells[0]];while(st.length){const i=st.pop();for(const j of nbs(N,i))if(g[j]===r&&!seen.has(j)){seen.add(j);st.push(j)}}
 if(seen.size!==cells.length)return false}return true}
const isInt=(v,a,b)=>typeof v==='number'&&Number.isInteger(v)&&v>=a&&v<=b;
// b = {N, reg:[N*N ints below N], pm:[N distinct ints 0..11]}  ->  true only for a well-formed board with exactly ONE solution
function verifyBoard(b){try{if(!b||!isInt(b.N,5,12))return false;const N=b.N;
 if(!Array.isArray(b.reg)||b.reg.length!==N*N||!b.reg.every(v=>isInt(v,0,N-1)))return false;
 if(!Array.isArray(b.pm)||b.pm.length!==N||!b.pm.every(v=>isInt(v,0,11))||new Set(b.pm).size!==N)return false;
 if(!connected(N,b.reg))return false;return countSolutions(N,b.reg,2)===1}catch(e){return false}}

// ---- per-install seeds: the master seed is random and never leaves the phone ----
const deriveSeed=(master,N,D,ctr)=>String(1+h32(master+'|'+N+'-'+D+'|'+ctr)%99999999);
function newMaster(rand){let a=[];try{const u=new Uint32Array(2);(crypto||window.crypto).getRandomValues(u);a=[u[0],u[1]]}catch(e){a=[rand()*4294967296>>>0,rand()*4294967296>>>0]}return hex8(a[0])+hex8(a[1])}

// ---- the ledger: per size N an ordered list of fingerprints (oldest first) + the shipped boards (never served as new) ----
const CAP=6000;
function make(raw,shipped){const L={},ok=/^(?:[0-9a-f]{16})*$/;
 for(let N=5;N<=12;N++){const s=raw&&typeof raw[N]==='string'&&ok.test(raw[N])?raw[N]:'',a=[];for(let i=0;i<s.length;i+=16)a.push(s.substr(i,16));L[N]={a,set:new Set(a)}}
 const sh=N=>(shipped&&shipped[N])||null;
 return{
  has(N,fp){return L[N].set.has(fp)||!!(sh(N)&&sh(N).has(fp))},
  seen(N,fp){return L[N].set.has(fp)},
  rank(N,fp){const i=L[N].a.indexOf(fp);return i},   // -1 = not played by this player (lowest = least recently played)
  add(N,fp){const l=L[N];if(l.set.has(fp)){l.a.splice(l.a.indexOf(fp),1)}else l.set.add(fp);l.a.push(fp);while(l.a.length>CAP)l.set.delete(l.a.shift())},
  size(N){return L[N].a.length},
  list(N){return L[N].a.slice()},
  toJSON(){const o={};for(let N=5;N<=12;N++)if(L[N].a.length)o[N]=L[N].a.join('');return o}}}
// Shipped fingerprints arrive as {N:'16hex16hex...'} (computed in build.js) -> {N:Set}
function shippedSets(d){const o={};for(const N in d){const s=d[N],set=new Set();for(let i=0;i<s.length;i+=16)set.add(s.substr(i,16));o[N]=set}return o}

// ---- choosing a fresh board. Drive it like:  let r=it.next(); while(!r.done){ r=it.next(generate(r.value)) } ----
// yields a seed, receives the generated board (or null). Never serves a remembered board while a new one can be found (max tries);
// if every try was a repeat (small boards), serves the least recently played one.
function* pick(o){const{N,D,master,ledger,verify}=o,max=o.max||200;let ctr=o.ctr||0;const hits=[];
 for(let i=0;i<max;i++){const seed=deriveSeed(master,N,D,ctr+i),b=yield seed;if(!b||!b.reg||!verify(b))continue;
  const fp=fpOf(N,b.reg);if(!ledger.has(N,fp))return{board:b,seed,fp,kind:'new',used:i+1};hits.push({board:b,seed,fp})}
 if(!hits.length)return null;
 let best=hits[0],br=ledger.seen(N,best.fp)?ledger.rank(N,best.fp):-1;
 for(const h of hits){const r=ledger.seen(N,h.fp)?ledger.rank(N,h.fp):-1;if(r<br){best=h;br=r}}
 return{board:best.board,seed:best.seed,fp:best.fp,kind:'oldest',used:max}}

// rebuild the ledger of boards this player has played from the old pack progress (prog['6-M'].n = how many pack puzzles are solved)
function fromProg(prog,PK){const L=make({},null);for(const k of Object.keys(prog||{})){const n=Math.min((PK[k]||[]).length,((prog[k]&&prog[k].n)|0)),N=parseInt(k);if(!(N>=5&&N<=12))continue;
 for(let i=0;i<n;i++)L.add(N,fpOf(N,[...PK[k][i].split(':')[1]].map(c=>parseInt(c,16))))}return L.toJSON()}
return{fromProg,canon,fpOf,fpOfText,h32,syms,countSolutions,connected,verifyBoard,deriveSeed,newMaster,make,shippedSets,pick,CAP}})();
