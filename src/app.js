const APP_VER='0.6.0',SCHEMA=5;
const PL=['#a8bde0','#93d0d6','#d0f0fc','#a58f7e','#fdd5a8','#b8a8e8','#9ecb9a','#f29c9c','#e0b8e8','#f2dabc','#fd9e72','#f2e49c'],CN=['blue','teal','ice','mocha','apricot','violet','sage','rose','lilac','sand','orange','butter'],DN={E:'Easy',M:'Medium',H:'Hard',X:'Hell'},LV={E:'A gentle start: simple deductions, no guessing.',M:'A little more to think about.',H:'Group logic and careful what-ifs.',X:'Chains of what-ifs. Bring patience.'},TQ=['Check','Forced single','Propagation','Region to line','Line to region','Group confinement','Adjacency contradiction','Forcing chain'];
const CR='<i></i><svg viewBox="0 0 24 24"><path d="M4 19h16l1.2-10-5 4L12 5 7.8 13l-5-4z"/></svg>';
const $=s=>document.querySelector(s),E=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e},IC=n=>'<svg class=ico><use href="#i-'+n+'"/></svg>';

// ---- native bridge (Capacitor). Every call is optional: in a plain browser all of these are null. NOT tested on a device by Claude. ----
const CAP=window.Capacitor,NAT=!!(CAP&&CAP.isNativePlatform&&CAP.isNativePlatform());
const plug=n=>{try{if(!NAT)return null;if(CAP.Plugins&&CAP.Plugins[n])return CAP.Plugins[n];if(CAP.registerPlugin)return CAP.registerPlugin(n);return null}catch(e){return null}};
const PA=plug('App'),PH=plug('Haptics'),PS=plug('Share'),PF=plug('Filesystem'),PKN=plug('Kings');
const AR='<svg class=ar viewBox="0 0 18 10" aria-hidden=true><path d="M1.5 5h14M11.5 1.2 15.5 5l-4 3.8"/></svg>';   // arrow drawn as a picture, not a font character

// ---- storage: same keys and shapes as before, so existing saves keep working. New keys: sel (last size/level). New settings fields get defaults. ----
let mem={};const LSW=(()=>{try{localStorage.setItem('_t','1');localStorage.removeItem('_t');return localStorage}catch(e){return null}})();const ld=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return mem[k]}},sv=(k,v)=>{mem[k]=v;try{localStorage.setItem(k,JSON.stringify(v))}catch(e){nsw||(nsw=1,toast('Progress cannot be saved in this browser.'))}};
let RECOV=0,MIGR={status:'current'};   // 1) an interrupted restore is rolled back, 2) schema 4 -> 5 runs once, with a snapshot of every key first
try{if(LSW){RECOV=BKP.recover(LSW);MIGR=MIG.run(LSW,{now:Date.now(),seen:p=>LDG.fromProg(p,PKD.pk)})}}catch(e){}
let ST=Object.assign({th:'sys',err:1,auto:1,hap:1,snd:1,side:'r',tm:0,cb:0},ld('set')),ZS=Object.assign({n:0,b:{},tt:0,tc:0,nh:0,sk:{c:0,b:0,l:''}},ld('stats')),sel=Object.assign({N:6,D:'E'},ld('sel')),S=null,T=null,TI=0,tutRet='home',setRet='home',tmr=[],last=performance.now(),cancel=null,scr='home',nsw=0;
let MSD=Object.assign({m:'',c:{}},ld('mseed'));if(!/^[0-9a-f]{16}$/.test(MSD.m)){MSD={m:LDG.newMaster(Math.random),c:{}};sv('mseed',MSD)}   // per-install random master seed: never leaves the phone
const SHIP=LDG.shippedSets(FPD);let LED=LDG.make(ld('seen'),SHIP);const ledSave=()=>sv('seen',LED.toJSON());
let CLK={s:Object.assign({mx:'',cd:''},ld('dmax')),rolled:false};
let prog=ld('prog')||{},daily=ld('daily')||{};   // prog['6-M']={n: puzzles solved in that pack}; daily['y-m-d']={t: best time, hu: hints}
const fmt=ms=>{const s=ms/1000|0;return(s/60|0)+':'+String(s%60).padStart(2,'0')},rnd=()=>String(Math.random()*99999+1|0),fmtP=ms=>{const s=ms/1000|0;return String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
// timer digits sit in fixed-width cells, so the clock never jiggles (no reliance on tabular-number font features)
const tmCells=s=>[...s].map(ch=>'<i class="'+(ch==':'?'cl':'d')+'">'+ch+'</i>').join(''),tmSet=(el,ms)=>{const s=fmt(ms);if(el.dataset.v!==s){el.dataset.v=s;el.innerHTML=tmCells(s)}};
const fontsReady=()=>Promise.race([Promise.all(['600 20px Manrope','700 20px Fraunces','600 20px Fraunces'].map(f=>document.fonts?document.fonts.load(f):0)).catch(()=>0),new Promise(r=>setTimeout(r,1500))]);
function toast(m){const e=E('div','ts',m);document.body.append(e);setTimeout(()=>e.remove(),2800)}
const canHap=NAT||!!navigator.vibrate;
const vib=p=>{if(!ST.hap)return;const d=Array.isArray(p)?p[0]:p,fb=()=>{if(navigator.vibrate)try{navigator.vibrate(p)}catch(e){}};if(PH)try{PH.vibrate({duration:d}).catch(fb)}catch(e){fb()}else fb()};
// native haptic kinds: tick (switches), soft / medium (win sequence), done (card)
const hap=k=>{if(!ST.hap)return;const m={tick:['LIGHT',8],soft:['LIGHT',14],medium:['MEDIUM',22],done:['SUCCESS',[30,60,40]]}[k];if(!m)return;
 if(PH)try{(k=='done'?PH.notification({type:'SUCCESS'}):PH.impact({style:m[0]})).catch(()=>vib(m[1]));return}catch(e){}vib(m[1])};

// sounds are synthesised with Web Audio, so they follow the headphones and the media volume
let AC;const snd=k=>{if(!ST.snd)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.state=='suspended'&&AC.resume();const t=AC.currentTime,tn=(f,d,ty,v,a)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.value=f;g.gain.setValueAtTime(0,t+a);g.gain.linearRampToValueAtTime(v,t+a+.012);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);o.connect(g);g.connect(AC.destination);o.start(t+a);o.stop(t+a+d+.03)};
({dot:()=>tn(540,.08,'triangle',.07,0),king:()=>{tn(392,.2,'sine',.13,0);tn(587,.24,'sine',.1,.07)},undo:()=>tn(300,.1,'triangle',.06,0),err:()=>{tn(170,.2,'square',.04,0);tn(150,.2,'square',.04,.09)},hint:()=>{tn(660,.12,'sine',.08,0);tn(880,.18,'sine',.07,.09)},win:()=>[523.25,659.25,783.99].forEach((f,i)=>tn(f,.95,'sine',.075,i*.17))})[k]()}catch(e){}};

function wave(s){s.cells.forEach((c,i)=>{if(s.kg[i])c.style.setProperty('--w',(i/s.N|0)*80+'ms')});for(let i=0;i<44;i++){const e=E('b','cf');e.style.cssText='--x:'+Math.random()*100+'vw;--r:'+(Math.random()*720-360)+'deg;--t:'+(1.5+Math.random()*1.3)+'s;--c:'+PL[i%12]+';--s:'+(6+Math.random()*8)+'px';document.body.append(e);setTimeout(()=>e.remove(),3200)}}

const dk=h=>{const c=[1,3,5].map(i=>parseInt(h.substr(i,2),16)),b=[30,36,46];return'#'+c.map((v,i)=>Math.round(v*.56+b[i]*.44).toString(16).padStart(2,'0')).join('')};
function theme(){const d=ST.th=='dark'||ST.th=='sys'&&matchMedia('(prefers-color-scheme:dark)').matches,r=document.documentElement;r.dataset.t=d?'d':'l';r.dataset.side=ST.side=='l'?'l':'r';r.toggleAttribute('data-cb',!!ST.cb);PL.forEach((h,i)=>r.style.setProperty('--r'+i,d?dk(h):h));$('meta[name=theme-color]').content=d?'#161b22':'#f5f1ed';if(PKN)try{PKN.setBars({dark:d}).catch(()=>{})}catch(e){}swCss(d)}

// ---- screens ----
function show(n){if(n!='win'&&n!='game')vicClean();document.querySelectorAll('.s').forEach(e=>e.classList.toggle('on',e.id==n||n=='win'&&e.id=='game'));scr=n}
const clo=()=>{$('#ov').className='';$('#ov').innerHTML=''};
function mo(h,bs){const o=$('#ov'),c=E('div','cd',h);bs.forEach(([t,f,p])=>{const b=E('button','b'+(p?' p':''),t);b.onclick=()=>{clo();f&&f()};c.append(b)});o.innerHTML='';o.append(c);o.className='on'}
function closeStale(){const g=ld('game');if(DTS.stale(g,today())&&!(S&&scr=='game'&&!S.done&&S.dy==g.dy)){sv('game',null);return true}return false}   // yesterday's daily cannot be continued
function clockCheck(){const g=DTS.guard(CLK.s,today());CLK.s=g.s;CLK.rolled=g.rolled;sv('dmax',CLK.s)}
function home(){sav();clockCheck();closeStale();show('home');const g=ld('game');$('#co').style.display=g?'':'none';$('#pl').className='b cta'+(g?'':' p');if(g)$('#cos').textContent=(g.dy?'Daily · ':'')+g.N+'×'+g.N+' · '+DN[g.D]+' · '+fmt(g.t||0);const dn=!!daily[today()],p=$('#dyp');p.textContent=dn?'Done':'Today';p.classList.toggle('ok',dn)}
function sav(){if(S&&!S.demo)sv('game',S.done?null:{N:S.N,D:S.D,seed:S.seed,reg:S.reg,pm:S.pm,kg:S.kg,md:S.md,h:S.h,t:Math.round(S.t),go:S.go,hu:S.hu||0,cp:S.cp||null,pk:S.pk||null,dy:S.dy||null,...(S.sh?{sh:1}:{})})}

// ================= the board: shared by the game and the tutorial =================
const aOn=s=>s.ao!=null?!!s.ao:!!ST.auto;
function errs(s){const{N,reg,kg}=s,K=[],e=new Set;kg.forEach((v,i)=>v&&K.push(i));
for(let a=0;a<K.length;a++)for(let b=a+1;b<K.length;b++){const i=K[a],j=K[b],y=i/N|0,x=i%N,v=j/N|0,w=j%N;if(y==v||x==w||reg[i]==reg[j]||Math.abs(y-v)<2&&Math.abs(x-w)<2){e.add(i);e.add(j)}}return{K,e}}
function auto(s,K){const{N,reg}=s,A=new Uint8Array(N*N);for(const i of K){const y=i/N|0,x=i%N;for(let j=0;j<N*N;j++){const v=j/N|0,w=j%N;if(j!=i&&(v==y||w==x||reg[j]==reg[i]||Math.abs(v-y)<2&&Math.abs(w-x)<2))A[j]=1}}return A}
// ---- the colour layer: ONE svg per board, drawn in board pixels. Colours and patterns run unbroken across cells and region borders. ----
let PU=0;const RO=typeof ResizeObserver!='undefined'?new ResizeObserver(es=>es.forEach(e=>patFit(e.target))):null;
function patBuild(s,host){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','pat');svg.setAttribute('aria-hidden','true');host.prepend(svg);host._pat={s,id:'b'+(++PU),w:0};patFit(host);RO&&RO.observe(host)}
function patFit(host){const o=host._pat;if(!o)return;const W=host.clientWidth;if(!W||o.w===W)return;o.w=W;const{s,id}=o,N=s.N,svg=host.querySelector('svg.pat');if(!svg)return;
 const T=patT(W/N),e=k=>Math.round(k*W/N),D=Array.from({length:N},()=>'');
 for(let i=0;i<N*N;i++){const cx=i%N,cy=i/N|0,x=e(cx),y=e(cy),x2=e(cx+1),y2=e(cy+1);D[s.reg[i]]+='M'+x+' '+y+'h'+(x2-x)+'v'+(y2-y)+'h'+(x-x2)+'z'}
 let h='<defs>';for(let p=1;p<12;p++)h+=patSvg(p,T,id+'p'+p);h+='</defs>';
 for(let r=0;r<N;r++){const p=s.pm[r];h+='<path class=rg data-r='+r+' d="'+D[r]+'" style="fill:var(--r'+p+')"/>'+(p?'<path class=pt d="'+D[r]+'" fill="url(#'+id+'p'+p+')"/>':'')}
 svg.setAttribute('viewBox','0 0 '+W+' '+W);svg.innerHTML=h}
// colour swatches inside hint texts get the same patterns (injected as CSS, follows the theme)
function swCss(d){let st=document.getElementById('swcss');if(!st){st=document.createElement('style');st.id='swcss';document.head.append(st)}const col=d?'rgba(255,255,255,.30)':'rgba(45,35,25,.38)';
 st.textContent=Array.from({length:11},(_,k)=>k+1).map(p=>'html[data-cb] .sw[data-p="'+p+'"]{background-image:'+patUri(p,6,col)+'}').join('')}
function buildBoard(s,host){const{N,reg,pm}=s;host.innerHTML='';host.className='bd';host.style.setProperty('--cs','calc(var(--bsz) / '+N+')');host.style.gridTemplateColumns='repeat('+N+',1fr)';s.cells=[];
for(let i=0;i<N*N;i++){const y=i/N|0,x=i%N,c=E('div','c'+(y?reg[i-N]!=reg[i]?' bt':'':' y0')+(x?reg[i-1]!=reg[i]?' bl':'':' x0'),CR);c.dataset.i=i;c.tabIndex=0;c.setAttribute('role','gridcell');c.dataset.p=pm[reg[i]];c.style.setProperty('--d',(x+y)*24+'ms');host.append(c);s.cells.push(c)}patBuild(s,host);host.classList.add('in');setTimeout(()=>host.classList.remove('in'),1600)}
function paintBoard(s){const{K,e}=errs(s),A=aOn(s)?auto(s,K):[],h=s.hn,lh=s.lh||{},N=s.N,fe=s.fe||ST.err,
hc=new Set((h&&h.ca||[]).concat(lh.c||[])),he=new Set((h?(h.el||[]).concat(h.pl!=null?[h.pl]:[]):[]).concat(lh.e||[])),hl=new Set(lh.s||[]),hr=new Set(h&&h.rm||[]);
s.cells.forEach((c,i)=>{const k=s.kg[i],d=!k&&(s.md[i]||A[i]),t=c.classList;t.toggle('king',!!k);t.toggle('dot',!!d);t.toggle('err',!!(fe&&e.has(i)));t.toggle('hc',hc.has(i));t.toggle('he',he.has(i));t.toggle('hl',hl.has(i));t.toggle('hr',hr.has(i));
c.setAttribute('aria-label','Row '+((i/N|0)+1)+', column '+(i%N+1)+', '+CN[s.pm[s.reg[i]]]+' region, '+(k?'king':d?'dot':'empty'))});
if(e.size>(s.ec||0)){snd('err');vib([30,40,30])}s.ec=e.size;return e}
// history entry = [kings, dots]; one entry per tap and per drag stroke
// mg=1: this change belongs to the previous history entry (a quick double tap), so one Undo reverts both
function commit(s,f,mg){const p=[s.kg.join(''),s.md.join('')];f();const a=s.kg.join(''),b=s.md.join('');if(mg&&s.h.length){const t=s.h[s.h.length-1];if(t[0]==a&&t[1]==b)s.h.pop();return 1}if(p[0]==a&&p[1]==b)return 0;s.h.push(p);if(s.h.length>300)s.h.shift();return 1}
// tap cycle. Dot first: empty > dot > king > empty.  King first: empty > king > dot > empty.  A cell dotted automatically counts as "dot" (dot-first) or "empty" (king-first).
function tapCell(s,i){if(s.done||s.frz)return;if(s.lock&&s.lock.has(i)){vib(8);return}
const k=s.kg[i],m=s.md[i],A=aOn(s)&&auto(s,errs(s).K)[i],now=performance.now(),mg=!!(s.lt&&s.lt.i==i&&now-s.lt.t<500&&s.lt.n==s.h.length&&s.h.length);let nk=k,nm=m;
if(ST.tm){if(k){nk=0;nm=1}else if(m)nm=0;else nk=1}else{if(k){nk=0;nm=0}else if(m||A){nk=1;nm=0}else nm=1}
if(!commit(s,()=>{s.kg[i]=nk;s.md[i]=nm},mg))return;s.lt={i,t:now,n:s.h.length};s.chg();
if(!s.done){if(nk&&!k){snd('king');vib(30)}else if(nm&&!m){snd('dot');vib(14)}else{snd('undo');vib(12)}}}
// pointer handling: a plain tap cycles the cell; pressing and sliding across cells paints dots (or erases them if you started on a dot)
function attach(host,get){let d=null;
const at=(x,y)=>{const el=document.elementFromPoint(x,y),c=el&&el.closest&&el.closest('.c');return c&&host.contains(c)?+c.dataset.i:-1};
const mark=(s,i)=>{if(d.m=='p'){if(!s.kg[i]&&!s.md[i]&&!d.A[i]&&!(s.lock&&s.lock.has(i))){s.md[i]=1;d.n++;vib(6)}}else if(s.md[i]){s.md[i]=0;d.n++;vib(6)}};
host.addEventListener('pointerdown',e=>{const s=get();if(!s||s.done||s.frz||!e.isPrimary)return;const i=at(e.clientX,e.clientY);if(i<0)return;d={i,id:e.pointerId,m:0,l:i,n:0,snap:null,A:null};try{host.setPointerCapture(e.pointerId)}catch(_){}});
host.addEventListener('pointermove',e=>{if(!d||e.pointerId!=d.id)return;const s=get(),i=at(e.clientX,e.clientY);if(!s||s.pan||i<0||i==d.l)return;
if(!d.m){if(s.kg[d.i])d.m='x';else{d.m=s.md[d.i]?'e':'p';d.snap=[s.kg.join(''),s.md.join('')];d.A=aOn(s)?auto(s,errs(s).K):[];mark(s,d.i)}}
d.l=i;if(d.m!='x'){mark(s,i);s.paint()}});
const end=e=>{if(!d||e.pointerId!=d.id)return;const s=get(),x=d;d=null;try{host.releasePointerCapture(e.pointerId)}catch(_){}if(!s||s.done)return;
if(!x.m){if(!s.pan&&e.type=='pointerup'&&at(e.clientX,e.clientY)==x.i)tapCell(s,x.i);return}
if(x.m=='x')return;if(s.md.join('')==x.snap[1]){s.paint();return}
s.h.push(x.snap);s.strokeN=x.n;snd(x.m=='p'?'dot':'undo');s.chg()};
host.addEventListener('pointerup',end);host.addEventListener('pointercancel',end);
host.addEventListener('keydown',e=>{const s=get(),c=e.target.closest('.c');if(!s||!c)return;const i=+c.dataset.i,N=s.N;
if(e.key=='Enter'||e.key==' '){e.preventDefault();tapCell(s,i)}
if(e.key=='k'||e.key=='K'){if(!s.done&&commit(s,()=>{s.kg[i]=+!s.kg[i];s.md[i]=0})){s.chg()}}
const a={ArrowUp:-N,ArrowDown:N,ArrowLeft:-1,ArrowRight:1}[e.key];if(a){e.preventDefault();const j=i+a;if(s.cells[j]&&(Math.abs(a)==N||(j/N|0)==(i/N|0)))s.cells[j].focus()}})}

// ---- hint text (works for any board state) ----
const nm=(s,u)=>u<s.N?'<i class=sw data-p='+s.pm[u]+' style="background-color:var(--r'+s.pm[u]+')"></i>'+CN[s.pm[u]]:u<2*s.N?'row '+(u-s.N+1):'column '+(u-2*s.N+1),L=(s,a)=>a.map(u=>nm(s,u)).join(' + '),cp=(s,i)=>'row '+((i/s.N|0)+1)+', col '+(i%s.N+1);
const msg=(s,q)=>q.t==1?'Only one cell is left in '+nm(s,q.xs[0])+': '+cp(s,q.pl)+'. The king goes there.':q.t<6?'Look at '+L(s,q.xs)+': '+(q.xs.length>1?'they fit':'it fits')+' only in '+L(s,q.ys)+', so the other cells of '+L(s,q.ys)+' are out.':q.t==6?'A king at '+cp(s,q.el[0])+' would leave '+nm(s,q.xs[0])+' with nowhere for its king.':'A king at '+cp(s,q.el[0])+' leads to a contradiction after '+q.d+' forced steps, so that cell is out.';
// user dots that leave some region, row or column with no cell for its king (found by testing the units one at a time, never by looking at the solution)
function blk(G,e0,md){const{N,u}=G,rm=new Set();for(let g=0;g<3*N;g++){const t=cl(e0);md.forEach((v,i)=>{if(v&&!rm.has(i))t.c[i]=0});const q=step(G,t,1);if(!q||q.bad==null)break;let a=0;for(const j of u[q.bad])if(md[j]&&e0.c[j]&&!rm.has(j)){rm.add(j);a=1}if(!a)break}return[...rm]}
function mkHint(s){const G=s.G,{K,e}=errs(s);
if(e.size)return{t:0,na:1,el:[...e],m:'These kings clash: two share a row, column or region, or they touch. Remove one.'};
const es=init(G);K.forEach(i=>put(G,es,i));const e0=cl(es);s.md.forEach((v,i)=>{if(v)es.c[i]=0});let q=step(G,es,7),n='',rm=[];if(q&&q.bad!=null){rm=blk(G,e0,s.md);q=step(G,e0,7);n=rm.length?' Some of your dots were in the way. Apply clears them too.':' Your dots were ignored for this hint.'}
return!q?{na:1,m:'No logical step found from here. Undo a few moves and try again.'}:q.bad!=null?{na:1,m:'A region, row or column has no cell left for its king, so one of your kings is wrong. Undo recent moves.'}:{...q,m:msg(s,q)+n,rm}}

// ================= new puzzle =================
function setup(){const z=$('#sz');
 if(!z.children.length)for(let n=5;n<=12;n++){const b=E('button','chip',n+'×'+n);b.setAttribute('aria-label',n+' by '+n);b.onclick=()=>{sel.N=n;sv('sel',sel);setup()};z.append(b)}
 [...z.children].forEach((b,i)=>b.classList.toggle('on',i+5==sel.N));
 if(!SGD){SGD=seg(['E','M','H','X'].map(k=>[k,DN[k]]),()=>sel.D,v=>{sel.D=v;sv('sel',sel);setup()});$('#df').replaceWith(SGD);SGD.id='df'}else SGD.up();
 const bt=ZS.b[sel.N+'-'+sel.D];$('#dd').innerHTML='<b>'+DN[sel.D]+'.</b> '+LV[sel.D]+(bt?' Your best: <b>'+fmt(bt)+'</b>.':'');$('#rs').textContent=''}
let SGD=null;
// ---- making a puzzle: on the main thread, in short slices, behind the "Building your puzzle" screen ----
function make(N,D,seed,cb){let dead=0;const it=gen(N,D,seed),f=()=>{if(dead)return;const t=performance.now();let r;do r=it.next();while(!r.done&&performance.now()-t<14);r.done?cb(r.value):setTimeout(f,0)};setTimeout(f,60);return()=>{dead=1}}
const vfy=(N,r)=>!!r&&LDG.verifyBoard({N,reg:r.reg,pm:r.pm});
// a fresh board: new seeds from this phone's master seed until the board is one this player (and the shipped packs) have never had
function drive(N,D,cb){let dead=0,cur=null;const it=LDG.pick({N,D,master:MSD.m,ctr:MSD.c[N+'-'+D]||0,ledger:LED,verify:b=>LDG.verifyBoard({N,reg:b.reg,pm:b.pm})});let st=it.next();
 const go=()=>{if(dead)return;if(st.done)return cb(st.value);cur=make(N,D,st.value,r=>{st=it.next(r);go()})};go();return()=>{dead=1;cur&&cur()}}
const BLD='<svg class=lg viewBox="0 0 24 24" style="animation:pl .8s ease-in-out infinite alternate;margin:auto"><path d="M4 19h16l1.2-10-5 4L12 5 7.8 13l-5-4z"/></svg><p>Building your puzzle</p>';
function busy(){let shown=0;const t=setTimeout(()=>{shown=1;mo(BLD,[['Cancel',()=>{cancel&&cancel();cancel=null}]])},150);return()=>{clearTimeout(t);shown&&clo()}}
function loading(N,D,seed){const end=busy();cancel=make(N,D,seed,r=>{cancel=null;end();if(vfy(N,r))begin({N,D,seed,reg:r.reg,pm:r.pm});else{const m='No puzzle found for that seed. Try another.';scr=='setup'?$('#rs').textContent=m:toast(m)}})}
function freshPuzzle(N,D){const end=busy(),key=N+'-'+D;cancel=drive(N,D,res=>{cancel=null;end();if(!res){toast('Could not build a puzzle. Please try again.');return}MSD.c[key]=(MSD.c[key]||0)+res.used;sv('mseed',MSD);begin({N,D,seed:res.seed,reg:res.board.reg,pm:res.board.pm})})}
function nextPuzzle(N,D){const k=N+'-'+D,n=pkDone(k);if(n<pkLen(k))return beginPack(k,n);freshPuzzle(N,D)}


// ================= the game =================
function gstart(){vicClean();zoomOff();$('#zm').classList.toggle('zh',S.N<9);S.G=mk(S.N,S.reg);S.paint=paint;S.chg=gchg;S.ec=0;buildBoard(S,$('#bd'));$('#gs').textContent=S.N+'×'+S.N+' · '+DN[S.D];paint();show('game')}
function begin(p){if(!p.pk&&!p.dy&&!p.demo){LED.add(p.N,LDG.fpOf(p.N,p.reg));ledSave()}S={...p,kg:Array(p.N*p.N).fill(0),md:Array(p.N*p.N).fill(0),h:[],t:0,go:0,done:0,hn:null,hu:0,cp:null};gstart();sav()}
const tip=()=>(ST.tm?'Tap: king '+AR+' dot '+AR+' clear.':'Tap: dot '+AR+' king '+AR+' clear.')+' Drag across cells to mark many at once. Hint explains the next logical step.';
function paint(){paintBoard(S);const h=S.hn;$('#hx').innerHTML=h?'<div class=hm>'+h.m+'<small>'+TQ[h.t||0]+'</small></div>':'<div class=tip>'+tip()+'</div>';$('#bb').classList.toggle('hn',!!h);$('#ap').style.display=h&&!h.na?'':'none';$('#cpb').classList.toggle('has',!!S.cp)}
function gchg(){if(!S.go){S.go=1;last=performance.now()}S.hn=null;paint();chk();sav()}
function chk(){const{K,e}=errs(S);if(K.length!=S.N||e.size)return;S.done=1;sv('game',null);
const k=S.N+'-'+S.D,pb=ZS.b[k],nb=!pb||S.t<pb;ZS.n++;ZS.tt+=Math.round(S.t);ZS.tc++;if(!S.hu)ZS.nh++;skHit();if(nb)ZS.b[k]=Math.round(S.t);sv('stats',ZS);
if(S.pk){const g=prog[S.pk.k]=prog[S.pk.k]||{n:0};if(S.pk.i>=g.n)g.n=S.pk.i+1;sv('prog',prog)}
if(S.dy&&!CLK.rolled){DTS.record(daily,S.dy,Math.round(S.t),S.hu||0);sv('daily',daily)}   // counts for the day it was STARTED, even if finished after midnight
victory(nb)}

// ================= the win sequence: about 2.6 s, tap to skip =================
let VR=null,VX={},vsk=0;const RMOT=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
function vicClean(){VR&&VR.cancel();VR=null;VX.raf&&cancelAnimationFrame(VX.raf);VX.rt&&cancelAnimationFrame(VX.rt);VX.cv&&VX.cv.remove();VX.sh&&VX.sh.remove();VX={};
 const b=$('#bd'),g=$('#game'),w=$('#win');b.classList.remove('vic','vd','vds','lf');g.classList.remove('vf','vsk');w.classList.remove('up','ntr','rm');b.querySelectorAll('.kr,.rp').forEach(c=>c.classList.remove('kr','rp'));gw.style.transform='';gw.style.transformOrigin=''}
function victory(nb){vicClean();zoomOff();const b=$('#bd');b.classList.add('vic');S.cells.forEach((c,i)=>{if(S.kg[i])c.style.setProperty('--w',(i/S.N|0)*70+'ms')});
 const kings=[];S.kg.forEach((v,i)=>v&&kings.push({r:S.reg[i],i}));
 const fx={haptic:a=>hap(a),chime:()=>snd('win'),dots:()=>b.classList.add('vd'),
  pulse:r=>{const p=b.querySelector('svg.pat .rg[data-r="'+r+'"]');p&&p.classList.add('rp')},ring:i=>S.cells[i].classList.add('kr'),
  sheen:()=>{const d=E('div','sheen');b.append(d);VX.sh=d},desat:()=>b.classList.add('vds'),lift:()=>b.classList.add('lf'),
  motes:n=>moteRun(n,kings),shrink:()=>vShrink(nb),card:()=>$('#win').classList.add('up'),roll:()=>vRoll(),final:()=>vFinal(nb)};
 if(RMOT()){vFinal(nb,1);return}
 VR=VIC.run(kings,fx,{set:(f,ms)=>setTimeout(f,ms),clear:i=>clearTimeout(i),raf:f=>requestAnimationFrame(f),caf:i=>cancelAnimationFrame(i)})}
function vShrink(nb){winScreen(nb);$('#game').classList.add('vf');const land=matchMedia('(min-aspect-ratio:1/1)').matches,r=gw.getBoundingClientRect();gw.style.transform='';const q=gw.getBoundingClientRect(),sc=land?.88:.62;let ty=0;
 if(!land){const room=innerHeight-$('#wcard').offsetHeight,h=q.height*sc;ty=Math.max(56,(room-h)/2)-q.top}
 gw.style.transformOrigin=land?'50% 50%':'50% 0';gw.style.transform='translateY('+ty+'px) scale('+sc+')'}
function vRoll(){const t0=performance.now(),to=S.t,f=n=>{const k=Math.min(1,(n-t0)/600);tmSet($('#wtime'),to*(1-Math.pow(1-k,3)));if(k<1)VX.rt=requestAnimationFrame(f)};VX.rt=requestAnimationFrame(f)}
function vFinal(nb,rm){const b=$('#bd'),w=$('#win'),g=$('#game');VX.raf&&cancelAnimationFrame(VX.raf);VX.rt&&cancelAnimationFrame(VX.rt);VX.cv&&VX.cv.remove();VX.sh&&VX.sh.remove();VX.cv=VX.sh=null;
 b.classList.add('vic','vd','vds','lf');S.kg.forEach((v,i)=>v&&S.cells[i].classList.add('kr'));
 if(rm)w.classList.add('rm');else{g.classList.add('vsk');w.classList.add('ntr')}
 if(!g.classList.contains('vf'))vShrink(nb);tmSet($('#wtime'),S.t);VR=null;
 requestAnimationFrame(()=>{w.classList.add('up');setTimeout(()=>{g.classList.remove('vsk');w.classList.remove('ntr')},80)});hap('done')}
function moteRun(n,kings){const r=gw.getBoundingClientRect(),dp=Math.min(2,devicePixelRatio||1),cv=E('canvas','mt');cv.width=r.width*dp;cv.height=r.height*dp;gw.append(cv);VX.cv=cv;
 const x=cv.getContext('2d'),gold=getComputedStyle(document.documentElement).getPropertyValue('--gold').trim()||'#c9962b',
 cells=kings.map(k=>{const q=S.cells[k.i].getBoundingClientRect();return{x:q.left-r.left+q.width/2,y:q.top-r.top+q.height*.35,w:q.width}}),ps=VIC.motes(cells,n,Math.random),t0=performance.now();
 const f=now=>{const t=now-t0;x.setTransform(dp,0,0,dp,0,0);x.clearRect(0,0,r.width,r.height);let live=0;
  for(const p of ps){if(t>p.life)continue;live++;const k=t/p.life;x.globalAlpha=Math.sin(Math.PI*Math.min(1,k))*.9;x.fillStyle=gold;x.beginPath();x.arc(p.x+p.vx*t/1000,p.y+p.vy*t/1000,p.r,0,6.3);x.fill()}
  if(live&&t<1500)VX.raf=requestAnimationFrame(f);else{cv.remove();VX.cv=null}};VX.raf=requestAnimationFrame(f)}
addEventListener('pointerdown',e=>{if(VR&&VR.live&&!(e.target.closest&&e.target.closest('.wcard'))){vsk=performance.now();VR.skip()}},true);
addEventListener('click',e=>{if((VR&&VR.live||performance.now()-vsk<450)&&!(e.target.closest&&e.target.closest('.wcard'))){e.stopPropagation();e.preventDefault()}},true);
// hidden: long-press the version line in Settings to replay the win sequence on a sample board
function victoryDemo(){sav();const[sd,r,p]=PK['6-M'][0].split(':'),b=dcd(r,p),N=6,sol=dfs(N,b.reg,-1,-1,null);
 S={N,D:'M',seed:sd,...b,kg:Array(36).fill(0),md:Array(36).fill(0),h:[],t:187000,go:1,done:0,hn:null,hu:0,cp:null,demo:1};sol.forEach((c,y)=>S.kg[y*N+c]=1);gstart();S.done=1;setTimeout(()=>victory(true),400)}


// ---- win screen ----
const code=()=>S.N+'-'+S.D+'-'+S.seed;
function winScreen(nb){const sk=skNow(),sz=S.N+'×'+S.N+' · '+DN[S.D],l1=S.dy?'Daily · '+dyLabel(S.dy)+' · '+sz:sz;
tmSet($('#wtime'),S.t);$('#wbody').innerHTML='<p>'+l1+'</p>'+(nb?'<div class=bdg>New best time</div>':'<p>Best: '+fmt(ZS.b[S.N+'-'+S.D]||S.t)+'</p>')+(sk.c>1?'<div class="bdg b2">'+sk.c+'-day streak</div>':'')+'<p class=cd2>'+(S.demo?'Animation preview':code())+'</p>';$('#wnx').textContent=S.dy&&!S.demo?'More puzzles':S.demo?'Done':'Next puzzle';show('win')}
async function shareCard(){if(!S||S.demo)return;toast('Preparing the picture…');const sp={N:S.N,D:S.D,reg:S.reg,pm:S.pm,time:fmtP(S.t),code:code(),payload:QRP.pack({N:S.N,D:S.D,seed:S.seed,reg:S.reg,pm:S.pm}),cb:!!ST.cb,pal:PL},
 txt='Kings: Logic Puzzle · '+S.N+'×'+S.N+' · '+DN[S.D]+' · '+fmt(S.t)+'\nSame board (paste in New puzzle): '+sp.payload;
 try{await fontsReady();const cv=drawCard((w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c},sp),blob=await new Promise(r=>cv.toBlob(r,'image/png'));if(!blob)throw 0;const name='kings-'+code()+'.png';
  if(PS&&PF){const b64=await new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(String(f.result).split(',')[1]);f.onerror=rej;f.readAsDataURL(blob)});
   await PF.writeFile({path:name,data:b64,directory:'CACHE'});const{uri}=await PF.getUri({path:name,directory:'CACHE'});await PS.share({title:'Kings: Logic Puzzle',text:txt,url:uri,dialogTitle:'Share puzzle'});return}
  const file=new File([blob],name,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Kings: Logic Puzzle',text:txt});return}
  const a=E('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast('Picture saved')}
 catch(e){if(/cancel|abort/i.test(String(e&&(e.message||e.name)||'')))return;share(txt)}}
function share(txt){const t={title:'Kings: Logic Puzzle',text:txt},fb=()=>{if(navigator.share)navigator.share(t).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(txt).then(()=>toast('Copied to clipboard'),()=>toast('Could not share'));else toast('Sharing is not available here')};
if(PS)try{PS.share({...t,dialogTitle:'Share puzzle'}).catch(e=>{/cancel/i.test(e&&e.message||'')||fb()})}catch(e){fb()}else fb()}

// ================= settings and stats =================
// controls are built ONCE and only change state afterwards, so the sliding pill and the switch glide can animate
const seg=(o,get,set)=>{const g=E('div','seg'),pill=E('i','sp'),bs=o.map(([v,t])=>{const b=E('button','sb',t);b.onclick=()=>{set(v);g.up()};return b});g.style.setProperty('--n',o.length);g.append(pill,...bs);
 g.up=()=>{const c=get();o.forEach(([v],i)=>{const on=String(v)===String(c);bs[i].classList.toggle('on',on);if(on)g.style.setProperty('--i',i)})};g.up();return g};
function tog(k,t){const b=E('button','b tg'),off=k=='hap'&&!canHap;b.setAttribute('role','switch');b.disabled=off;b.innerHTML='<span>'+t+(off?' (not supported)':'')+'</span><span class=sw2><i></i></span>';
 b.up=()=>b.setAttribute('aria-checked',!!ST[k]&&!off);b.up();b.onclick=()=>{ST[k]=+!ST[k];sv('set',ST);b.up();k=='snd'&&snd('king');k=='cb'&&theme();hap('tick')};return b}
let SET=null,purDraw=()=>{};
function rows(c){if(SET){SET.forEach(f=>f());purDraw();return}
 const A=E('div','sec'),P=E('div','sec'),H=E('div','sec'),ups=[],U=x=>{ups.push(x.up);return x},re=()=>{sv('set',ST);theme()};
 A.append(E('div','lbl','Theme'),U(seg([['sys','Auto'],['light','Light'],['dark','Dark']],()=>ST.th,v=>{ST.th=v;re()})),E('div','lbl','Board side (landscape)'),U(seg([['r','Right'],['l','Left']],()=>ST.side,v=>{ST.side=v;re()})),E('div','lbl','Tap order'),U(seg([[0,'Dot '+AR+' King'],[1,'King '+AR+' Dot']],()=>ST.tm,v=>{ST.tm=+v;re()})));
 P.append(E('div','lbl','Play'));[['snd','Sound'],['hap','Haptics'],['err','Highlight errors'],['auto','Auto-dots']].forEach(([k,t])=>P.append(U(tog(k,t))));
 const pur=E('div','pur');pur.id='pur';P.append(pur);
 const hb=E('button','b tile',IC('help')+'How to play');hb.onclick=tutorial;
 const pp=E('a','b tile','Privacy policy');pp.href='https://lost-astra.github.io/privacy.html';pp.target='_blank';pp.rel='noopener';const hr=E('div','g2');hr.append(hb,pp);   // Google Play wants the policy reachable inside the app
 const bk=E('button','b tile','Back up'),rs=E('button','b tile','Restore backup'),dr=E('div','g2');bk.onclick=backUp;rs.onclick=()=>{$('#bkf').value='';$('#bkf').click()};dr.append(bk,rs);
 const ver=E('div','ver','Kings: Logic Puzzle · v'+APP_VER+(typeof ADTEST!='undefined'&&ADTEST?' · test ads':'')),lp={t:0},lpc=()=>{clearTimeout(lp.t);lp.t=0};
 ver.addEventListener('pointerdown',()=>{lpc();lp.t=setTimeout(()=>{lp.t=0;hap('soft');victoryDemo()},800)});['pointerup','pointercancel','pointerleave','pointermove'].forEach(t=>ver.addEventListener(t,lpc));
 H.append(E('div','lbl','Accessibility'),U(tog('cb','Colour patterns')),E('div','lbl','Help'),hr,E('div','lbl','Your data'),dr,ver);
 c.innerHTML='';c.append(A,P,H);SET=ups;purDraw()}
// ---- backup file: share sheet out, file picker in ----
async function backUp(){if(!LSW){toast('Backups need browser storage, which is not available here.');return}sav();
 try{const txt=BKP.exportFile(LSW,APP_VER,Date.now()),name=BKP.fileName(new Date());
  if(PS&&PF){await PF.writeFile({path:name,data:txt,directory:'CACHE',encoding:'utf8'});const{uri}=await PF.getUri({path:name,directory:'CACHE'});await PS.share({title:'Kings backup',url:uri,dialogTitle:'Save your Kings backup'});toast('Backup ready. Keep the file somewhere safe.')}
  else{const a=E('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast('Backup saved')}}
 catch(e){if(!/cancel|abort/i.test(String(e&&(e.message||e.name)||'')))toast('Could not create the backup.')}}
$('#bkf').onchange=async e=>{const f=e.target.files&&e.target.files[0],bad=m=>mo('<h2>Cannot restore</h2><p>'+m+'</p>',[['OK',0,1]]);if(!f)return;if(f.size>BKP.MAXB)return bad('This file is too large to be a Kings backup.');
 let txt;try{txt=await f.text()}catch(x){return bad('The file could not be read.')}
 const r=BKP.parse(txt);if(r.err)return bad(r.msg);const s=r.summary,d=s.created?new Date(s.created):null;
 mo('<h2>Restore this backup?</h2><p>Backup from '+(d&&!isNaN(d)?d.toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}):'an unknown date')+':<br><b>'+s.solved+'</b> puzzles solved, <b>'+s.best+'</b> best times, <b>'+s.days+'</b> daily days'+(s.game?', a puzzle in progress':'')+'.</p><p>This <b>replaces</b> the progress, statistics and settings on this phone. Your Remove ads purchase is not affected.</p>',
  [['Restore',()=>{try{S=null;BKP.apply(LSW,r.data,{now:Date.now(),seen:pr=>LDG.fromProg(pr,PK)});location.reload()}catch(x){try{BKP.recover(LSW)}catch(y){}toast('Restore failed. Nothing was changed.')}},1],['Cancel']])};

function settingsScreen(ret){setRet=ret||scr;rows($('#sbody'));show('settings')}
function leaveSettings(){if(setRet=='game'&&S&&!S.done){show('game');paint()}else home()}
// day streak = consecutive calendar days (local time) with at least one solved puzzle
const today=()=>DTS.dkey(new Date()),yest=()=>DTS.add(today(),-1);   // day streak = consecutive local days with at least one solved puzzle
const skNow=()=>DTS.skNow(ZS.sk,today());
function skHit(){if(CLK.rolled)return;ZS.sk=DTS.skHit(ZS.sk,today())}
function statsScreen(){const sk=skNow(),sc=(v,l)=>'<div class=sc><b>'+v+'</b><span>'+l+'</span></div>';
$('#tsum').innerHTML=sc(ZS.n,'Puzzles solved')+sc(sk.c,'Day streak · best '+Math.max(sk.b,sk.c))+sc(ZS.nh,'Solved without hints')+sc(ZS.tc?fmt(ZS.tt/ZS.tc):'–','Average time');
let h='<div class=h></div>'+['E','M','H','X'].map(d=>'<div class=h>'+DN[d]+'</div>').join('');
for(let n=5;n<=12;n++){h+='<div class=r>'+n+'×'+n+'</div>';for(const d of'EMHX'){const v=ZS.b[n+'-'+d];h+=v?'<div>'+fmt(v)+'</div>':'<div class=e>–</div>'}}
$('#ttbl').innerHTML=h;show('stats')}

// ================= packs and daily puzzles (data is shipped inside the app: instant start, same board for everyone, works offline) =================
const PK=PKD.pk,DY=PKD.dy,hx=c=>parseInt(c,16),dcd=(r,p)=>({reg:[...r].map(hx),pm:[...p].map(hx)});
const pkLen=k=>(PK[k]||[]).length,pkDone=k=>Math.min(pkLen(k),(prog[k]&&prog[k].n)||0);
function beginPack(k,i){const[N,D]=k.split('-'),[sd,r,p]=PK[k][i].split(':');begin({N:+N,D,seed:sd,pk:{k,i},...dcd(r,p)})}

const dpt=k=>k.split('-').map(Number),dIdx=k=>{const[y,m,d]=dpt(k),[a,b,c]=dpt(DY.e);return Math.round((Date.UTC(y,m-1,d)-Date.UTC(a,b-1,c))/864e5)};
function dyGet(k){const i=dIdx(k);if(i<0)return null;const m=/^(\d+)([EMHX]):(\d+):(\w+):(\w+)$/.exec(DY.p[i%DY.p.length]);return{N:+m[1],D:m[2],seed:m[3],...dcd(m[4],m[5])}}   // after the last shipped day the list repeats; new days come with app updates
const dyLabel=k=>{const[y,m,d]=dpt(k);return new Date(y,m-1,d).toLocaleDateString(undefined,{day:'numeric',month:'short'})};
function dailyScreen(){clockCheck();dRender();show('daily')}
function dRender(){const t=today(),p=dyGet(t),[ty,tm,td]=DTS.parse(t),o=daily[t],g=ld('game'),cur=g&&g.dy==t,dl=new Date(ty,tm-1,td).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'});
$('#dcard').innerHTML=p?'<div class=dd>'+dl+'</div><div class=dm>'+p.N+'×'+p.N+' · '+DN[p.D]+'</div><div class=ds>'+(o?IC('check')+'Solved in '+fmt(o.t)+(o.hu?'':' · no hints'):cur?'In progress':'Not played yet')+'</div>'+(CLK.rolled?'<div class=nt>The date on this phone looks wrong, so today’s puzzle is locked. Set the correct date to play.</div>':'')+'<button class="b p go" id=dpl'+(CLK.rolled?' disabled':'')+'>'+(cur?'Continue':o?'Play again':'Play')+'</button>':'<div class=dd>'+dl+'</div><div class=ds>Daily puzzles start on '+dyLabel(DY.e)+'.</div>';
const bt=$('#dcard button');if(bt)bt.onclick=()=>cur?cont():beginDaily(t);
const first=new Date(ty,tm-1,1),off=(first.getDay()+6)%7,nd=new Date(ty,tm,0).getDate();let h='MTWTFSS'.split('').map(x=>'<i class=wk>'+x+'</i>').join(''),n=0;for(let i=0;i<off;i++)h+='<i></i>';
for(let c=1;c<=nd;c++){const key=ty+'-'+tm+'-'+c,dn=!!daily[key],st=DTS.state(key,t,dn),lab=dyLabel(key);n+=dn?1:0;   // only today can be played: past days are inert, future days are locked
 h+=st=='today'?'<span class="cdy td'+(dn?' dn':'')+'" aria-current=date aria-label="'+lab+', today'+(dn?', solved':'')+'">'+c+'</span>':st=='past-solved'?'<span class="cdy dn" aria-label="'+lab+', solved">'+c+'</span>':st=='past-missed'?'<span class="cdy ms" aria-label="'+lab+', missed">'+c+'</span>':'<span class="cdy lk" aria-label="'+lab+', locked">'+c+'<svg class=lkc><use href="#i-lock"/></svg></span>'}
$('#dcal').innerHTML=h;$('#dmon').textContent=first.toLocaleDateString(undefined,{month:'long',year:'numeric'})+' · '+n+' solved'}

function beginDaily(k){if(CLK.rolled)return;const p=dyGet(k);if(p)begin({...p,dy:k})}


// ================= Learn: one real position per technique, explained by the normal hint engine =================
const LT=[{t:1,n:'Single',f:'Forced single',s:'Easy',p:'A colour, a row or a column has only <b>one cell left</b> for its king. The king has to go there.'},
{t:2,n:'Rule-out',f:'Propagation',s:'Easy',p:'Every king rules out its <b>whole row, column and colour</b>, and the cells touching it. Auto-dots in Settings draws those dots for you.'},
{t:3,n:'Region'+AR+'line',f:'Region to line',s:'Easy',p:'All the cells a colour can still use sit in <b>one row or column</b>. Its king must be in that line, so no other colour can use the rest of it.'},
{t:4,n:'Line'+AR+'region',f:'Line to region',s:'Medium',p:'A row or column can only be filled by cells of <b>one colour</b>. That colour\'s king must be in that line, so its cells elsewhere are out.'},
{t:5,n:'Group',f:'Group confinement',s:'Hard',p:'<b>Two colours</b> that together fit only in <b>two lines</b> use both lines up. No other colour can use those lines.'},
{t:6,n:'Adjacency',f:'Adjacency contradiction',s:'Hard',p:'Imagine a king in a cell. If that leaves some colour, row or column with <b>nowhere</b> for its king, the imagined king is impossible: the cell is out.'},
{t:7,n:'Chain',f:'Forcing chain',s:'Hell',p:'Imagine a king in a cell and follow the <b>forced moves</b> one by one. If they end in a contradiction, the cell is out. Every Hell puzzle needs this.'}];
let LI=0;
function learnScreen(i){if(i!=null)LI=i;lRender();show('learn')}
function lRender(){const c=LT[LI],x=LND.find(e=>e.t==c.t),N=x.N,{reg,pm}=dcd(x.reg,x.pm),s={N,reg,pm,kg:Array(N*N).fill(0),md:Array(N*N).fill(0),h:[],done:0,hn:null,ao:1,fe:0,frz:1,lock:new Set(),ec:0};
x.k.forEach(i=>s.kg[i]=1);x.d.forEach(i=>s.md[i]=1);s.G=mk(N,reg);s.paint=()=>{};s.chg=()=>{};buildBoard(s,$('#lbd'));let live;
if(c.t==2){const A=auto(s,x.k);s.lh={c:x.k,e:[...A.keys()].filter(i=>A[i]&&!s.kg[i])};live='The king in '+cp(s,x.k[0])+' rules out every highlighted cell.'}
else{s.hn=mkHint(s);live=s.hn.m}
paintBoard(s);$('#lbd').classList.remove('in');
$('#lchips').innerHTML='';LT.forEach((l,i)=>{const b=E('button','chip'+(i==LI?' on':''),l.n);b.setAttribute('aria-label',l.f);b.onclick=()=>{LI=i;lRender()};$('#lchips').append(b)});
$('#lc').innerHTML='<h3>'+(LI+1)+'. '+c.f+' <span class=pill>'+c.s+'</span></h3><p class=tp>'+c.p+'</p><div class=tf><span>'+live+'</span></div>'}

// ================= zoom (12×12 cells are only about 28 px on a small phone: 1.5× makes them about 42 px) =================
const ZF=1.5;let zt={x:0,y:0};const gw=$('.gbw'),zp=new Map();let zl=null;
function zApply(){const m=-(ZF-1)*gw.clientWidth;zt.x=Math.max(m,Math.min(0,zt.x));zt.y=Math.max(m,Math.min(0,zt.y));const b=$('#bd');b.style.setProperty('--tx',zt.x+'px');b.style.setProperty('--ty',zt.y+'px')}
function zoomOff(){if(S)S.zm=0;gw.classList.remove('zm');$('#zm').classList.remove('on');zp.clear();zl=null}
$('#zm').onclick=()=>{if(!S||S.done)return;if(S.zm){zoomOff();return}S.zm=1;gw.classList.add('zm');$('#zm').classList.add('on');zt={x:-.25*gw.clientWidth,y:-.25*gw.clientWidth};zApply();toast('Zoomed in. Move the board with two fingers.')};
const zmid=()=>{const a=[...zp.values()];return[(a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2]};
gw.addEventListener('pointerdown',e=>{if(!S||!S.zm)return;zp.set(e.pointerId,[e.clientX,e.clientY]);if(zp.size==2){S.pan=1;zl=zmid()}});
gw.addEventListener('pointermove',e=>{if(!S||!S.zm||!zp.has(e.pointerId))return;zp.set(e.pointerId,[e.clientX,e.clientY]);if(zp.size>=2&&zl){const m=zmid();zt.x+=m[0]-zl[0];zt.y+=m[1]-zl[1];zl=m;zApply()}});
const zu=e=>{if(!zp.delete(e.pointerId))return;zl=zp.size>=2?zmid():null;if(!zp.size)setTimeout(()=>{if(S)S.pan=0},0)};
gw.addEventListener('pointerup',zu);gw.addEventListener('pointercancel',zu);addEventListener('resize',()=>S&&S.zm&&zApply());

// ================= the playable tutorial =================
// Boards are hand-checked: each has exactly one solution (verified by the test script, not by eye).
const PM=[0,4,6,7,5];
const TB={a:{N:4,reg:[1,1,0,0,1,0,0,2,1,0,2,2,3,3,3,2],sol:[2,0,3,1]},
c:{N:5,reg:[0,0,0,0,1,4,0,0,3,1,4,2,2,3,3,4,4,3,3,3,4,4,4,4,3],sol:[2,4,1,3,0]},
f:{N:5,reg:[2,0,1,1,1,2,2,2,1,1,2,3,2,1,1,2,3,3,3,1,3,3,3,4,4],sol:[1,3,0,2,4]}};
const sw=(t,r)=>'<i class=sw data-p='+t.pm[r]+' style="background-color:var(--r'+t.pm[r]+')"></i>'+CN[t.pm[r]]+' ';
const TG=[10,13,14];
const TL=[
{h:'Meet the kings',b:'a',ao:0,frz:1,demo:1,p:()=>'Place <b>one king</b> in every <b>row</b>, every <b>column</b> and every <b>colour</b>. Watch this little board solve itself.',fb:t=>t.dd?['Each row, column and colour ended up with exactly one king.',1]:null,ok:()=>1},
{h:'Tap to place',b:'a',ao:0,p:()=>'Tap a cell once for '+(ST.tm?'a <b>king</b>, again for a <b>dot</b>':'a <b>dot</b>, again for a <b>king</b>')+', and a third time to clear it. A dot is a note that says “no king here”.',fb:t=>t.sk&&t.sd?['You have got it. Dots are notes, kings are answers.',1]:t.sd?['Dot placed. Tap the same cell again.',0]:t.sk?['King placed. Tap that cell again.',0]:['Try it: tap any cell.',0],ok:t=>t.sk&&t.sd},
{h:'Kings never touch',b:'a',ao:1,pre:[4],p:()=>'A king rules out its whole <b>row</b>, <b>column</b> and <b>colour</b>, plus the cells around it, even diagonally. Those cells fill with dots by themselves.',fb:t=>errs(t).e.size?['Red means two kings clash. Tap the red cell again to remove it.',0]:t.se?['Right: kings can never share a row, column or colour, or touch.',1]:['Tap one of the dotted cells to place a second king.',0],ok:t=>t.se&&!errs(t).e.size},
{h:'Drag to mark',b:'c',ao:0,p:()=>'Slide a finger across cells to drop dots on all of them at once. Slide over dots again to erase them.',hl:t=>t.ms>=3?{}:{s:[0,1,2,3,4]},fb:t=>t.ms>=3?['The fastest way to rule out a whole row or column.',1]:['Press the first glowing cell and slide along the row.',0],ok:t=>t.ms>=3},
{h:'Think in lines',b:'c',ao:1,p:t=>'Look at the '+sw(t,2)+'region. Both of its cells are in <b>row 3</b>. So the king of row 3 <b>must</b> be there, and every other cell of that row is out. Mark them with dots.',hl:t=>({c:[11,12],e:TG.filter(i=>!t.md[i])}),fb:t=>{const n=TG.filter(i=>t.md[i]).length;return n==3?['The key trick: when a colour sits in one line, clear the rest of that line.',1]:[n+' of 3 marked. Tap or drag.',0]},ok:t=>TG.every(i=>t.md[i])},
{h:'Your turn',b:'f',ao:1,solve:1,hint:1,p:()=>'A whole puzzle, just for you. Start with the colour that has a single cell, then follow the logic. Stuck? Tap <b>Hint</b>.',fb:t=>t.done?['Solved! You are ready for real puzzles.',1]:t.hn?[t.hn.m+'<small>'+TQ[t.hn.t||0]+'</small>',0]:['Start with the single-cell colour.',0],ok:t=>t.done}];
function tState(l){const b=TB[l.b],s={N:b.N,reg:b.reg,pm:PM.slice(0,b.N),sol:b.sol,kg:Array(b.N*b.N).fill(0),md:Array(b.N*b.N).fill(0),h:[],done:0,hn:null,ao:l.ao,fe:1,frz:l.frz,lock:new Set()};s.G=mk(s.N,s.reg);s.paint=tPaint;s.chg=tChg;return s}
const tClr=()=>{tmr.forEach(clearTimeout);tmr=[]};
function tutorial(){tutRet=scr=='tut'?tutRet:scr;TI=0;show('tut');tLesson()}
function tLesson(){tClr();const l=TL[TI];T=tState(l);$('#tbd').classList.remove('win');buildBoard(T,$('#tbd'));(l.pre||[]).forEach(i=>{T.kg[i]=1;T.lock.add(i)});
$('#tstep').textContent='Step '+(TI+1)+' of '+TL.length;$('#tth').textContent=l.h;$('#ttp').innerHTML=l.p(T);
$('#tdots').innerHTML=TL.map((_,i)=>'<i class="'+(i==TI?'on':i<TI?'dn':'')+'"></i>').join('');
$('#tbk').classList.toggle('off',TI==0);$('#thi').classList.toggle('hidden',!l.hint);$('#tnx').textContent=TI==TL.length-1?'Start playing':'Next';
$('#tchips').innerHTML=l.demo?['Every row','Every column','Every colour'].map(x=>'<span class=cp>'+IC('check')+x+'</span>').join(''):'';
tPaint();if(l.demo)tDemo()}
function tDemo(){const t=T,N=t.N;for(let r=0;r<N;r++)tmr.push(setTimeout(()=>{t.kg[r*N+t.sol[r]]=1;snd('king');vib(18);t.paint()},1000+r*650));
tmr.push(setTimeout(()=>{t.dd=1;t.paint();document.querySelectorAll('#tchips .cp').forEach((c,i)=>tmr.push(setTimeout(()=>c.classList.add('on'),i*260)))},1000+N*650+150))}
function tPaint(){const l=TL[TI];T.lh=l.hl?l.hl(T):{};paintBoard(T);const f=l.fb(T),el=$('#ttf');
if(f&&f[0]){el.className='tf'+(f[1]?' ok':'');el.innerHTML=(f[1]?IC('check'):'')+'<span>'+f[0]+'</span>'}else{el.className='tf';el.innerHTML=''}
$('#tnx').disabled=!l.ok(T);$('#thi').classList.toggle('hidden',!l.hint||!!T.done)}
function tChg(){const l=TL[TI],{K,e}=errs(T);T.hn=null;T.sk=T.sk||K.length>0;T.sd=T.sd||T.md.some(Boolean);T.se=T.se||e.size>0;T.ms=Math.max(T.ms||0,T.strokeN||0);T.strokeN=0;
if(l.solve&&!T.done&&K.length==T.N&&!e.size){T.done=1;$('#tbd').classList.add('win');snd('win');vib([30,50,30,50,90]);wave(T)}tPaint()}
function tDone(){tClr();sv('htp_seen',1);T=null;const r=tutRet;r=='home'||r=='tut'?home():show(r)}
const tBack=()=>{if(TI>0){TI--;tLesson()}else tDone()};

// ================= input, navigation, buttons =================
attach($('#bd'),()=>S);attach($('#tbd'),()=>T);
function pause(){if(S&&S.done)return;mo('<h2>Paused</h2><p>Take your time. The clock is stopped.</p>',[['Resume',0,1],['Settings',()=>settingsScreen('game')],['Quit to home',()=>mo('<h2>Quit to home?</h2><p>Your progress is saved.</p>',[['Quit',home,1],['Stay']])]])}
// back button: closes a pop-up (a Pause menu counts as "resume"), else goes up one screen; on Home it exits the app
let _bl=0;
function handleBack(){const n=Date.now();if(n-_bl<350)return;_bl=n;
if(VR&&VR.live){vsk=performance.now();VR.skip();return}if($('#ov').className){if(cancel){cancel();cancel=null}clo();return}
if(scr=='home'){try{PA&&PA.exitApp&&PA.exitApp().catch(()=>{})}catch(e){}return}
if(scr=='scan'){SCAN.close();return}if(scr=='game'){pause();return}if(scr=='tut'){tBack();return}if(scr=='settings'){leaveSettings();return}home()}
if(PA)try{PA.addListener('backButton',handleBack).catch(()=>{})}catch(e){}
document.addEventListener('backbutton',handleBack,false);
addEventListener('keydown',e=>{if(e.key=='Escape'||e.keyCode==4)handleBack()});

const openSetup=()=>{setup();$('#sd').value='';show('setup')};
$('#pl').onclick=openSetup;
const cont=()=>{try{const g=ld('game');S={...g,done:0,hn:null};gstart()}catch(e){sv('game',null);S=null;$('#co').style.display='none'}};
$('#co').onclick=cont;
$('#dy').onclick=()=>dailyScreen(today());$('#lr').onclick=()=>learnScreen();
$('#bdy').onclick=$('#bl').onclick=home;$('#ltut').onclick=tutorial;$('#st').onclick=statsScreen;$('#se').onclick=()=>settingsScreen('home');$('#gset').onclick=()=>settingsScreen('game');
$('#rn').onclick=()=>$('#sd').value=LDG.deriveSeed(MSD.m,sel.N,sel.D,'r'+Math.random());$('#bk').onclick=home;$('#bs').onclick=leaveSettings;$('#bt').onclick=$('#bw').onclick=home;
$('#go').onclick=()=>{const v=$('#sd').value.trim(),rs=$('#rs'),N=sel.N,D=sel.D;rs.textContent='';if(!v)return nextPuzzle(N,D);
 const c=QRP.extract(v);if(c||/^K1\|/.test(v)){const b=QRP.parse(c||v);if(!b||!LDG.verifyBoard(b)){rs.textContent='That code is damaged or is not a valid Kings puzzle.';return}sel.N=b.N;sel.D=b.D;sv('sel',sel);return begin({N:b.N,D:b.D,seed:b.seed,reg:b.reg,pm:b.pm,sh:1})}   // a full code plays exactly that board
 const m=/^(\d+)-([EMHX])-([0-9A-Za-z]{1,14})$/i.exec(v);let n=N,d=D,sd=v;if(m){n=+m[1];d=m[2].toUpperCase();sd=m[3]}
 if(n<5||n>12){rs.textContent='Sizes go from 5 to 12.';return}if(!/^[0-9A-Za-z]{1,14}$/.test(sd)){rs.textContent='A seed is up to 14 letters or digits, like 10-H-48213.';return}loading(n,d,sd)};
$('#mn').onclick=pause;
$('#un').onclick=()=>{if(!S||S.done||!S.h.length)return;S.lt=null;const[k,m]=S.h.pop();S.kg=[...k].map(Number);S.md=[...m].map(Number);snd('undo');vib(10);S.hn=null;paint();sav()};
$('#hi').onclick=()=>{if(!S||S.done)return;S.hu=(S.hu||0)+1;S.hn=mkHint(S);snd('hint');vib(12);paint();sav()};$('#dm').onclick=()=>{S.hn=null;paint()};
$('#ap').onclick=()=>{const q=S.hn;if(q&&commit(S,()=>{(q.rm||[]).forEach(j=>S.md[j]=0);if(q.pl!=null){S.kg[q.pl]=1;S.md[q.pl]=0}else q.el.forEach(j=>{if(!S.kg[j])S.md[j]=1})})){gchg();if(!S.done){snd(q.pl!=null?'king':'dot');vib(q.pl!=null?30:14)}}};
$('#rt').onclick=()=>mo('<h2>Reset board?</h2><p>This clears every king and dot, the checkpoint, and restarts the timer.</p>',[['Reset',()=>{S.kg.fill(0);S.md.fill(0);S.h=[];S.t=0;S.go=0;S.hn=null;S.done=0;S.hu=0;S.cp=null;S.lt=null;const b=$('#bd');b.classList.remove('win');b.classList.add('rs');setTimeout(()=>b.classList.remove('rs'),500);snd('undo');vib(15);paint();sav()},1],['Cancel']]);
// checkpoint: one saved spot (kings + dots). Going back is itself an Undo step, so it can be reverted.
const cpSnap=()=>[S.kg.join(''),S.md.join('')];
function cpBack(){const[k,m]=S.cp;if(k==S.kg.join('')&&m==S.md.join('')){toast('You are already at the checkpoint');return}commit(S,()=>{S.kg=[...k].map(Number);S.md=[...m].map(Number)});S.lt=null;snd('undo');vib(15);gchg()}
$('#cpb').onclick=()=>{if(!S||S.done)return;const sv_=m=>{S.cp=cpSnap();snd('hint');vib(15);paint();sav();toast(m)};
if(!S.cp)return sv_('Checkpoint saved. Tap it again to go back.');
mo('<h2>Checkpoint</h2><p>Going back counts as one Undo step, so nothing is lost.</p>',[['Go back to checkpoint',cpBack,1],['Replace it with now',()=>sv_('Checkpoint replaced')],['Cancel']])};
$('#wnx').onclick=()=>{if(!S)return;if(S.demo)return home();if(S.dy)openSetup();else nextPuzzle(S.N,S.D)};
$('#wrp').onclick=()=>{if(!S)return;if(S.demo)return victoryDemo();begin({N:S.N,D:S.D,seed:S.seed,reg:S.reg,pm:S.pm,pk:S.pk,dy:S.dy,...(S.sh?{sh:1}:{})})};
$('#wsh').onclick=()=>{if(S)shareCard()};
$('#tskip').onclick=tDone;$('#tbk').onclick=tBack;$('#tnx').onclick=()=>{if(TI<TL.length-1){TI++;tLesson()}else tDone()};
$('#thi').onclick=()=>{if(!T||T.done)return;T.hn=mkHint(T);snd('hint');vib(12);tPaint()};

setInterval(()=>{const n=performance.now();if(S&&S.go&&!S.done&&scr=='game'&&!document.hidden&&!$('#ov').className)S.t+=n-last;last=n;if(S)tmSet($('#tm'),S.t)},250);
addEventListener('pagehide',sav);document.addEventListener('visibilitychange',()=>{if(document.hidden)sav();else{clockCheck();if(scr!='game'&&scr!='win'){closeStale();if(scr=='home')home()}}});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',theme);

theme();home();
// branded start screen: visible from the first paint, gone about 1 s after launch, never waits on anything else
// press feel: a soft wash at the touch point + a 1 px settle that springs back (the six tuning numbers are at the top of app.css)
(()=>{let cur=null,t0=0;const sel='.b,.chip,.sb',off=()=>{if(!cur)return;const e=cur;cur=null;setTimeout(()=>e.classList.remove('pr'),Math.max(0,110-(performance.now()-t0)))};
 addEventListener('pointerdown',e=>{const el=e.target.closest&&e.target.closest(sel);if(!el||el.disabled)return;const r=el.getBoundingClientRect();el.style.setProperty('--px',(e.clientX-r.left)+'px');el.style.setProperty('--py',(e.clientY-r.top)+'px');el.classList.add('pr');cur=el;t0=performance.now()},true);
 ['pointerup','pointercancel','dragend'].forEach(t=>addEventListener(t,off,true))})();
const ldEl=$('#ld');Promise.all([fontsReady(),new Promise(r=>setTimeout(r,Math.max(0,400-performance.now())))]).then(()=>{ldEl.classList.add('out');setTimeout(()=>ldEl.remove(),200)});
try{if(RECOV)setTimeout(()=>toast('A restore was interrupted, so your previous data was put back.'),900);if(MIGR.status=='failed')setTimeout(()=>toast('Your saves could not be converted, so they were left as they were.'),900)}catch(e){}
try{LSW&&MIG.clean(LSW)}catch(e){}   // start-up reached its end: the safety snapshot ages by one clean launch
setTimeout(()=>{if(!ld('htp_seen')&&scr=='home'&&!$('#ov').className)tutorial()},1200);
if('serviceWorker'in navigator&&!NAT&&(location.protocol=='https:'||location.hostname=='localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{});
