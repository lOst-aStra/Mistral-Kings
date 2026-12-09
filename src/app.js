const APP_VER='0.1.1',SCHEMA=1;
const FE={E:'11111111',M:'11111111',H:'11111111',X:'11111111'}; // min-size table, filled from offline tests
const PL=['#a8bde0','#93d0d6','#d0f0fc','#a58f7e','#fdd5a8','#b8a8e8','#9ecb9a','#f29c9c','#e0b8e8','#f2dabc','#fd9e72','#f2e49c'],CN=['blue','teal','ice','mocha','apricot','violet','sage','rose','lilac','sand','orange','butter'],DN={E:'Easy',M:'Medium',H:'Hard',X:'Hell'},TQ=['Check','Forced single','Propagation','Region to line','Line to region','Group confinement','Adjacency contradiction','Forcing chain'];
const CR='<i></i><svg viewBox="0 0 24 24"><path d="M4 19h16l1.2-10-5 4L12 5 7.8 13l-5-4z"/></svg>',REASON='Needs a larger board for this logic depth.';
const $=s=>document.querySelector(s),E=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};

// ---- native bridge (Capacitor). Every call is optional: in a plain browser all of these are null. NOT tested on a device by Claude. ----
const CAP=window.Capacitor,NAT=!!(CAP&&CAP.isNativePlatform&&CAP.isNativePlatform());
const plug=n=>{try{if(!NAT)return null;if(CAP.Plugins&&CAP.Plugins[n])return CAP.Plugins[n];if(CAP.registerPlugin)return CAP.registerPlugin(n);return null}catch(e){return null}};
const PA=plug('App'),PH=plug('Haptics'),PS=plug('Share');

// ---- storage: same keys and shapes as the old version, so existing saves keep working. Swap the two functions for Preferences later. ----
let mem={};const ld=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return mem[k]}},sv=(k,v)=>{mem[k]=v;try{localStorage.setItem(k,JSON.stringify(v))}catch(e){nsw||(nsw=1,toast('Progress cannot be saved in this browser.'))}};

let ST=Object.assign({th:'sys',err:1,auto:1,hap:1,snd:1},ld('set')),ZS=Object.assign({n:0,b:{}},ld('stats')),S=null,cells=[],sel={N:8,D:'E'},last=performance.now(),cancel=null,scr='home',pI=-1,pN=0,pA=0,nsw=0;
if(ld('schema')==null)sv('schema',SCHEMA);
const fmt=ms=>{const s=ms/1000|0;return(s/60|0)+':'+String(s%60).padStart(2,'0')};
function toast(m){const e=E('div','ts',m);document.body.append(e);setTimeout(()=>e.remove(),2800)}
const canHap=NAT||!!navigator.vibrate;
const vib=p=>{if(!ST.hap)return;const d=Array.isArray(p)?p[0]:p,fb=()=>{if(navigator.vibrate)try{navigator.vibrate(p)}catch(e){}};if(PH)try{PH.vibrate({duration:d}).catch(fb)}catch(e){fb()}else fb()};

// sounds are synthesised with Web Audio, so they follow the headphones and the media volume
let AC;const snd=k=>{if(!ST.snd)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.state=='suspended'&&AC.resume();const t=AC.currentTime,tn=(f,d,ty,v,a)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.value=f;g.gain.setValueAtTime(0,t+a);g.gain.linearRampToValueAtTime(v,t+a+.012);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);o.connect(g);g.connect(AC.destination);o.start(t+a);o.stop(t+a+d+.03)};
({dot:()=>tn(540,.08,'triangle',.07,0),king:()=>{tn(392,.2,'sine',.13,0);tn(587,.24,'sine',.1,.07)},undo:()=>tn(300,.1,'triangle',.06,0),err:()=>{tn(170,.2,'square',.04,0);tn(150,.2,'square',.04,.09)},hint:()=>{tn(660,.12,'sine',.08,0);tn(880,.18,'sine',.07,.09)},win:()=>[523,659,784,1047,1319].forEach((f,i)=>tn(f,.45,'sine',.1,i*.1))})[k]()}catch(e){}};

function wave(){cells.forEach((c,i)=>{if(S.kg[i])c.style.setProperty('--w',(i/S.N|0)*80+'ms')});for(let i=0;i<44;i++){const e=E('b','cf');e.style.cssText='--x:'+Math.random()*100+'vw;--r:'+(Math.random()*720-360)+'deg;--t:'+(1.5+Math.random()*1.3)+'s;--c:'+PL[i%12]+';--s:'+(6+Math.random()*8)+'px';document.body.append(e);setTimeout(()=>e.remove(),3200)}}

const dk=h=>{const c=[1,3,5].map(i=>parseInt(h.substr(i,2),16)),b=[30,36,46];return'#'+c.map((v,i)=>Math.round(v*.56+b[i]*.44).toString(16).padStart(2,'0')).join('')};
function theme(){const d=ST.th=='dark'||ST.th=='sys'&&matchMedia('(prefers-color-scheme:dark)').matches,r=document.documentElement;r.dataset.t=d?'d':'l';PL.forEach((h,i)=>r.style.setProperty('--r'+i,d?dk(h):h));$('meta[name=theme-color]').content=d?'#161b22':'#f5f1ed'}

// ---- screens ----
function show(n){document.querySelectorAll('.s').forEach(e=>e.classList.toggle('on',e.id==n));scr=n}
const clo=()=>{$('#ov').className='';$('#ov').innerHTML=''};
function mo(h,bs){const o=$('#ov'),c=E('div','cd',h);bs.forEach(([t,f,p])=>{const b=E('button','b'+(p?' p':''),t);b.onclick=()=>{clo();f&&f()};c.append(b)});o.innerHTML='';o.append(c);o.className='on'}

function home(){sav();show('home');const g=ld('game');$('#co').style.display=g?'':'none';$('#pl').className='b'+(g?'':' p')}
function sav(){if(S)sv('game',S.done?null:{N:S.N,D:S.D,seed:S.seed,reg:S.reg,pm:S.pm,kg:S.kg,md:S.md,h:S.h,t:Math.round(S.t),go:S.go})}

function setup(){const z=$('#sz'),d=$('#df'),f=k=>FE[k][sel.N-5]=='1';if(!f(sel.D))sel.D=['X','H','M','E'].find(f)||'E';z.innerHTML=d.innerHTML='';
for(let n=5;n<=12;n++){const b=E('button','b'+(n==sel.N?' on':''),n);b.setAttribute('aria-label',n+' by '+n);b.onclick=()=>{sel.N=n;setup()};z.append(b)}
for(const k of['E','M','H','X']){const o=f(k),b=E('button','b'+(k==sel.D?' on':'')+(o?'':' dim'),DN[k]);b.onclick=()=>{if(o){sel.D=k;setup()}else $('#rs').textContent=REASON};d.append(b)}$('#rs').textContent=''}

// generation in a Blob worker, chunked main-thread fallback
function make(N,D,seed,cb){let w,u,dead=0;const rv=()=>{w&&w.terminate();w=0;u&&URL.revokeObjectURL(u);u=0},done=r=>{if(!dead){dead=1;rv();cb(r)}};
function chunk(){const it=gen(N,D,seed),f=()=>{if(dead)return;const r=it.next();r.done?done(r.value):setTimeout(f,0)};f()}
try{const src=document.getElementById('eng').textContent+';onmessage=e=>{const[N,D,s]=e.data,it=gen(N,D,s);let r;do r=it.next();while(!r.done);postMessage(r.value)}';
u=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));w=new Worker(u);w.onmessage=e=>done(e.data);w.onerror=()=>{rv();chunk()};w.postMessage([N,D,seed])}catch(e){chunk()}
return()=>{dead=1;rv()}}

const rnd=()=>String(Math.random()*99999+1|0);
function loading(N,D,seed,fx,tr=0){let shown=0;const t=setTimeout(()=>{shown=1;mo('<svg class=lg viewBox="0 0 24 24" style="animation:pl .8s ease-in-out infinite alternate;margin:auto"><path d="M4 19h16l1.2-10-5 4L12 5 7.8 13l-5-4z"/></svg><p>Building your puzzle</p>',[['Cancel',()=>{cancel&&cancel();cancel=null}]])},300);
cancel=make(N,D,seed,r=>{clearTimeout(t);cancel=null;if(!r&&!fx&&tr<3)return loading(N,D,rnd(),0,tr+1);shown&&clo();if(r)begin({N,D,seed,reg:r.reg,pm:r.pm});else{const m='No puzzle found for that seed. Try another.';scr=='setup'?$('#rs').textContent=m:toast(m)}})}

function begin(p){S={...p,kg:Array(p.N*p.N).fill(0),md:Array(p.N*p.N).fill(0),h:[],t:0,go:0,done:0,hn:null};S.G=mk(p.N,p.reg);build();paint();show('game');sav()}

function build(){const{N,reg,pm}=S,b=$('#bd');b.innerHTML='';b.className='bd';b.style.setProperty('--cs','calc(var(--bs) / '+N+')');b.style.gridTemplateColumns='repeat('+N+',1fr)';cells=[];
for(let i=0;i<N*N;i++){const y=i/N|0,x=i%N,c=E('div','c'+(y?reg[i-N]!=reg[i]?' bt':'':' y0')+(x?reg[i-1]!=reg[i]?' bl':'':' x0'),CR);c.dataset.i=i;c.tabIndex=0;c.setAttribute('role','gridcell');c.style.background='var(--r'+pm[reg[i]]+')';c.style.setProperty('--d',(x+y)*24+'ms');b.append(c);cells.push(c)}b.classList.add('in');setTimeout(()=>b.classList.remove('in'),1600)}

function errs(){const{N,reg,kg}=S,K=[],e=new Set;kg.forEach((v,i)=>v&&K.push(i));
for(let a=0;a<K.length;a++)for(let b=a+1;b<K.length;b++){const i=K[a],j=K[b],y=i/N|0,x=i%N,v=j/N|0,w=j%N;if(y==v||x==w||reg[i]==reg[j]||Math.abs(y-v)<2&&Math.abs(x-w)<2){e.add(i);e.add(j)}}return{K,e}}

function auto(K){const{N,reg}=S,A=new Uint8Array(N*N);for(const i of K){const y=i/N|0,x=i%N;for(let j=0;j<N*N;j++){const v=j/N|0,w=j%N;if(j!=i&&(v==y||w==x||reg[j]==reg[i]||Math.abs(v-y)<2&&Math.abs(w-x)<2))A[j]=1}}return A}

function paint(){const{K,e}=errs(),A=ST.auto?auto(K):[],h=S.hn,hc=new Set(h&&h.ca||[]),he=new Set(h?(h.el||[]).concat(h.pl!=null?[h.pl]:[]):[]),N=S.N;
cells.forEach((c,i)=>{const k=S.kg[i],d=!k&&(S.md[i]||A[i]),t=c.classList;t.toggle('king',!!k);t.toggle('dot',!!d);t.toggle('err',!!(ST.err&&e.has(i)));t.toggle('hc',hc.has(i));t.toggle('he',he.has(i));
c.setAttribute('aria-label','Row '+((i/N|0)+1)+', column '+(i%N+1)+', '+CN[S.pm[S.reg[i]]]+' region, '+(k?'king':d?'dot':'empty'))});
if(e.size>(S.ec||0)){snd('err');vib([30,40,30])}S.ec=e.size;
$('#hx').innerHTML=h?'<div class=hm>'+h.m+'<br><small>'+TQ[h.t||0]+'</small></div>':'<small>Tap a cell for a dot. Double-tap for a king. Hint explains the next logical step.</small>';$('#hb').style.display=h?'flex':'none';$('#ap').style.display=h&&!h.na?'':'none'}

function act(f){if(S.done)return;S.h.push([S.kg.join(''),S.md.join('')]);f();if(!S.go){S.go=1;last=performance.now()}S.hn=null;paint();chk();sav()}

function chk(){const{K,e}=errs();if(K.length!=S.N||e.size)return;S.done=1;$('#bd').classList.add('win');sv('game',null);snd('win');vib([30,50,30,50,90]);wave();
const k=S.N+'-'+S.D,pb=ZS.b[k],nb=!pb||S.t<pb;ZS.n++;if(nb)ZS.b[k]=Math.round(S.t);sv('stats',ZS);
setTimeout(()=>{if(S&&S.done&&scr=='game')winScreen(nb)},1100)}

// ---- win screen ----
const code=()=>S.N+'-'+S.D+'-'+S.seed;
function winScreen(nb){const c=$('#wbody');c.innerHTML='<div class=big>'+fmt(S.t)+'</div><p>'+S.N+'×'+S.N+' · '+DN[S.D]+' · seed '+code()+'</p>'+(nb?'<div class=bdg>New best time</div>':'<p>Best: '+fmt(ZS.b[S.N+'-'+S.D]||S.t)+'</p>');show('win')}
function share(txt){const t={title:'Kings: Logic Puzzle',text:txt},fb=()=>{if(navigator.share)navigator.share(t).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(txt).then(()=>toast('Copied to clipboard'),()=>toast('Could not share'));else toast('Sharing is not available here')};
if(PS)try{PS.share({...t,dialogTitle:'Share puzzle'}).catch(e=>{/cancel/i.test(e&&e.message||'')||fb()})}catch(e){fb()}else fb()}

function dotTap(i){if(!S||S.done||S.kg[i])return;if(S.md[i]){act(()=>S.md[i]=0);snd('undo');vib(10);return}if(ST.auto&&auto(errs().K)[i])return;act(()=>S.md[i]=1);snd('dot');vib(14)}
function kingTap(i){if(!S||S.done)return;const w=S.kg[i];act(()=>S.kg[i]=+!w);if(!S.done){snd(w?'undo':'king');vib(w?12:30)}}
// the first tap acts at once; a second tap on the same cell within 300 ms swaps that dot for a king
function tap(i){if(!S||S.done)return;const n=performance.now();if(pI==i&&n-pN<300){pI=-1;if(pA){const[k,m]=S.h.pop();S.kg=[...k].map(Number);S.md=[...m].map(Number)}kingTap(i);return}pI=i;pN=n;const l=S.h.length;dotTap(i);pA=S.h.length>l}

const nm=u=>u<S.N?'<i class=sw style="background:var(--r'+S.pm[u]+')"></i>'+CN[S.pm[u]]:u<2*S.N?'row '+(u-S.N+1):'column '+(u-2*S.N+1),L=a=>a.map(nm).join(' + '),cp=i=>'row '+((i/S.N|0)+1)+', col '+(i%S.N+1);
const msg=q=>q.t==1?'Only one cell is left in '+nm(q.xs[0])+': '+cp(q.pl)+'. The king goes there.':q.t<6?'Look at '+L(q.xs)+': '+(q.xs.length>1?'they fit':'it fits')+' only in '+L(q.ys)+', so the other cells of '+L(q.ys)+' are out.':q.t==6?'A king at '+cp(q.el[0])+' would leave '+nm(q.xs[0])+' with nowhere for its king.':'A king at '+cp(q.el[0])+' leads to a contradiction after '+q.d+' forced steps, so that cell is out.';

function hint(){if(!S||S.done)return;const{N,G}=S,{K,e}=errs();
if(e.size){S.hn={t:0,na:1,el:[...e],m:'These kings clash: two share a row, column or region, or they touch. Remove one.'};return paint()}
const s=init(G);K.forEach(i=>put(G,s,i));const s0=cl(s);S.md.forEach((v,i)=>{if(v)s.c[i]=0});let q=step(G,s,7),n='';if(q&&q.bad!=null){q=step(G,s0,7);n=' Your dots were ignored for this hint.'}
S.hn=!q?{na:1,m:'No logical step found from here. Undo a few moves and try again.'}:q.bad!=null?{na:1,m:'A region, row or column has no cell left for its king, so one of your kings is wrong. Undo recent moves.'}:{...q,m:msg(q)+n};snd('hint');vib(12);paint()}

// ---- settings (one builder, used by the Settings screen and the in-game pop-up) ----
function rows(c){c.innerHTML='';c.append(E('div','lbl','Theme'));
const sg=E('div','sg d');[['sys','Auto'],['light','Light'],['dark','Dark']].forEach(([k,t])=>{const b=E('button','b'+(ST.th==k?' on':''),t);b.onclick=()=>{ST.th=k;sv('set',ST);theme();rows(c)};sg.append(b)});c.append(sg);
c.append(E('div','lbl','Play'));
[['snd','Sound'],['hap','Haptics'],['err','Highlight errors'],['auto','Auto-dots']].forEach(([k,t])=>{const b=E('button','b tg'),u=()=>b.innerHTML='<span>'+t+'</span><span>'+(k=='hap'&&!canHap?'Not supported':ST[k]?'On':'Off')+'</span>';u();b.onclick=()=>{ST[k]=+!ST[k];sv('set',ST);u();k=='snd'&&snd('king');k=='hap'&&vib(25);S&&S.G&&paint()};c.append(b)})}
function sets(){const o=$('#ov'),c=E('div','cd'),b=E('div','col');o.innerHTML='';o.className='on';c.append(E('h2','','Settings'));rows(b);c.append(b);const x=E('button','b p','Done');x.onclick=clo;c.append(x);o.append(c)}
function settingsScreen(){rows($('#sbody'));show('settings')}

function statsScreen(){const c=$('#tbody'),o='EMHX',ks=Object.keys(ZS.b).sort((a,b)=>{const[n1,d1]=a.split('-'),[n2,d2]=b.split('-');return n1-n2||o.indexOf(d1)-o.indexOf(d2)});
c.innerHTML='<div class=li><span>Puzzles solved</span><b>'+ZS.n+'</b></div><div class=lbl>Best times</div>'+(ks.map(k=>{const[n,d]=k.split('-');return'<div class=li><span>'+n+'×'+n+' '+DN[d]+'</span><b>'+fmt(ZS.b[k])+'</b></div>'}).join('')||'<p>No best times yet. Solve a puzzle to set one.</p>');show('stats')}

// ---- input ----
$('#bd').addEventListener('pointerup',e=>{const c=e.target.closest('.c');if(c&&e.isPrimary)tap(+c.dataset.i)});
$('#bd').addEventListener('keydown',e=>{const c=e.target.closest('.c');if(!c)return;if(e.key=='Enter'||e.key==' '){e.preventDefault();dotTap(+c.dataset.i)}if(e.key=='k'||e.key=='K')kingTap(+c.dataset.i);const i=+c.dataset.i,N=S.N,a={ArrowUp:-N,ArrowDown:N,ArrowLeft:-1,ArrowRight:1}[e.key];if(a){e.preventDefault();const j=i+a;if(cells[j]&&(Math.abs(a)==N||(j/N|0)==(i/N|0)))cells[j].focus()}});

function pause(){mo('<h2>Paused</h2>',[['Resume',0,1],['Settings',sets],['Quit to home',()=>mo('<h2>Quit to home?</h2><p>Your progress is saved.</p>',[['Quit',home,1],['Stay']])]])}

// ---- back button: closes a pop-up, else goes up one screen; on Home it exits the app ----
function goBack(){if($('#ov').className){if(cancel){cancel();cancel=null}clo();return 1}if(scr=='home')return 0;if(scr=='game'){pause();return 1}home();return 1}
// handleBack: explicit, no side-effects in conditions
let _backLock=0;
function handleBack(){
  const now=Date.now();
  if(now-_backLock<400)return;
  _backLock=now;
  if($('#ov').className&&scr!=='game'){if(cancel){cancel();cancel=null}clo();return}
  if(scr=='home'){try{PA&&PA.exitApp&&PA.exitApp().catch(()=>{})}catch(e){};return}
  if(scr=='game'){try{pause()}catch(e){};return}
  home()
}
if(PA)try{PA.addListener('backButton',handleBack).catch(()=>{})}catch(e){}
document.addEventListener('backbutton',handleBack,false);
addEventListener('keydown',e=>{if(e.key=='Escape'||e.keyCode==4||e.keyCode==27)handleBack()});

$('#pl').onclick=()=>{setup();show('setup')};
$('#co').onclick=()=>{try{const g=ld('game');S={...g,done:0,hn:null,G:mk(g.N,g.reg)};build();paint();show('game')}catch(e){sv('game',null);S=null;$('#co').style.display='none'}};
$('#dy').onclick=()=>toast('The daily puzzle is coming in the next update.');
$('#st').onclick=statsScreen;$('#se').onclick=settingsScreen;
$('#t2').onclick=()=>{ST.th=ST.th=='dark'?'light':'dark';sv('set',ST);theme()};
$('#rn').onclick=()=>$('#sd').value=rnd();$('#bk').onclick=home;
$('#bs').onclick=$('#bt').onclick=$('#bw').onclick=home;
$('#sh1').onclick=tutorial;
$('#go').onclick=()=>{let v=$('#sd').value.trim(),N=sel.N,D=sel.D;const m=/^(\d+)-([EMHX])-(\d+)$/i.exec(v);if(m){N=+m[1];D=m[2].toUpperCase();v=m[3]}
if(!FE[D]||N<5||N>12||FE[D][N-5]!='1'){$('#rs').textContent=REASON;return}const fx=/^\d+$/.test(v);loading(N,D,fx?v:rnd(),fx)};
$('#mn').onclick=pause;
$('#un').onclick=()=>{if(!S||S.done||!S.h.length)return;const[k,m]=S.h.pop();S.kg=[...k].map(Number);S.md=[...m].map(Number);snd('undo');vib(10);S.hn=null;paint();sav()};
$('#hi').onclick=hint;$('#dm').onclick=()=>{S.hn=null;paint()};
$('#ap').onclick=()=>{const q=S.hn;if(q){act(()=>{if(q.pl!=null)S.kg[q.pl]=1;else q.el.forEach(j=>S.md[j]=1)});if(!S.done){snd(q.pl!=null?'king':'dot');vib(q.pl!=null?30:14)}}};
$('#rt').onclick=()=>mo('<h2>Reset board?</h2><p>This clears every king and dot and restarts the timer.</p>',[['Reset',()=>{S.kg.fill(0);S.md.fill(0);S.h=[];S.t=0;S.go=0;S.hn=null;S.done=0;const b=$('#bd');b.classList.remove('win');b.classList.add('rs');setTimeout(()=>b.classList.remove('rs'),500);snd('undo');vib(15);paint();sav()},1],['Cancel']]);
// win screen buttons
$('#wnx').onclick=()=>{if(S)loading(S.N,S.D,rnd(),0)};
$('#wrp').onclick=()=>{if(S)begin({N:S.N,D:S.D,seed:S.seed,reg:S.reg,pm:S.pm})};
$('#wsh').onclick=()=>{if(S)share('Kings: Logic Puzzle\n'+S.N+'×'+S.N+' '+DN[S.D]+', solved in '+fmt(S.t)+'\nPlay this board: '+code())};

function tutorial(){let st=0;const ov=$('#ov');const steps=[{h:'How to play',p:'Place one king in every row, every column, and every coloured region. Kings may not touch — not even diagonally.'},{h:'The goal',p:'Every row needs exactly one king. Every column needs exactly one king. Every coloured region needs exactly one king.'},{h:'Dots and kings',p:'Tap a cell once for a dot (a cell that cannot hold a king). Double-tap for a king.'},{h:'Solve by logic',p:'By using these rules, all the puzzles can be solved. You never need to guess.'},{h:'One solution',p:'Every board has only one solution. Find it with pure deduction.'}];
function render(){ov.innerHTML='';ov.className='on';const c=E('div','tut');c.append(E('h2','',steps[st].h));c.append(E('p','',steps[st].p));
if(st===2){const grid=E('div','tut-grid');const regions=[0,0,1,1,2,2,3,3,0,1,2,3,0,1,2,3];let state=Array(16).fill(0);for(let i=0;i<16;i++){const cell=E('div','tut-cell region'+(regions[i]+1));cell.onclick=()=>{state[i]=(state[i]+1)%3;cell.classList.toggle('dot',state[i]===1);cell.classList.toggle('king',state[i]===2)};grid.append(cell)}c.append(grid);c.append(E('p','','<small>Tap a cell to cycle: empty → dot → king → empty</small>'))}
const nav=E('div','tut-nav');if(st>0){const b=E('button','b','Back');b.onclick=()=>{st--;render()};nav.append(b)}
if(st<steps.length-1){const b=E('button','b p','Next');b.onclick=()=>{st++;render()};nav.append(b)}else{const b=E('button','b p','Got it');b.onclick=()=>{clo();sv('htp_seen',1)};nav.append(b)}
	c.append(nav);ov.append(c)}render()}

setInterval(()=>{const n=performance.now();if(S&&S.go&&!S.done&&scr=='game'&&!document.hidden&&!$('#ov').className)S.t+=n-last;last=n;if(S)$('#tm').textContent=fmt(S.t)},250);
addEventListener('pagehide',sav);document.addEventListener('visibilitychange',()=>document.hidden&&sav());
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',theme);

theme();home();$('#ver').textContent='v'+APP_VER;
// branded start screen: visible from the first paint, gone about 1 s after launch, never waits on anything else
const ldEl=$('#ld');setTimeout(()=>{ldEl.classList.add('out');setTimeout(()=>ldEl.remove(),200)},Math.max(0,400-performance.now()));
setTimeout(()=>{if(!ld('htp_seen')&&scr=='home'&&!$('#ov').className)tutorial()},1200);
if('serviceWorker'in navigator&&!NAT&&(location.protocol=='https:'||location.hostname=='localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{});
