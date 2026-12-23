const LIM={E:30,M:60,H:40,X:70},TN={E:0,M:140,H:60,X:100},MX={E:3,M:4,H:6,X:7},SK={E:2.2,M:1.4,H:.8,X:.4};
const mb=a=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hs=s=>{let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19}return h>>>0};
const rg=n=>[...Array(n).keys()],sh=(a,R)=>{for(let i=a.length-1;i>0;i--){const j=R()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a},pc=m=>{let n=0;for(;m;m&=m-1)n++;return n};
// one king per row and column, none touching
function place(N,R){const s=[],u=[];const go=r=>{if(r==N)return 1;for(const c of sh(rg(N),R)){if(u[c]||r&&Math.abs(c-s[r-1])<2)continue;u[c]=1;s[r]=c;if(go(r+1))return 1;u[c]=0}};go(0);return s}
const nb4=(N,i)=>{const y=i/N|0,x=i%N,a=[];if(y)a.push(i-N);if(y<N-1)a.push(i+N);if(x)a.push(i-1);if(x<N-1)a.push(i+1);return a};
// exact row-by-row search with dead-state memo; blocked cells have region -1. fr/fc force a king; sol = solution to differ from
function dfs(N,g,fr,fc,sol){const dead=new Set(),p=[];let u=0,m=0,res=null;
const go=(y,l,on)=>{if(y==N){if(on)return 0;res=p.slice();return 1}const k=(u*4096+m)*16+l+1;if(!on&&dead.has(k))return 0;
for(let x=0;x<N;x++){if(y==fr&&x!=fc||u>>x&1||l>=0&&x-l<2&&l-x<2)continue;const v=g[y*N+x];if(v<0||m>>v&1)continue;
u|=1<<x;m|=1<<v;p[y]=x;if(go(y+1,x,on&&sol[y]==x))return 1;u&=~(1<<x);m&=~(1<<v)}
if(!on)dead.add(k);return 0};
return go(0,-1,!!sol)?res:null}
const has=(N,g,i)=>dfs(N,g,i/N|0,i%N,null),alt=(N,g,sol)=>dfs(N,g,-1,-1,sol);
// does region A stay connected (and non-empty) without cell x?
function conn(N,g,A,x){let s=-1,n=0;for(let i=0;i<N*N;i++)if(g[i]==A&&i!=x){n++;if(s<0)s=i}if(!n)return 0;const e=new Set([s]),st=[s];while(st.length){const i=st.pop();for(const j of nb4(N,i))if(j!=x&&g[j]==A&&!e.has(j)){e.add(j);st.push(j)}}return e.size==n}
// kill alternate solutions by moving one of their king cells into a neighbouring region
function repair(N,g,sol,R,M){const K=new Set(sol.map((c,r)=>r*N+c)),mv=x=>{const A=g[x];if(K.has(x)||!conn(N,g,A,x))return 0;const B=nb4(N,x).map(j=>g[j]).filter(v=>v!=A);if(!B.length)return 0;g[x]=B[R()*B.length|0];return 1};
for(let it=0;it<M;it++){const a=alt(N,g,sol);if(!a)return 1;let ok=0;for(const x of sh(a.map((c,r)=>r*N+c),R))if(mv(x)){ok=1;break}
for(let t=0;t<40&&!ok;t++)ok=mv(R()*N*N|0)}return 0}
// grow regions from the kings; a cell joins a region only if that creates no second solution
function growU(N,s,R,sk){const g=Array(N*N).fill(-1),w=rg(N).map(()=>Math.exp(sk*(R()*2-1)));s.forEach((c,r)=>g[r*N+c]=r);
const adj=x=>[...new Set(nb4(N,x).map(j=>g[j]).filter(v=>v>=0))];let rem=rg(N*N).filter(i=>g[i]<0);
for(;;){let pr=0;const nx=[];sh(rem,R);
for(const x of rem){const rs=adj(x);if(!rs.length){nx.push(x);continue}
const o=rs.map(v=>[Math.log(R()+1e-9)/w[v],v]).sort((a,b)=>b[0]-a[0]);let ok=0;
for(const[,v]of o){g[x]=v;if(!has(N,g,x)){ok=1;break}}
if(ok)pr=1;else{g[x]=-1;nx.push(x)}}
rem=nx;if(!rem.length)return g;if(!pr)break}
if(rem.length>9)return null;
while(rem.length){const x=rem.shift(),rs=adj(x);if(!rs.length){rem.push(x);continue}g[x]=rs[R()*rs.length|0]}
return repair(N,g,s,R,60)?g:null}
// forced-chain layout: region j is solved at step j by a single-cell deduction, the last region is the connected remainder, so the puzzle is unique by construction
function easy(N,s,R){const ord=sh(rg(N),R),t=[],d=Array(N*N).fill(99),g=Array(N*N).fill(-1);ord.forEach((r,i)=>t[r]=i);const ks=ord.map(r=>r*N+s[r]);
s.forEach((c,r)=>{for(let i=0;i<N*N;i++){const y=i/N|0,x=i%N;if(y==r||x==c||Math.abs(y-r)<2&&Math.abs(x-c)<2)d[i]=Math.min(d[i],t[r])}g[r*N+c]=t[r]});
const ok=x=>{let tot=1;for(let i=0;i<N*N;i++)if(g[i]<0&&i!=x)tot++;const e=new Set([ks[N-1]]),st=[ks[N-1]];while(st.length){const i=st.pop();for(const j of nb4(N,i))if(g[j]<0&&j!=x&&!e.has(j)){e.add(j);st.push(j)}}return e.size==tot};
if(!ok(-1))return null;
for(let j=1;j<N-1;j++){const sz=2+(R()*N*1.4|0);let n=1;
while(n<sz){const c=[];for(let i=0;i<N*N;i++)if(g[i]<0&&d[i]<j&&nb4(N,i).some(q=>g[q]==j))c.push(i);let f=0;for(const x of sh(c,R))if(ok(x)){g[x]=j;n++;f=1;break}if(!f)break}}
return g.map(v=>v<0?N-1:v)}
// units: 0..N-1 regions, N..2N-1 rows, 2N..3N-1 columns
function mk(N,g){const u=rg(3*N).map(()=>[]);g.forEach((v,i)=>{u[v].push(i);u[N+(i/N|0)].push(i);u[2*N+i%N].push(i)});return{N,g,u}}
const init=G=>({c:new Uint8Array(G.N*G.N).fill(1),d:new Uint8Array(3*G.N)}),cl=s=>({c:s.c.slice(),d:s.d.slice()});
function put(G,s,i){const{N,g,u}=G,y=i/N|0,x=i%N;for(const k of[g[i],N+y,2*N+x]){s.d[k]=1;for(const j of u[k])s.c[j]=0}for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)if(y+a>=0&&y+a<N&&x+b>=0&&x+b<N)s.c[(y+a)*N+x+b]=0}
function*cmb(a,k,i=0,c=[]){if(c.length==k){yield c;return}for(let j=i;j<a.length;j++){c.push(a[j]);yield*cmb(a,k,j+1,c);c.pop()}}
// technique ladder: simplest applicable step, {bad} on contradiction, null when stuck
function step(G,s,mx){const{N,g,u}=G,L=[],xf=[j=>g[j],j=>j/N|0,j=>j%N];
for(let k=0;k<3*N;k++)if(!s.d[k]){L[k]=u[k].filter(j=>s.c[j]);if(!L[k].length)return{bad:k}}
for(let k=0;k<3*N;k++)if(L[k]&&L[k].length==1)return{t:1,xs:[k],pl:L[k][0],ca:u[k]};
for(const[t,k0,k1,xts]of[[3,1,1,[0]],[4,1,1,[1,2]],[5,2,3,[0,1,2]]]){if(t>mx)return null;
for(let k=k0;k<=k1;k++)for(const xt of xts)for(let yt=0;yt<3;yt++){if(xt==yt||xt&&yt)continue;
const A=rg(N).map(v=>xt*N+v).filter(v=>L[v]),M=A.map(v=>L[v].reduce((m,j)=>m|1<<xf[yt](j),0));
for(const c of cmb(rg(A.length),k)){const m=c.reduce((q,i)=>q|M[i],0);if(pc(m)!=k)continue;
const xs=c.map(i=>A[i]),xi=xs.map(v=>v-xt*N),e=[];
for(let y=0;y<N;y++)if(m>>y&1)for(const j of u[yt*N+y])if(s.c[j]&&!xi.includes(xf[xt](j)))e.push(j);
if(e.length)return{t,xs,ys:rg(N).filter(y=>m>>y&1).map(y=>yt*N+y),el:e,ca:xs.flatMap(v=>L[v])}}}}
if(mx>5)for(let i=0;i<N*N;i++)if(s.c[i]){const t=cl(s);put(G,t,i);for(let k=0;k<3*N;k++)if(!t.d[k]&&!u[k].some(j=>t.c[j]))return{t:6,xs:[k],el:[i],ca:L[k]}}
if(mx>6)for(let i=0;i<N*N;i++)if(s.c[i]){const t=cl(s);put(G,t,i);let n=0,q;while(q=step(G,t,4)){if(q.bad!=null)return{t:7,xs:[],el:[i],ca:[i],d:n};ap(G,t,q);n++}}
return null}
const ap=(G,s,q)=>{if(q.pl!=null)put(G,s,q.pl);else for(const j of q.el)s.c[j]=0};
function grade(G,mx){const s=init(G),n=Array(8).fill(0);let h=0,dp=0,q;while(q=step(G,s,mx)){if(q.bad!=null)return{left:99,n,h,dp};n[q.t]++;h=Math.max(h,q.t);dp=Math.max(dp,q.d||0);ap(G,s,q)}return{left:s.d.slice(0,G.N).filter(v=>!v).length,n,h,dp}}
const cost=(r,D)=>r.left?10+r.left:D=='M'?Math.max(0,3-r.h):D=='H'?Math.max(0,5-r.h):D=='X'?(r.n[7]?0:8-r.h):0;
// small boards (5x5, 6x6; Easy/Medium/Hard): pick layouts by what they ask the player to DO, not just by one label.
// Easy: at most one free king, 2+ region-to-line steps, nothing harder. Medium: no free king, needs line-to-region (or 4+ region-to-line steps).
// Hard: no free king, 3+ reasoning steps, group confinement (or, 30% of the time, exactly one adjacency step). All boards are balanced (no giant region).
const SA=900,SG=1.4;
function fitS(N,D,r,z,R){const e=r.n[3]+r.n[4]+r.n[5]+r.n[6]+r.n[7],s=z.filter(v=>v==1).length;
if(r.left||Math.max(...z)>2.2*N)return 0;
return D=='E'?r.h==3&&s<2&&e>=2&&e<=N+1:D=='M'?!s&&(r.h==4||r.h==3&&e>=4):!s&&e>=3&&(r.h==5||r.h==6&&r.n[6]<2&&R()<.3)}
function*gen(N,D,seed){const R=mb(hs(N+'-'+D+'-'+seed)),mx=MX[D],sm=N<7&&D!='X';
for(let a=0;a<(sm?SA:LIM[D]*(N<9?4:1));a++){yield;const sol=place(N,R),d=sol.slice(1).map((c,i)=>c-sol[i]);if(d.every(x=>x==d[0]))continue;
if(sm){const g=growU(N,sol,R,SG);if(!g||alt(N,g,sol))continue;const z=Array(N).fill(0);g.forEach(v=>z[v]++);if(fitS(N,D,grade(mk(N,g),7),z,R))return{N,D,seed,reg:g,sol,pm:sh(rg(N),R)};continue}
const g=D=='E'||D=='M'?easy(N,sol,R):growU(N,sol,R,SK[D]);if(!g)continue;const K=new Set(sol.map((c,r)=>r*N+c)),z=Array(N).fill(0);g.forEach(v=>z[v]++);
let r=grade(mk(N,g),mx),c=cost(r,D);
for(let t=0;t<TN[D]&&c>0;t++){const x=R()*N*N|0;if(K.has(x))continue;const A=g[x],Bs=nb4(N,x).map(j=>g[j]).filter(v=>v!=A);if(!Bs.length||z[A]<2||!conn(N,g,A,x))continue;
const B=Bs[R()*Bs.length|0];if(z[B]>=2.6*N)continue;g[x]=B;if(has(N,g,x)){g[x]=A;continue}
const r2=grade(mk(N,g),mx),c2=cost(r2,D);if(c2<=c){r=r2;c=c2;z[A]--;z[B]++}else g[x]=A}
if(!c&&!alt(N,g,sol))return{N,D,seed,reg:g,sol,pm:sh(rg(N),R)}}
return null}
